/** Play complete games through authoritative Worker sockets using only each seat's projection. */
import assert from 'node:assert/strict';
const base=process.argv.find(a=>/^http/.test(a))??'http://localhost:8788';
const counts={quips:3,'read-my-mind':2,'think-alike':3,'colour-clues':3,spymaster:4,'cover-blown':4,poker:2,blackjack:1,cheat:3,'bust-or-stay':3,'who-is-it':2,'four-in-a-row':2,'ultimate-tic-tac-toe':2};
/** --hosted: the creator only hosts, and must never receive more than the public TV does. */
const hosted=process.argv.includes('--hosted');
const sockets=[];
function connect(code,hello){const ws=new WebSocket(`${base.replace(/^http/,'ws')}/ws/night/${code}`);sockets.push(ws);const c={ws,s:null,you:null,error:null};c.send=m=>ws.send(JSON.stringify(m));c.until=(predicate,ms=10000)=>new Promise((resolve,reject)=>{if(predicate(c))return resolve();const timer=setTimeout(()=>{c.listeners.delete(run);reject(Error(`Timed out: ${c.s?.game} ${c.s?.gameState?.phase??c.s?.status} ${c.error?.message??''}`));},ms);const run=()=>{if(predicate(c)){clearTimeout(timer);c.listeners.delete(run);resolve();}};c.listeners.add(run);});c.listeners=new Set();ws.addEventListener('open',()=>c.send({type:'hello',...hello}));ws.addEventListener('message',e=>{const m=JSON.parse(e.data);if(m.type==='state'){c.s=m.snapshot;c.you=m.you;}else c.error=m;for(const run of c.listeners)run();});return c;}
async function play(game,count){const response=await fetch(`${base}/api/night/rooms`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({game,name:'Host',hosting:hosted})});assert.equal(response.status,201,game);const room=await response.json();const host=connect(room.roomCode,hosted?{role:'host',hostKey:room.hostKey}:{role:'player',name:'Host',...room});await host.until(c=>c.you);if(hosted)assert.equal(host.s.players.length,0,'host holds no seat');const players=hosted?[]:[host];for(let i=players.length;i<count;i++){const p=connect(room.roomCode,{role:'player',name:`Player ${i}`,inviteToken:room.inviteToken});await p.until(c=>c.you);players.push(p);}const tv=connect(room.roomCode,{role:'display'});await tv.until(c=>c.s);host.send({type:'start',id:crypto.randomUUID(),hostKey:room.hostKey});await host.until(c=>c.s.status==='playing');let moves=0;
 async function act(p,action){await p.until(c=>c.s.revision===host.s.revision);const revision=p.s.revision;p.error=null;p.send({type:'action',id:crypto.randomUUID(),revision,hostKey:p===host?room.hostKey:undefined,action});await host.until(c=>c.s.revision>revision||p.error);assert.equal(p.error,null,`${game} ${JSON.stringify(action)} ${p.error?.message}`);moves++;}
 const byId=id=>players.find(p=>p.you.playerId===id);
 while(host.s.status!=='ended'&&moves<1600){
  for(const p of [...players,tv])await p.until(c=>c.s.revision===host.s.revision);
  if(hosted){assert.deepEqual(host.s.gameState,tv.s.gameState,`${game} host sees only the public view`);assert.equal(host.you.playerId,undefined);assert.equal(host.s.gameState.you??null,null);}
  const s=host.s.gameState,phase=s.phase;
  if(s.roundResult!==undefined){
   if(s.roundResult!==null){await act(host,{type:'next-round'});continue;}
   const p=players[s.turn];if(game==='who-is-it'){const target=players[1-s.turn].s.gameState.ownIdentity;await act(p,{type:'guess',character:target});}
   else if(game==='four-in-a-row'){const column=s.turn===s.starter?0:1;await act(p,{type:'place',cell:column});}
   else {const m=s.legalMoves[0];await act(p,{type:'place',...m});}continue;
  }
  if(phase==='reveal'){await act(host,{type:'next'});continue;}
  if(game==='quips'){
   if(phase==='write'){const p=players.find(p=>p.s.gameState.you.prompts.some(q=>!q.submitted));const q=p.s.gameState.you.prompts.find(q=>!q.submitted);await act(p,{type:'text',value:`Answer ${moves}`,count:q.index});}
   else {const p=players.find(p=>p.s.gameState.you.canVote!==false);assert.ok(p);await act(p,{type:'vote',value:0});}continue;
  }
  if(game==='read-my-mind'||game==='colour-clues'){
   const giver=byId(s.giver);if(phase==='clue')await act(giver,{type:'clue',value:'Friendly sunshine'});else {const p=players.find(p=>p!==giver&&!s.answered.includes(p.you.playerId));await act(p,{type:'guess',value:giver.s.gameState.you.target});}continue;
  }
  if(game==='think-alike'){const p=players.find(p=>!s.answered.includes(p.you.playerId));await act(p,{type:'text',value:'apple'});continue;}
  if(game==='spymaster'){
   const captain=players[s.team];if(phase==='clue')await act(captain,{type:'clue',value:'friendly',count:1});else {const operative=players.find((p,i)=>i>=2&&i%2===s.team);const trap=captain.s.gameState.you.key.indexOf('trap');await act(operative,{type:'guess',value:trap});}continue;
  }
  if(game==='cover-blown'){
   const imposter=players.find(p=>p.s.gameState.you.role==='imposter');if(phase==='write'){const p=players.find(p=>!s.answered.includes(p.you.playerId));await act(p,{type:'text',value:`Friendly clue ${moves}`});}
   else if(phase==='discuss')await act(host,{type:'next'});
   else if(phase==='vote'){const p=players.find(p=>p.s.gameState.you.canVote);assert.ok(p,'unvoted player');await act(p,{type:'vote',value:p===imposter?players.find(p=>p!==imposter).you.playerId:imposter.you.playerId});}
   else await act(imposter,{type:'guess',value:players.find(p=>p!==imposter).s.gameState.you.secret});continue;
  }
  if(game==='poker'){const p=byId(s.turn);const self=s.players.find(p=>p.id===s.turn);await act(p,{type:s.currentBet>self.street?'call':'check'});continue;}
  if(game==='blackjack'){if(phase==='betting'){const p=players.find(p=>s.bets[p.you.playerId]===undefined&&s.players.find(q=>q.id===p.you.playerId).chips>=2);await act(p,{type:'bet',amount:2});}else await act(byId(s.turn),{type:'stand'});continue;}
  if(game==='cheat'){if(phase==='challenge'){const revision=host.s.revision;await host.until(c=>c.s.revision>revision,8000);}else {const p=byId(s.turn);await act(p,{type:'claim',cards:p.s.gameState.hand.slice(0,4)});}continue;}
  if(game==='bust-or-stay'){const p=byId(s.turn);const self=s.players.find(p=>p.id===s.turn);await act(p,{type:self.drawn.length>=4?'bank':'draw'});continue;}
  throw Error(`No policy ${game}`);
 }
 assert.equal(host.s.status,'ended',`${game} terminates`);assert.ok(moves>0);
 const final=host.s.gameState;
 if(['quips','read-my-mind','think-alike','colour-clues','spymaster','cover-blown'].includes(game)){
  const expected={quips:900,'read-my-mind':48,'think-alike':24,'colour-clues':48,spymaster:2,'cover-blown':40}[game];
  assert.equal(Object.values(final.scores).reduce((sum,n)=>sum+n,0),expected,`${game} exact full-game score`);
 }
 if(game==='poker')assert.equal(final.players.reduce((sum,p)=>sum+p.chips,0),count*1000,'poker chips conserved after ten hands');
 if(game==='blackjack'){assert.ok(final.players.every(p=>Number.isFinite(p.chips)&&p.chips>=0));assert.equal(final.round,10);}
 if(game==='cheat'){assert.equal(final.players.reduce((sum,p)=>sum+p.cardCount,0)+final.pileCount,52);assert.ok(final.players.some(p=>p.cardCount===0));}
 if(game==='bust-or-stay')assert.ok(Math.max(...final.players.map(p=>p.score))>=200);
 if(game==='who-is-it'||game==='four-in-a-row')assert.equal(Math.max(...final.scores),2);
 if(game==='ultimate-tic-tac-toe')assert.equal(Math.max(...final.scores),1);
 await tv.until(c=>c.s.status==='ended');
 if(hosted){const old=host.s.revision;host.send({type:'rematch',id:crypto.randomUUID(),hostKey:room.hostKey});await host.until(c=>c.s.status==='playing'&&c.s.revision>old);host.ws.close();const again=connect(room.roomCode,{role:'host',hostKey:room.hostKey});await again.until(c=>c.you?.host);assert.equal(again.s.players.length,count);for(const p of [...players,tv,again])p.ws.close();console.log(`PASS: ${game} hosted without a seat (${moves} actions), public view only, rematch and host reconnect`);return;}
 // The same seats can rematch; host permissions remain scoped after reconnection.
 const credentials={playerId:host.you.playerId,reconnectToken:host.you.reconnectToken};const old=host.s.revision;host.send({type:'rematch',id:crypto.randomUUID(),hostKey:room.hostKey});await host.until(c=>c.s.status==='playing'&&c.s.revision>old);host.ws.close();const resumed=connect(room.roomCode,{role:'player',...credentials,name:'Host'});await resumed.until(c=>c.you?.playerId===credentials.playerId);assert.equal(resumed.s.players.length,count);for(const p of [...players,tv,resumed])p.ws.close();console.log(`PASS: ${game} full game (${moves} legal actions), scoring, TV, rematch and credentialed reconnect`);
}
try{for(const [game,count]of Object.entries(counts)){if(process.argv.includes('--game')&&process.argv[process.argv.indexOf('--game')+1]!==game)continue;await play(game,count);}}finally{for(const ws of sockets)ws.close();}
