/** Imposter on a host phone, a guest phone and a TV, in a full 25-player room. */
import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
import {chromium} from 'playwright-core';
const base=process.argv[2]??'http://localhost:8787';
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH??'/usr/bin/chromium',headless:true,args:['--no-sandbox']});await mkdir('artifacts',{recursive:true});const errors=[],bots=[];
function bot(code,name){const ws=new WebSocket(`${base.replace(/^http/,'ws')}/ws/night/${code}`),b={ws,s:null,you:null,errors:[],act:action=>ws.send(JSON.stringify({type:'action',id:crypto.randomUUID(),revision:b.s.revision,action:{...action,stage:b.s.gameState.imposter.stage}}))};bots.push(b);
 return new Promise((resolve,reject)=>{const t=setTimeout(()=>reject(Error('join timed out')),8000);ws.addEventListener('open',()=>ws.send(JSON.stringify({type:'hello',role:'player',name})));ws.addEventListener('message',e=>{const m=JSON.parse(e.data);if(m.type==='error')b.errors.push(m.message);else{b.s=m.snapshot;b.you=m.you;if(m.you){clearTimeout(t);resolve(b);}}});});}
async function phone(name){const context=await browser.newContext({viewport:{width:390,height:844}});await context.addInitScript(n=>localStorage.setItem('ff:night:name',n),name);const page=await context.newPage();page.on('pageerror',e=>errors.push(`${name}: ${e.message}`));return page;}
const fits=async(page,label)=>assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false,`${label} overflows sideways`);
const until=async(check,label)=>{const end=Date.now()+10000;while(!check()){if(Date.now()>end)throw Error('Timed out: '+label);await new Promise(r=>setTimeout(r,20));}};
try{
 const host=await phone('Alex');await host.goto(`${base}/games?game=cover-blown`);
 await host.getByLabel('What imposters get',{exact:true}).selectOption('similar');assert.equal(await host.getByLabel('Imposter hint',{exact:true}).count(),0);
 await host.getByLabel('What imposters get',{exact:true}).selectOption('none');await host.getByLabel('Imposter hint',{exact:true}).selectOption('category');
 await host.getByLabel('How many imposters',{exact:true}).selectOption('3');await fits(host,'setup');await host.locator('#night-start').screenshot({path:'artifacts/imposter-setup.png'});
 await host.getByRole('button',{name:'Host and play on this device →'}).click();await host.waitForURL('**/games/play/*');const code=host.url().split('/').at(-1);
 await host.getByText('With 1 players',{exact:false}).or(host.getByText('there will be 1.',{exact:false})).first().waitFor();
 const guest=await phone('Sam');await guest.goto(`${base}/games/play/${code}`);await guest.getByText('Waiting for the host to start…').waitFor();assert.equal(await guest.getByLabel('How many imposters').count(),0);
 await Promise.all(Array.from({length:23},(_,i)=>bot(code,`Friend ${i+1}`)));
 const tv=await browser.newPage({viewport:{width:1920,height:1080}});tv.on('pageerror',e=>errors.push(`TV: ${e.message}`));await tv.goto(`${base}/games/tv/${code}`);
 await host.getByText('25 joined',{exact:false}).waitFor();await host.getByLabel('Rounds',{exact:true}).selectOption('1');await guest.getByText('3 imposters · Category hint · Mix of everything · Typed clues · 1 round',{exact:true}).waitFor();
 await host.screenshot({path:'artifacts/imposter-lobby.png',fullPage:true});
 await host.getByRole('button',{name:'Start game →'}).click();
 const pages=[host,guest];for(const page of pages){await page.locator('.night-imposter-word').waitFor();await fits(page,'word');}
 await tv.getByText('There are 3 imposters.').waitFor();assert.equal(await tv.locator('.night-private').count(),0);
 await guest.getByRole('button',{name:'Hide',exact:true}).click();assert.equal(await guest.locator('.night-imposter-secret').count(),0);await guest.getByRole('button',{name:'Show',exact:true}).click();
 await host.screenshot({path:'artifacts/imposter-word.png'});
 await until(()=>bots.every(b=>b.s.gameState?.phase==='write'),'bots start');
 // All bots answer in the same instant.
 bots.forEach((b,i)=>b.act({type:'text',value:`My clue number ${i+1}`}));for(const page of pages){await page.getByLabel('Give a subtle clue').fill('Sunny days');await page.getByRole('button',{name:'Send →',exact:true}).click();}
 await host.getByRole('button',{name:'Start voting →'}).waitFor();assert.equal(await guest.getByRole('button',{name:'Start voting →'}).count(),0);assert.equal(await tv.locator('.night-imposter-clues li').count(),25);
 await tv.screenshot({path:'artifacts/imposter-tv-clues.png'});await host.getByRole('button',{name:'Start voting →'}).click();
 await until(()=>bots.every(b=>b.s.gameState.phase==='vote'),'vote');
 const imposters=bots.filter(b=>b.you&&b.s.gameState.you.role==='imposter');const ids=imposters.map(b=>b.you.playerId),target=ids[0]??bots[0].you.playerId;
 for(const page of pages){await page.locator('.night-imposter-suspects button:enabled').nth(1).click();await fits(page,'vote');}
 await host.screenshot({path:'artifacts/imposter-vote.png'});await tv.screenshot({path:'artifacts/imposter-tv-vote.png'});for(const page of pages)await page.getByRole('button',{name:'Lock in vote'}).click();
 for(const b of bots)b.act({type:'vote',targets:[b.you.playerId===target?bots.find(o=>o!==b).you.playerId:target]});
 await until(()=>['guess','reveal','vote'].includes(bots[0].s.gameState.phase)&&bots[0].s.gameState.imposter.stage!=='1:vote:0:0','all 25 votes counted');
 assert.deepEqual(bots.flatMap(b=>b.errors),[],'no simultaneous answer was rejected');
 // Settle a possible runoff and last guesses.
 while(bots[0].s.gameState.phase!=='reveal'){
  const {phase,imposter:{stage,caught},candidates}=bots[0].s.gameState;await until(()=>bots.every(b=>b.s.gameState.imposter.stage===stage),'sync');
  if(phase==='vote'){for(const b of bots)b.act({type:'vote',targets:[candidates.find(c=>c!==b.you.playerId)]});for(const page of pages){await page.locator('.night-imposter-suspects button:enabled').first().click();await page.getByRole('button',{name:'Lock in vote'}).click();}}
  else{for(const b of bots)if(caught.includes(b.you.playerId))b.act({type:'guess',value:'banana split'});for(const page of pages){const box=page.getByLabel('Guess the secret word');if(await box.count()){await box.fill('banana split');await page.getByRole('button',{name:'Send →',exact:true}).click();}}}
  await until(()=>bots[0].s.gameState.imposter.stage!==stage,'step ends');
 }
 for(const page of [...pages,tv]){await page.locator('.night-imposter-reveal').waitFor();await fits(page,'reveal');}assert.equal(await tv.locator('.night-imposter-reveal li').count(),3);
 await tv.screenshot({path:'artifacts/imposter-tv-reveal.png'});await host.locator('.night-imposter-reveal').screenshot({path:'artifacts/imposter-reveal.png'});
 await host.getByRole('button',{name:'See final scores →'}).click();await host.getByText('That’s a wrap!',{exact:false}).waitFor();
 // Change the rules between games, then play out loud with lookalike words.
 await host.getByLabel('What imposters get',{exact:true}).selectOption('similar');await guest.getByText('That’s a wrap!',{exact:false}).waitFor();
 await until(()=>bots[0].s.settings.imposter.word==='similar','word mode');await host.getByLabel('Giving clues',{exact:true}).selectOption('aloud');await until(()=>bots[0].s.settings.imposter.clues==='aloud','out loud');
 await host.getByRole('button',{name:'Play again'}).click();
 for(const page of pages){await page.getByText('It could be you!',{exact:false}).waitFor();assert.match(await page.locator('.night-imposter-word').innerText(),/Your secret word/);}
 await until(()=>bots.every(b=>b.s.gameState.imposter.speaker),'speaker');
 for(let turn=0;turn<25;turn++){const g=bots[0].s.gameState,speaker=g.imposter.speaker,b=bots.find(b=>b.you.playerId===speaker);
  if(turn===1)await tv.screenshot({path:'artifacts/imposter-tv-aloud.png'});
  if(b)b.act({type:'done'});else{const name=bots[0].s.players.find(p=>p.id===speaker).name;await (name==='Alex'?host:guest).getByRole('button',{name:'I said my clue →'}).click();}
  await until(()=>bots.every(b=>b.s.gameState.imposter.stage!==g.imposter.stage),'next speaker');}
 assert.equal(bots[0].s.gameState.phase,'discuss');assert.deepEqual(errors,[]);
 console.log('PASS: Imposter settings, 25 simultaneous players, private words, multiple imposters, runoff-safe voting, reveal, different words and out-loud turns on phones and TV');
}finally{for(const b of bots)b.ws.close();await browser.close();}
process.exit(0); // Local Workers can leave closing sockets half-open.
