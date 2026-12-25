/** A laptop hosts without playing: it is safe to mirror to a TV and can run the whole game. */
import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
import {chromium} from 'playwright-core';
const base=process.argv[2]??'http://localhost:8787';
const counts={'buzzer-trivia':1,quips:3,'read-my-mind':2,'think-alike':3,'colour-clues':3,spymaster:4,'cover-blown':3,poker:2,blackjack:1,cheat:3,'bust-or-stay':3,'who-is-it':2,'four-in-a-row':2,'tic-tac-toe':2,'ultimate-tic-tac-toe':2};
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH??'/usr/bin/chromium',headless:true,args:['--no-sandbox']});await mkdir('artifacts',{recursive:true});const errors=[],sockets=[];
function phone(code,name){const ws=new WebSocket(`${base.replace(/^http/,'ws')}/ws/night/${code}`),p={ws,s:null,you:null,act:action=>ws.send(JSON.stringify({type:'action',id:crypto.randomUUID(),revision:p.s.revision,action:{...action,stage:p.s.gameState.imposter?.stage}}))};sockets.push(ws);return new Promise((resolve,reject)=>{const t=setTimeout(()=>reject(Error('join timed out')),8000);ws.addEventListener('open',()=>ws.send(JSON.stringify({type:'hello',role:'player',name})));ws.addEventListener('message',e=>{const m=JSON.parse(e.data);if(m.type==='error'){errors.push(m.message);return;}p.s=m.snapshot;p.you=m.you;if(m.you){clearTimeout(t);resolve(p);}});});}
const until=async(check,label)=>{const end=Date.now()+8000;while(!check()){if(Date.now()>end)throw Error('Timed out: '+label);await new Promise(r=>setTimeout(r,20));}};
async function laptop(){const context=await browser.newContext({viewport:{width:1366,height:768}});const page=await context.newPage();page.on('pageerror',e=>errors.push(e.message));return page;}
const open=page=>page.waitForURL('**/games/play/*').then(()=>page.url().split('/').at(-1));
async function onlyPublic(page,label){assert.equal(await page.locator('.night-private').count(),0,`${label}: no private panel`);assert.equal(await page.locator('.night-game-surface input').count(),0,`${label}: no player inputs`);assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false,`${label}: overflow`);}
try{
 // The whole flow from the library, with no player name needed.
 const host=await laptop();await host.goto(`${base}/games?game=cover-blown`);await host.getByLabel('Time to talk',{exact:true}).selectOption('0');await host.getByRole('button',{name:'Host on this screen →'}).click();const code=await open(host);
 await host.getByRole('heading',{name:'Join on your phone'}).waitFor();assert.equal(await host.locator('.night-scores li').count(),0);assert.equal(await host.getByRole('button',{name:'Start game →'}).isDisabled(),true);assert((await host.getByRole('button',{name:'Start game →'}).boundingBox()).y<720,'Start is on the first screen');await host.screenshot({path:'artifacts/host-lobby.png'});
 const phones=await Promise.all(['Ana','Ben','Cy'].map(n=>phone(code,n)));await host.getByText('3 joined',{exact:false}).waitFor();await host.reload();await host.getByRole('button',{name:'Start game →'}).click();await host.locator('.night-game-surface').waitFor();await onlyPublic(host,'imposter');
 await until(()=>phones.every(p=>p.s.gameState?.you),'start');const word=phones.map(p=>p.s.gameState.you.secret).find(Boolean);assert(!(await host.locator('body').innerText()).includes(word),'the word is not on the host screen');
 phones.forEach(p=>p.act({type:'text',value:'zzz'}));await until(()=>phones[0].s.gameState.phase==='vote','vote');await host.screenshot({path:'artifacts/host-vote.png'});
 const bad=phones.find(p=>p.s.gameState.you.role==='imposter');phones.forEach(p=>p.act({type:'vote',targets:[(p===bad?phones.find(o=>o!==bad):bad).you.playerId]}));await until(()=>bad.s.gameState.phase==='guess','guess');bad.act({type:'guess',value:'zzz'});
 await host.getByRole('button',{name:'Next round →'}).click();await until(()=>phones[0].s.gameState.round===2,'host starts round two');await onlyPublic(host,'round two');
 console.log('PASS: laptop hosts Imposter without a seat or the word, and runs the rounds');
 // Every other game shows only public information on the host screen.
 const rest=Object.entries(counts).filter(([g])=>g!=='cover-blown');
 for(const [game,count]of rest){const made=await (await fetch(`${base}/api/night/rooms`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({game,hosting:true})})).json();assert.ok(made.roomCode,game+JSON.stringify(made));
  const page=await laptop();await page.addInitScript(c=>localStorage.setItem(`ff:night:${c.roomCode}`,JSON.stringify(c)),made);await page.goto(`${base}/games/play/${made.roomCode}`);const ps=await Promise.all(Array.from({length:count},(_,i)=>phone(made.roomCode,'P'+i)));
  await page.getByRole('button',{name:'Start game →'}).click();await page.locator('.night-game-surface').waitFor();await onlyPublic(page,game);assert.equal(await page.locator('.night-game-surface button:enabled').count(),0,`${game}: host cannot play`);
  if(game==='think-alike'){ps.forEach((p,i)=>p.act({type:'text',value:['fox','foxes','cat'][i]}));await until(()=>ps[0].s.revision>0&&ps[0].s.gameState.answered.length>0,'answers');for(const p of ps)while(ps[0].s.gameState.phase!=='reveal'){if(!p.s.gameState.answered.includes(p.you.playerId))p.act({type:'text',value:'fox'});await new Promise(r=>setTimeout(r,60));if(p.s.gameState.answered.includes(p.you.playerId))break;}
   await page.getByLabel('Answer to merge').waitFor();}
  if(game==='tic-tac-toe'){for(const [i,cell]of [[0,0],[1,3],[0,1],[1,4],[0,2]]){const rev=ps[i].s.revision;ps[i].act({type:'place',cell});await until(()=>ps.every(p=>p.s.revision>rev),'move');}if(!ps[0].s.gameState.ended){await page.getByRole('button',{name:'Next round →'}).click();await until(()=>ps[0].s.gameState.round===2,'board round two');}}
  await page.context().close();ps.forEach(p=>p.ws.close());}
 assert.deepEqual(errors.filter(e=>!/game changed/.test(e)),[]);console.log(`PASS: host screen stays public in all ${rest.length+1} games`);
}finally{for(const ws of sockets)ws.close();await browser.close();}
process.exit(0); // Local Workers can leave closing sockets half-open.
