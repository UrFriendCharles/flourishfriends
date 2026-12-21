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
  s=moveBoardGame(s,0,{type:'place',board:8,cell:8});assert.equal(s.roundResult,'draw');assert.equal(s.ended,true);assert.deepEqual(legalBoardMoves(s),[]);
  assert.throws(()=>moveBoardGame(s,0,{type:'next-round'}));
  s=createBoardGame('ultimate-tic-tac-toe');assert.equal(legalBoardMoves(s).length,81);
  s.local[2]=0;s.forced=null;assert.throws(()=>moveBoardGame(s,0,{type:'place',board:2,cell:0}));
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

function seeded(seed){let n=seed>>>0;return()=>{n=(1664525*n+1013904223)>>>0;return n/4294967296;};}
// Independent geometry oracle: no use of the reducer's winner helper or legal move list.
function oracleWinner(cells,width,height,length){
 for(let y=0;y<height;y++)for(let x=0;x<width;x++)for(const [dx,dy]of [[1,0],[0,1],[1,1],[-1,1]]){
  const owner=cells[y*width+x];if(owner!==0&&owner!==1)continue;
  let matched=true;for(let i=1;i<length;i++){const a=x+dx*i,b=y+dy*i;if(a<0||a>=width||b<0||b>=height||cells[b*width+a]!==owner){matched=false;break;}}
  if(matched)return owner;
 }return null;
}
test('seeded complete grid games match independent geometry and routing models',()=>{
 for(const game of ['tic-tac-toe','four-in-a-row','ultimate-tic-tac-toe'])for(let seed=1;seed<=120;seed++){
  const random=seeded(seed);let s=createBoardGame(game);let moves=0;
  while(s.roundResult===null){
   const expected=[];
   if(game==='four-in-a-row'){for(let col=0;col<7;col++)if(s.cells[0][col]===null)expected.push({board:0,cell:col});}
   else for(let board=0;board<s.cells.length;board++)if(s.local[board]===null&&(s.forced===null||s.forced===board))for(let cell=0;cell<9;cell++)if(s.cells[board][cell]===null)expected.push({board,cell});
   assert.deepEqual(legalBoardMoves(s),expected);assert.ok(expected.length>0);
   const selected=expected[Math.floor(random()*expected.length)],before=structuredClone(s),actor=s.turn;
   s=moveBoardGame(s,actor,{type:'place',...selected});assert.deepEqual(before.cells.flat().filter(c=>c!==null).length+1,s.cells.flat().filter(c=>c!==null).length);
   assert.equal(s.turn,1-actor);assert.ok(++moves<82);
   for(let b=0;b<s.cells.length;b++){
    const width=game==='four-in-a-row'?7:3,height=game==='four-in-a-row'?6:3,length=game==='four-in-a-row'?4:3;
    const won=oracleWinner(s.cells[b],width,height,length);const expectedLocal=won??(s.cells[b].every(c=>c!==null)?'draw':null);assert.equal(s.local[b],expectedLocal);
   }
   const expectedResult=game==='ultimate-tic-tac-toe'?(oracleWinner(s.local,3,3,3)??(s.local.every(c=>c!==null)?'draw':null)):s.local[0];assert.equal(s.roundResult,expectedResult);
   if(game==='ultimate-tic-tac-toe')assert.equal(s.forced,s.local[selected.cell]===null?selected.cell:null);
   if(game==='four-in-a-row')for(let col=0;col<7;col++){let foundPiece=false;for(let row=0;row<6;row++){if(s.cells[0][row*7+col]!==null)foundPiece=true;else assert.equal(foundPiece,false,'gravity leaves no holes');}}
   if(before.cells[selected.board][selected.cell]!==null && game!=='four-in-a-row')assert.fail('placed on occupied cell');
   assert.equal('identities' in projectBoardGame(s),false);
  }
  assert.equal(legalBoardMoves(s).length,0);assert.equal(s.scores.reduce((a,b)=>a+b,0),s.roundResult==='draw'?0:1);
 }
});
test('all geometrically valid Four in a Row segments can be completed legally',()=>{
 let fixtures=0;
 for(let row=0;row<6;row++)for(let col=0;col<7;col++)for(const [dr,dc]of [[0,1],[1,0],[1,1],[1,-1]]){
  const endRow=row+3*dr,endCol=col+3*dc;if(endRow<0||endRow>=6||endCol<0||endCol>=7)continue;
  for(const player of [0,1]){
   let s=createBoardGame('four-in-a-row');s.turn=player;
   const landing=dc===0?0:3,landingRow=row+dr*landing,landingCol=col+dc*landing;
   for(let i=0;i<4;i++)if(i!==landing)s.cells[0][(row+dr*i)*7+col+dc*i]=player;
   // Fill supports only below the final landing square; other fixtures may include unsupported
   // existing marks deliberately, so every possible geometric segment is isolated.
   for(let below=landingRow+1;below<6;below++)if(s.cells[0][below*7+landingCol]===null)s.cells[0][below*7+landingCol]=1-player;
   s=moveBoardGame(s,player,{type:'place',cell:landingCol});assert.equal(s.roundResult,player);fixtures++;
  }
 }
 assert.equal(fixtures,138);
});
test('Who Is It seeded questions eliminate only false candidates and never expose identities',()=>{
 for(let seed=1;seed<=120;seed++){
  const random=seeded(seed),ids=[Math.floor(random()*24),Math.floor(random()*24)];let s=createBoardGame('who-is-it',{identities:ids});const candidates=[CHARACTERS.map(c=>c.id),CHARACTERS.map(c=>c.id)];
  for(let turn=0;turn<16;turn++){
   const actor=s.turn,other=1-actor,attribute=['hair','glasses','hat','shirt'][Math.floor(random()*4)],value=CHARACTERS[Math.floor(random()*24)][attribute];
   s=moveBoardGame(s,actor,{type:'question',attribute,value});const answer=s.questions.at(-1).answer;
   candidates[actor]=candidates[actor].filter(id=>(CHARACTERS[id][attribute]===value)===answer);assert.ok(candidates[actor].includes(ids[other]));
   const own=projectBoardGame(s,actor),display=projectBoardGame(s);assert.equal(own.ownIdentity,ids[actor]);assert.equal(display.ownIdentity,null);assert.equal('identities'in own,false);assert.equal('identities'in display,false);
  }
  const actor=s.turn;s=moveBoardGame(s,actor,{type:'guess',character:ids[1-actor]});assert.equal(s.roundResult,actor);assert.equal(s.scores[actor],1);
 }
});
test('every reachable classic Tic-Tac-Toe position agrees with independent winner model',()=>{
 const seen=new Set();let terminals=0;
 function visit(s){const key=JSON.stringify(s.cells[0]);if(seen.has(key))return;seen.add(key);
  const winner=oracleWinner(s.cells[0],3,3,3),full=s.cells[0].every(c=>c!==null);assert.equal(s.roundResult,winner??(full?'draw':null));
  const filled=s.cells[0].filter(c=>c!==null).length;assert.equal(s.turn,filled%2);
  if(s.roundResult!==null){terminals++;assert.equal(legalBoardMoves(s).length,0);return;}
  for(let cell=0;cell<9;cell++)if(s.cells[0][cell]===null)visit(moveBoardGame(s,s.turn,{type:'place',cell}));
 }
 visit(createBoardGame('tic-tac-toe'));assert.equal(seen.size,5478);assert.equal(terminals,958);
});

test('Ultimate global draw ends the game without awarding a winner or allowing another round',()=>{
 let s=createBoardGame('ultimate-tic-tac-toe');
 s.local=Array(9).fill('draw');s.local[8]=null;
 s.cells[8]=[0,1,0,0,1,1,1,0,null];s.turn=0;s.forced=8;
 s=moveBoardGame(s,0,{type:'place',board:8,cell:8});
 assert.equal(s.roundResult,'draw');assert.equal(s.ended,true);assert.equal(s.winner,null);assert.deepEqual(s.scores,[0,0]);
 assert.deepEqual(legalBoardMoves(s),[]);assert.throws(()=>moveBoardGame(s,0,{type:'next-round'}));
});
