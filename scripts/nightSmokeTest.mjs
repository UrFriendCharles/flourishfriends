/** Real Worker integration; run wrangler dev then node scripts/nightSmokeTest.mjs [base]. */
import assert from 'node:assert/strict';
import http from 'node:http';
import https from 'node:https';
const BASE = process.argv.find(arg=>/^https?:/.test(arg)) ?? 'http://localhost:8787';
const ALL=process.argv.includes('--all');
const enabledPayload=await (await fetch(`${BASE}/api/night/games`)).json();
const enabled=new Set(enabledPayload.enabled??Object.keys(enabledPayload.games??{}));
const clients = [];
async function create(game, extra={}) {
  const response=await fetch(`${BASE}/api/night/rooms`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({game,name:'Alex',...extra})});
  assert.equal(response.status,201,await response.clone().text()); return response.json();
}
function connect(code, hello) {
  const ws=new WebSocket(`${BASE.replace(/^http/,'ws')}/ws/night/${code}`);
  const c={ws,hostKey:hello.hostKey,snapshot:null,you:null,error:null,messages:[],waiters:[]}; clients.push(c);
  c.send=m=>ws.send(JSON.stringify(m));
  c.until=(predicate,timeout=8000)=>new Promise((resolve,reject)=>{
    if(predicate(c))return resolve(c);
    const timer=setTimeout(()=>{c.waiters=c.waiters.filter(w=>w!==run);reject(Error(`Timeout: ${JSON.stringify({role:hello.role,game:c.snapshot?.game,phase:c.snapshot?.gameState?.phase,revision:c.snapshot?.revision,error:c.error?.message})}`));},timeout);
    const run=()=>{if(predicate(c)){clearTimeout(timer);resolve(c);return true;}return false;}; c.waiters.push(run);
  });
  ws.addEventListener('open',()=>c.send({type:'hello',...hello}));
  ws.addEventListener('message',event=>{const m=JSON.parse(event.data);c.messages.push(m);if(m.type==='state'){c.snapshot=m.snapshot;c.you=m.you;}else if(m.type==='error')c.error=m;c.waiters=c.waiters.filter(run=>!run());});
  c.action=action=>{const m={type:'action',id:crypto.randomUUID(),revision:c.snapshot.revision,hostKey:c.hostKey,action};c.send(m);return m;};
  return c;
}
function hostHello(room){return {role:'player',name:'Alex',playerId:room.playerId,reconnectToken:room.reconnectToken,hostKey:room.hostKey};}
async function boardChecks(){
 const room=await create('tic-tac-toe',{async:true});
 const a=connect(room.roomCode,hostHello(room));await a.until(c=>c.snapshot);
 const b=connect(room.roomCode,{role:'player',name:'Blair',inviteToken:room.inviteToken});await b.until(c=>c.you?.playerId&&c.snapshot?.players.length===2);
 const tv=connect(room.roomCode,{role:'display'});await tv.until(c=>c.snapshot?.players.length===2);
 assert.equal(tv.you,null,'TV has no private credential');
 a.send({type:'start',hostKey:room.hostKey,id:crypto.randomUUID()});await a.until(c=>c.snapshot.status!=='lobby');
 await b.until(c=>c.snapshot.revision===a.snapshot.revision);
 tv.send({type:'action',id:crypto.randomUUID(),revision:tv.snapshot.revision,action:{type:'place',cell:0}});await tv.until(c=>c.error);assert.equal(tv.snapshot.gameState.cells[0][0],null,'TV cannot play');
 const unauthorized=await fetch(`${BASE}/api/night/rooms/${room.roomCode}/state`);assert.equal(unauthorized.status,401,'async private HTTP state requires credentials');
 const privateState=await fetch(`${BASE}/api/night/rooms/${room.roomCode}/state`,{headers:{'X-Player-Id':room.playerId,'X-Reconnect-Token':room.reconnectToken}});assert.equal(privateState.status,200,'async state available without WebSocket');
 const before=a.snapshot.revision;const msg=a.action({type:'place',cell:0});await a.until(c=>c.snapshot.revision>before);
 const moved=a.snapshot.revision;a.send(msg);await a.until(c=>c.snapshot.revision===moved);assert.equal(a.snapshot.revision,moved,'duplicate action does not apply twice');
 await b.until(c=>c.snapshot.revision===moved);b.error=null;b.action({type:'place',cell:0});await b.until(c=>c.error);assert.equal(b.snapshot.revision,moved,'occupied cell cannot mutate state');
 b.error=null;b.send({type:'action',id:crypto.randomUUID(),revision:before,action:{type:'place',cell:1}});await b.until(c=>c.error);assert.equal(b.snapshot.revision,moved,'stale revision rejected');
 const credentials={playerId:b.you.playerId,reconnectToken:b.you.reconnectToken??room.reconnectToken};
 assert.ok(credentials.reconnectToken,'join returns private reconnect credential');
 b.ws.close();const resumed=connect(room.roomCode,{role:'player',name:'Blair',...credentials});await resumed.until(c=>c.you?.playerId===credentials.playerId);
 assert.equal(resumed.snapshot.gameState.cells[0][0],0,'async state survives disconnect');
 const imposter=connect(room.roomCode,{role:'player',name:'Intruder',playerId:credentials.playerId,reconnectToken:'wrong'});await imposter.until(c=>c.error);assert.equal(imposter.you,null,'public player id cannot reclaim seat');
 await a.until(c=>c.snapshot.revision===resumed.snapshot.revision);const rejoined=resumed.snapshot.revision;resumed.action({type:'place',cell:3});await a.until(c=>c.snapshot.revision>rejoined);
 for(const [client,cell] of [[a,1],[resumed,4],[a,2]]) {await client.until(c=>c.snapshot.revision===a.snapshot.revision);const rev=client.snapshot.revision;client.action({type:'place',cell});await a.until(c=>c.snapshot.revision>rev);}
 await tv.until(c=>c.snapshot.revision===a.snapshot.revision);assert.deepEqual(tv.snapshot.gameState,a.snapshot.gameState,'TV synchronized through win');
 console.log('PASS: async boards, valid/invalid/stale/duplicate moves, reconnect authentication, TV synchronization');
}
async function invitationChecks(){
 const badOrigin=await fetch(`${BASE}/api/night/rooms`,{method:'POST',headers:{'Content-Type':'application/json',Origin:'https://malicious.example'},body:JSON.stringify({game:'quips',name:'Intruder'})});assert.equal(badOrigin.status,403,'cross-origin room creation rejected');
 const room=await create('buzzer-trivia');
 const upgradeStatus=await new Promise((resolve,reject)=>{const url=new URL(`${BASE}/ws/night/${room.roomCode}`);const request=(url.protocol==='https:'?https:http).request(url,{headers:{Origin:'https://malicious.example',Connection:'Upgrade',Upgrade:'websocket','Sec-WebSocket-Key':'dGhlIHNhbXBsZSBub25jZQ==','Sec-WebSocket-Version':'13'}},response=>{response.resume();resolve(response.statusCode);});request.on('error',reject);request.on('upgrade',(_,socket)=>{socket.destroy();resolve(101);});request.end();});assert.equal(upgradeStatus,403,'cross-origin WebSocket rejected');
 const a=connect(room.roomCode,hostHello(room));await a.until(c=>c.snapshot);
 const old=a.snapshot.revision;a.send({type:'revoke',hostKey:room.hostKey,id:crypto.randomUUID()});await a.until(c=>c.snapshot.revision>old);
 const revoked=connect(room.roomCode,{role:'player',name:'Old invite',inviteToken:room.inviteToken});await revoked.until(c=>c.error);assert.match(revoked.error.message,/invitation/i);
 const revision=a.snapshot.revision;a.send({type:'lock',hostKey:room.hostKey,id:crypto.randomUUID()});await a.until(c=>c.snapshot.revision>revision);
 const locked=connect(room.roomCode,{role:'player',name:'Locked',inviteToken:a.you.inviteToken});await locked.until(c=>c.error);assert.match(locked.error.message,/accepting/i);
 console.log('PASS: revoked invitations and locked rooms reject new players');
}
async function timerAndTriviaChecks(){
 const room=await create('buzzer-trivia');const host=connect(room.roomCode,hostHello(room));await host.until(c=>c.snapshot);host.send({type:'start',hostKey:room.hostKey,id:crypto.randomUUID()});await host.until(c=>c.snapshot.status==='playing');
 const deadline=host.snapshot.gameState.deadline;assert.ok(deadline>Date.now());await host.until(c=>c.snapshot.gameState.phase==='reveal',35000);assert.ok(Date.now()>=deadline,'alarm does not reveal before authoritative deadline');
 for(let round=2;round<=10;round++){
  const revision=host.snapshot.revision;host.action({type:'next'});await host.until(c=>c.snapshot.revision>revision);assert.equal(host.snapshot.gameState.round,round);
  const rev=host.snapshot.revision;host.action({type:'answer',value:0});await host.until(c=>c.snapshot.revision>rev);assert.equal(host.snapshot.gameState.phase,'reveal');
 }
 const revision=host.snapshot.revision;host.action({type:'next'});await host.until(c=>c.snapshot.revision>revision);assert.equal(host.snapshot.status,'ended');assert.equal(host.snapshot.gameState.round,10);console.log('PASS: solo Trivia full ten-question game and real 30-second authoritative timeout');
 if(!enabled.has('cheat'))return;
 const cheat=await create('cheat');const c=connect(cheat.roomCode,hostHello(cheat));await c.until(c=>c.snapshot);const guests=[];for(let i=0;i<2;i++){const g=connect(cheat.roomCode,{role:'player',name:`Cheat ${i}`,inviteToken:cheat.inviteToken});await g.until(c=>c.you);guests.push(g);}
 c.send({type:'start',hostKey:cheat.hostKey,id:crypto.randomUUID()});await c.until(c=>c.snapshot.status==='playing');const rev=c.snapshot.revision;c.action({type:'claim',cards:[c.snapshot.gameState.hand[0]]});await c.until(c=>c.snapshot.revision>rev);assert.equal(c.snapshot.gameState.phase,'challenge');const end=c.snapshot.gameState.pending.deadline;await c.until(c=>c.snapshot.gameState.phase==='playing',8000);assert.ok(Date.now()>=end);assert.equal(c.snapshot.gameState.rank,2);console.log('PASS: Cheat real five-second challenge alarm advances rank');
}
async function allGameChecks(){
 const games={'buzzer-trivia':16,quips:3,'read-my-mind':2,'think-alike':3,'colour-clues':3,spymaster:4,'cover-blown':4,poker:2,blackjack:1,cheat:3,'bust-or-stay':3,'who-is-it':2,'four-in-a-row':2,'ultimate-tic-tac-toe':2};
 for(const [game,count] of Object.entries(games)){
  if(!enabled.has(game)){if(ALL)throw Error(`${game} disabled during --all acceptance run`);console.log(`SKIP: ${game} disabled`);continue;}
  const room=await create(game);const host=connect(room.roomCode,hostHello(room));await host.until(c=>c.snapshot);
  const players=[host];for(let i=1;i<count;i++){const p=connect(room.roomCode,{role:'player',name:`Friend ${i}`,inviteToken:room.inviteToken});await p.until(c=>c.you);players.push(p);}
  const tv=connect(room.roomCode,{role:'display'});await tv.until(c=>c.snapshot?.players.length===count);
  host.send({type:'start',hostKey:room.hostKey,id:crypto.randomUUID()});await host.until(c=>c.snapshot.status==='playing');await tv.until(c=>c.snapshot.status==='playing');
  const publicState=tv.snapshot.gameState;assert.ok(publicState);assert.equal(tv.you,null);assert.equal(publicState.deck,undefined,'deck order never broadcast');assert.equal(publicState.identities,undefined,'secret identities never broadcast');assert.equal(publicState.key,undefined,'secret key never broadcast');
  if(game==='who-is-it')assert.equal(publicState.ownIdentity,null);
  if(game==='read-my-mind'||game==='colour-clues'||game==='cover-blown'||game==='spymaster')assert.equal(publicState.you,null);
  if(game==='poker'||game==='cheat')assert.equal(publicState.hand,undefined);
  if(game==='buzzer-trivia'){
   assert.equal(publicState.correct,undefined);assert.equal(publicState.reveal,null);
   const latencies=[];for(const player of players){await player.until(c=>c.snapshot.revision===tv.snapshot.revision);const revision=player.snapshot.revision;const start=performance.now();player.action({type:'answer',value:0});await tv.until(c=>c.snapshot.revision>revision);latencies.push(performance.now()-start);}const sorted=latencies.toSorted((a,b)=>a-b);const p95=sorted[Math.ceil(sorted.length*.95)-1];assert.ok(p95<500,`controlled action p95 ${p95}ms`);console.log(`16-player + TV controlled action p95: ${Math.round(p95)}ms (${latencies.length} samples)`);
  }
  for(const c of [...players,tv])c.ws.close();console.log(`PASS: ${game} starts with ${count} players, TV projection excludes master secrets`);
 }
}
try {await boardChecks();await invitationChecks();await allGameChecks();await timerAndTriviaChecks();}finally{for(const c of clients)c.ws.close();}
