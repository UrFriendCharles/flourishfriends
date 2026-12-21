/** Same-device controls, saved turns and full decisive games on mobile and desktop. */
import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
import {chromium} from 'playwright-core';
const base=process.argv[2]??'http://localhost:8787';
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH??'/usr/bin/chromium',headless:true,args:['--no-sandbox']});
const errors=[];
await mkdir('artifacts',{recursive:true});
const cell=(page,board,index)=>page.getByRole('button',{name:`Board ${board+1}, cell ${index+1}`,exact:true});
const saved=(page,game)=>page.evaluate(g=>JSON.parse(localStorage.getItem(`ff:night:local:${g}`)),game);
async function assertTurn(page,player){await page.getByText(`Player ${player===0?'X':'O'}’s turn`,{exact:true}).waitFor();}
async function fresh(page,game){await page.goto(`${base}/games/local/${game}`);await page.getByRole('button',{name:'New match',exact:true}).click();await assertTurn(page,0);}
try{
 for(const viewport of [{width:390,height:844},{width:1920,height:1080}]){
  const page=await browser.newPage({viewport});page.on('pageerror',e=>errors.push(e.message));
  await fresh(page,'tic-tac-toe');
  // Complete a decisive best-of-three series, including alternating starter.
  for(const [round,sequence]of [[1,[0,3,1,4,2]],[2,[3,0,4,1,6,2]]]){
   for(const index of sequence){const before=await saved(page,'tic-tac-toe');await cell(page,0,index).click();await assertTurn(page,1-before.turn);}
   const state=await saved(page,'tic-tac-toe');assert.equal(state.scores[0],round);
   await page.getByRole('heading',{name:round===1?'🎉 Player X wins the round!':'🎉 Player X wins the match!',exact:true}).waitFor();
   assert.equal(await page.locator('.night-single-board button:enabled').count(),0);
   if(round===1){await page.getByRole('button',{name:'Next round →',exact:true}).click();await assertTurn(page,1);}
  }
  await page.reload();assert.equal((await saved(page,'tic-tac-toe')).ended,true);await page.getByRole('heading',{name:'🎉 Player X wins the match!',exact:true}).waitFor();
  await fresh(page,'four-in-a-row');
  for(const column of [0,1,0,1,0,1,0])await page.getByRole('button',{name:`Drop in column ${column+1}`,exact:true}).click();
  assert.equal((await saved(page,'four-in-a-row')).roundResult,0);await page.getByRole('heading',{name:'🎉 Player X wins the round!',exact:true}).waitFor();
  await page.getByRole('button',{name:'Next round →',exact:true}).click();await assertTurn(page,1);
  // O starts; X responds and wins a second vertical line.
  for(const column of [1,0,1,0,2,0,2,0])await page.getByRole('button',{name:`Drop in column ${column+1}`,exact:true}).click();
  assert.equal((await saved(page,'four-in-a-row')).winner,0);await page.getByRole('heading',{name:'🎉 Player X wins the match!',exact:true}).waitFor();
  await fresh(page,'ultimate-tic-tac-toe');assert.equal(await page.locator('.night-ultimate button:enabled').count(),81);
  await cell(page,4,2).click();await assertTurn(page,1);await page.getByText('Your move. Make it count. Play in board 3.',{exact:true}).waitFor();
  assert.equal(await page.locator('.night-ultimate button:enabled').count(),9);assert.equal(await cell(page,1,0).isDisabled(),true);
  await page.reload();await assertTurn(page,1);assert.equal(await cell(page,1,0).isDisabled(),true);assert.equal((await saved(page,'ultimate-tic-tac-toe')).forced,2);
  await cell(page,2,4).click();await assertTurn(page,0);assert.equal((await saved(page,'ultimate-tic-tac-toe')).forced,4);assert.equal(await page.locator('.night-ultimate button:enabled').count(),8);
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false,'board page does not overflow');
  const gridBox=await page.locator('.night-ultimate').boundingBox(),panelBox=await page.locator('.night-game-surface').boundingBox(),hintBox=await page.locator('.night-turn-hint').boundingBox();
  assert.ok(gridBox&&panelBox&&hintBox,'board, panel and turn hint have visible geometry');
  assert.ok(gridBox.x>=panelBox.x&&gridBox.x+gridBox.width<=panelBox.x+panelBox.width+1,'Ultimate grid stays inside panel horizontally');
  assert.ok(gridBox.y>=panelBox.y&&gridBox.y+gridBox.height<=panelBox.y+panelBox.height+1,'Ultimate grid stays inside panel vertically');
  assert.ok(hintBox.y>=gridBox.y+gridBox.height-1,'turn hint starts below entire Ultimate grid');
  const childBoxes=await page.locator('.night-ultimate .night-tic-board').evaluateAll(nodes=>nodes.map(node=>{const r=node.getBoundingClientRect();return {x:r.x,y:r.y,width:r.width,height:r.height};}));
  for(const box of childBoxes)assert.ok(box.x>=gridBox.x-1&&box.y>=gridBox.y-1&&box.x+box.width<=gridBox.x+gridBox.width+1&&box.y+box.height<=gridBox.y+gridBox.height+1,'every local board stays within Ultimate grid');
  await page.screenshot({path:`artifacts/night-boards-${viewport.width}.png`,fullPage:true});
  await page.close();console.log(`PASS ${viewport.width}px: local TTT and Four series, Ultimate routing, turn labels, reload persistence`);
 }
 assert.deepEqual(errors,[],'no board browser runtime errors');
}finally{await browser.close();}
