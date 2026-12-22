/** Replay a reachable seeded Ultimate draw through the authoritative server. No state injection. */
import assert from 'node:assert/strict';
import {createBoardGame,moveBoardGame,legalBoardMoves} from '../src/gameNight/boards.ts';
const base=process.argv[2]??'http://localhost:8787';
const flags=await(await fetch(`${base}/api/night/games`)).json();
if(!flags.enabled?.includes('ultimate-tic-tac-toe')){console.log('SKIP: Ultimate is disabled');process.exit(0);}
function drawPlan(){
 for(let seed=1;seed<=10000;seed++){
  let n=seed;const random=()=>{n=(Math.imul(n,1664525)+1013904223)>>>0;return n/4294967296;};
  let state=createBoardGame('ultimate-tic-tac-toe');const moves=[];
  while(state.roundResult===null&&!state.ended){const legal=legalBoardMoves(state);assert.ok(legal.length);const move=legal[Math.floor(random()*legal.length)];moves.push({seat:state.turn,...move});state=moveBoardGame(state,state.turn,{type:'place',...move});}
  if(state.roundResult==='draw'){assert.equal(state.winner,null);assert.ok(state.local.every(v=>v!==null));return {seed,moves};}
 }
 throw Error('Could not find a seeded reachable draw.');
}
const plan=drawPlan(),clients=[];
function connect(code,hello){
 const ws=new WebSocket(`${base.replace(/^http/,'ws')}/ws/night/${code}`),c={ws,snapshot:null,you:null,error:null,listeners:new Set()};clients.push(c);
 c.until=(predicate,timeout=10000)=>new Promise((resolve,reject)=>{if(predicate(c))return resolve();const timer=setTimeout(()=>{c.listeners.delete(run);reject(Error('Timed out waiting for Ultimate room state.'));},timeout);const run=()=>{if(predicate(c)){clearTimeout(timer);c.listeners.delete(run);resolve();}};c.listeners.add(run);});
 c.send=message=>ws.send(JSON.stringify(message));ws.addEventListener('open',()=>c.send({type:'hello',...hello}));ws.addEventListener('message',event=>{const m=JSON.parse(event.data);if(m.type==='state'){c.snapshot=m.snapshot;c.you=m.you;}else c.error=m;for(const run of c.listeners)run();});return c;
}
try{
 const response=await fetch(`${base}/api/night/rooms`,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({game:'ultimate-tic-tac-toe',name:'Draw host'})});assert.equal(response.status,201);const room=await response.json();
 const host=connect(room.roomCode,{role:'player',name:'Draw host',playerId:room.playerId,reconnectToken:room.reconnectToken});await host.until(c=>c.you);
 const guest=connect(room.roomCode,{role:'player',name:'Draw guest',inviteToken:room.inviteToken});await guest.until(c=>c.you);const tv=connect(room.roomCode,{role:'display'});await tv.until(c=>c.snapshot);
 host.send({type:'start',id:crypto.randomUUID(),hostKey:room.hostKey});await host.until(c=>c.snapshot.status==='playing');
 for(const move of plan.moves){
  const player=[host,guest][move.seat];await player.until(c=>c.snapshot.revision===host.snapshot.revision);const revision=player.snapshot.revision;
  assert.equal(player.snapshot.gameState.turn,move.seat);assert.ok(player.snapshot.gameState.legalMoves.some(m=>m.board===move.board&&m.cell===move.cell));
  player.send({type:'action',id:crypto.randomUUID(),revision,action:{type:'place',board:move.board,cell:move.cell}});await host.until(c=>c.snapshot.revision>revision||player.error);assert.equal(player.error,null);
 }
 await tv.until(c=>c.snapshot.status==='ended');assert.equal(host.snapshot.status,'ended');
 for(const c of[host,tv]){assert.equal(c.snapshot.gameState.roundResult,'draw');assert.equal(c.snapshot.gameState.winner,null);assert.equal(c.snapshot.gameState.ended,true);assert.deepEqual(c.snapshot.gameState.legalMoves,[]);assert.deepEqual(c.snapshot.gameState.scores,[0,0]);}
 const revision=host.snapshot.revision;host.send({type:'action',id:crypto.randomUUID(),revision,action:{type:'next-round'}});await host.until(c=>c.error);assert.equal(host.snapshot.revision,revision,'terminal draw does not start another round');host.error=null;
 host.send({type:'rematch',id:crypto.randomUUID(),hostKey:room.hostKey});await host.until(c=>c.snapshot.status==='playing'&&c.snapshot.revision>revision);assert.equal(host.snapshot.gameState.roundResult,null);assert.equal(host.snapshot.gameState.ended,false);assert.equal(host.snapshot.gameState.legalMoves.length,81);
 console.log(`PASS: reachable Ultimate draw (seed ${plan.seed}, ${plan.moves.length} validated moves) ends match with no winner, no legal moves, read-only TV agreement and fresh rematch`);
}finally{for(const c of clients)c.ws.close();}
