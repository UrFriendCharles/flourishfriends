/** Browser/mobile smoke checks against built Worker; no external browser download. */
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { chromium } from 'playwright-core';
const base=process.argv[2]??'http://localhost:8787';
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH??'/usr/bin/chromium',headless:true,args:['--no-sandbox']});
const errors=[];
await mkdir('artifacts',{recursive:true});
try {
 for(const viewport of [{width:390,height:844},{width:1920,height:1080}]) {
  const page=await browser.newPage({viewport});page.on('pageerror',error=>errors.push(error.message));
  await page.goto(`${base}/games`);await page.waitForLoadState('networkidle');
  await page.screenshot({path:`artifacts/night-${viewport.width}.png`,fullPage:true});
  assert.ok(await page.getByText('Game Night',{exact:false}).count(),'Game Night renders');
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false,'no horizontal page overflow');
  for(const title of ['Buzzer Trivia','Quips','Read My Mind','Think Alike','Colour Clues','Spymaster','Imposter','Poker','Blackjack','Cheat','Bust or Stay','Who Is It?','Four in a Row','Tic-Tac-Toe','Ultimate Tic-Tac-Toe'])assert.ok(await page.getByText(title,{exact:true}).count(),`${title} listed`);
  await page.goto(base);await page.waitForLoadState('networkidle');await page.getByText('Flourish Friends',{exact:false}).first().waitFor();await page.screenshot({path:`artifacts/night-home-${viewport.width}.png`,fullPage:true});assert.ok(await page.getByText('Flourish Friends',{exact:false}).count(),'existing homepage renders');
  await page.close();console.log(`PASS: ${viewport.width}px library, overflow and existing homepage`);
 }
 const context=await browser.newContext({viewport:{width:390,height:844}});const host=await context.newPage();host.on('pageerror',e=>errors.push(e.message));await host.goto(`${base}/games`);await host.getByLabel('Your player name',{exact:true}).fill('Alex');await host.getByRole('button',{name:/Boards.*Tic-Tac-Toe.*2 players/}).first().click();await host.getByRole('button',{name:'Host and play on this device →'}).click();await host.waitForURL(/games\/play\//);
 const roomCode=new URL(host.url()).pathname.split('/').at(-1);const invite=await host.getByLabel('Invitation link').inputValue();
 const guestContext=await browser.newContext({viewport:{width:390,height:844}});await guestContext.addInitScript(()=>localStorage.setItem('ff:night:name','Blair'));const guest=await guestContext.newPage();guest.on('pageerror',e=>errors.push(e.message));await guest.goto(invite);await guest.locator('.night-scores li').filter({hasText:'Blair (you)'}).waitFor();await host.getByRole('button',{name:'Start game →'}).click();
 const tv=await browser.newPage({viewport:{width:1920,height:1080}});tv.on('pageerror',e=>errors.push(e.message));await tv.goto(`${base}/games/tv/${roomCode}`);await tv.getByLabel('Board 1, cell 1',{exact:true}).waitFor();
 for(const [page,cell] of [[host,1],[guest,4],[host,2],[guest,5],[host,3]]){await page.getByLabel(`Board 1, cell ${cell}`,{exact:true}).click();await tv.getByLabel(`Board 1, cell ${cell}, ${page===host?'X':'O'}`,{exact:true}).waitFor();}
 await host.getByRole('heading',{name:/Alex wins/}).waitFor();assert.equal(await tv.getByLabel('Board 1, cell 6',{exact:true}).isDisabled(),true,'TV is read-only');await tv.screenshot({path:'artifacts/night-tv.png',fullPage:true});console.log('PASS: two mobile browser contexts join invitation and play complete TTT round synchronized to read-only TV');
 await context.close();await guestContext.close();await tv.close();
 const solo=await browser.newPage({viewport:{width:390,height:844}});solo.on('pageerror',e=>errors.push(e.message));await solo.goto(`${base}/games`);await solo.getByLabel('Your player name',{exact:true}).fill('Solo');await solo.getByRole('button').filter({has:solo.getByRole('heading',{name:'Buzzer Trivia',exact:true})}).click();await solo.getByRole('button',{name:'Play here, solo or with friends →'}).click();await solo.waitForURL(/games\/play\//);await solo.getByRole('button',{name:'Start game →'}).click();await solo.locator('.night-choice-grid button').first().click();await solo.getByRole('heading',{name:'✨ The reveal'}).waitFor();await solo.getByRole('button',{name:'Next round →'}).click();await solo.locator('.night-choice-grid button').first().waitFor();assert.equal(await solo.locator('.night-choice-grid button').count(),4);console.log('PASS: solo Trivia answering and host next-round controls');await solo.close();
 assert.deepEqual(errors,[],'no browser runtime errors');
}finally{await browser.close();}
