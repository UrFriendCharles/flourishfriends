import assert from 'node:assert/strict';
import {test} from 'node:test';
import {createBoardGame,moveBoardGame,projectBoardGame,legalBoardMoves,lineWinner,CHARACTERS} from './boards.ts';
test('all eight tic tac toe win lines and draws',()=>{
  for(const line of [[0,1,2],[3,4,5],[6,7,8],[0,3,6],[1,4,7],[2,5,8],[0,4,8],[2,4,6]]){
    const cells=Array(9).fill(null);line.forEach(i=>cells[i]=0);assert.equal(lineWinner(cells),0);
  }
  let s=createBoardGame('tic-tac-toe');
  for(const cell of [0,1,2,4,3,5,7,6,8]) s=moveBoardGame(s,s.turn,{type:'place',cell});
  assert.equal(s.roundResult,'draw'); assert.equal(s.ended,false);
  assert.equal(moveBoardGame(s,0,{type:'next-round'}).turn,1);
});
test('invalid moves do not mutate state; best of three alternates starter and counts decisive wins',()=>{
  let s=createBoardGame('tic-tac-toe',{bestOf:3}); const original=structuredClone(s);
  assert.throws(()=>moveBoardGame(s,1,{type:'place',cell:0})); assert.deepEqual(s,original);
  for(const cell of [0,3,1,4,2]) s=moveBoardGame(s,s.turn,{type:'place',cell});
  assert.equal(s.ended,false);assert.deepEqual(s.scores,[1,0]);
  s=moveBoardGame(s,0,{type:'next-round'});assert.equal(s.turn,1);
  for(const cell of [3,0,4,1,6,2]) s=moveBoardGame(s,s.turn,{type:'place',cell});
  assert.equal(s.winner,0);assert.equal(s.ended,true);
  assert.throws(()=>moveBoardGame(s,0,{type:'next-round'}));
});
test('four in a row gravity, vertical, horizontal, diagonals and full columns',()=>{
  let s=createBoardGame('four-in-a-row');
  for(const cell of [0,1,0,1,0,1,0]) s=moveBoardGame(s,s.turn,{type:'place',cell});
  assert.equal(s.roundResult,0); assert.equal(s.cells[0][35],0);assert.equal(s.cells[0][14],0);
  for(const [dr,dc,start] of [[0,1,35],[1,1,14],[1,-1,20]]){
    let x=createBoardGame('four-in-a-row');
    // Stable supported fixtures isolate each win direction through an actual legal final drop.
    for(let i=0;i<3;i++)x.cells[0][start+i*(dr*7+dc)]=0;
    const end=start+3*(dr*7+dc),col=end%7;
    for(let below=end+7;below<42;below+=7)x.cells[0][below]=1;
    x=moveBoardGame(x,0,{type:'place',cell:col});assert.equal(x.roundResult,0);
  }
  s=createBoardGame('four-in-a-row');for(let i=0;i<6;i++)s=moveBoardGame(s,s.turn,{type:'place',cell:0});
  assert.throws(()=>moveBoardGame(s,s.turn,{type:'place',cell:0}));
});
test('ultimate routes, rejects wrong destination and falls back when destination closed',()=>{
  let s=createBoardGame('ultimate-tic-tac-toe');
  assert.equal(legalBoardMoves(s).length,81);
  s=moveBoardGame(s,0,{type:'place',board:4,cell:2});assert.equal(s.forced,2);
  assert.throws(()=>moveBoardGame(s,1,{type:'place',board:1,cell:0}));
  s.local[4]='draw';s=moveBoardGame(s,1,{type:'place',board:2,cell:4});assert.equal(s.forced,null);
  assert.ok(!legalBoardMoves(s).some(m=>m.board===4));
});
test('ultimate local draws close boards and global win ends match',()=>{
  let s=createBoardGame('ultimate-tic-tac-toe');
  s.cells[0]=[0,1,0,0,1,1,1,0,null];s.forced=0;
  s=moveBoardGame(s,0,{type:'place',board:0,cell:8});assert.equal(s.local[0],'draw');
  s=createBoardGame('ultimate-tic-tac-toe');s.local[0]=0;s.local[1]=0;s.cells[2]=[0,0,null,null,null,null,null,null,null];
  s=moveBoardGame(s,0,{type:'place',board:2,cell:2});assert.equal(s.winner,0);assert.equal(s.ended,true);
});
test('Who Is It has 24 distinct truthful attribute combinations and isolates identities',()=>{
  assert.equal(new Set(CHARACTERS.map(({hair,glasses,hat,shirt})=>JSON.stringify([hair,glasses,hat,shirt]))).size,24);
  let s=createBoardGame('who-is-it',{identities:[1,22]});
  s=moveBoardGame(s,0,{type:'question',attribute:'glasses',value:CHARACTERS[22].glasses});assert.equal(s.questions[0].answer,true);assert.equal(s.turn,1);
  assert.equal(projectBoardGame(s,0).ownIdentity,1);assert.equal(projectBoardGame(s).ownIdentity,null);
  assert.equal('identities' in projectBoardGame(s,0),false);
  assert.throws(()=>moveBoardGame(s,1,{type:'question',attribute:'hair',value:'invalid'}));
  s=moveBoardGame(s,1,{type:'guess',character:0});assert.equal(s.roundResult,0);assert.equal(s.ended,false);
  assert.throws(()=>moveBoardGame(s,0,{type:'next-round'}));
  s=moveBoardGame(s,0,{type:'next-round'},[2,21]);assert.deepEqual(s.identities,[2,21]);s=moveBoardGame(s,1,{type:'guess',character:0});assert.equal(s.winner,0);
});
test('ultimate all closed boards without global line draws; winning local board cannot be entered',()=>{
  let s=createBoardGame('ultimate-tic-tac-toe');s.local=[0,1,0,0,1,1,1,0,null];
  s.cells[8]=[0,1,0,0,1,1,1,0,null];s.forced=8;
  s=moveBoardGame(s,0,{type:'place',board:8,cell:8});assert.equal(s.roundResult,'draw');assert.equal(s.ended,false);assert.deepEqual(legalBoardMoves(s),[]);
  s=moveBoardGame(s,0,{type:'next-round'});assert.equal(s.turn,1);assert.equal(legalBoardMoves(s).length,81);
  s.local[2]=0;s.forced=null;assert.throws(()=>moveBoardGame(s,1,{type:'place',board:2,cell:0}));
});
test('Who Is It checks every attribute truthfully and ends correct guess series',()=>{
  assert.throws(()=>createBoardGame('who-is-it'));
  for(let identity=0;identity<24;identity++) for(const attribute of ['hair','glasses','hat','shirt']) {
    let s=createBoardGame('who-is-it',{identities:[0,identity]});
    s=moveBoardGame(s,0,{type:'question',attribute,value:CHARACTERS[identity][attribute]});assert.equal(s.questions[0].answer,true);
    const other=CHARACTERS.find(c=>c[attribute]!==CHARACTERS[identity][attribute])[attribute];
    s=createBoardGame('who-is-it',{identities:[0,identity]});s=moveBoardGame(s,0,{type:'question',attribute,value:other});assert.equal(s.questions[0].answer,false);
  }
  let s=createBoardGame('who-is-it',{identities:[5,12]});s=moveBoardGame(s,0,{type:'guess',character:12});assert.equal(s.roundResult,0);
  s=moveBoardGame(s,0,{type:'next-round'},[4,11]);s=moveBoardGame(s,1,{type:'question',attribute:'hat',value:true});s=moveBoardGame(s,0,{type:'guess',character:11});assert.equal(s.winner,0);
  assert.equal(projectBoardGame(s,1).ownIdentity,11);assert.equal(projectBoardGame(s).ownIdentity,null);
});
test('occupied, out of range, fractional moves and mid-round advance are rejected',()=>{
  let s=createBoardGame('tic-tac-toe');
  for(const cell of [-1,9,0.1,NaN])assert.throws(()=>moveBoardGame(s,0,{type:'place',cell}));
  assert.throws(()=>moveBoardGame(s,0,{type:'next-round'}));s=moveBoardGame(s,0,{type:'place',cell:0});assert.throws(()=>moveBoardGame(s,1,{type:'place',cell:0}));
  const ended=moveBoardGame(s,0,{type:'resign'});assert.equal(ended.winner,1);assert.equal(ended.ended,true);
});
