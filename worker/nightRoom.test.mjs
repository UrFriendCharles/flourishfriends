import assert from 'node:assert/strict';
import {test} from 'node:test';
import {build} from 'esbuild';
await build({entryPoints:['worker/nightRoom.ts'],bundle:true,platform:'node',format:'esm',outfile:'node_modules/.tmp/nightRoom.test.bundle.mjs'});
const {NightRoom}=await import('../node_modules/.tmp/nightRoom.test.bundle.mjs');
function state(saved=new Map()) {
 const ctx={ready:null,sockets:[],alarmAt:null,storage:{async get(key){return structuredClone(saved.get(key));},async put(key,v){saved.set(key,structuredClone(v));},async setAlarm(at){ctx.alarmAt=at;},async deleteAll(){saved.clear();}},blockConcurrencyWhile(fn){ctx.ready=fn();},getWebSockets(){return ctx.sockets;}};
 return ctx;
}
function socket(ctx) {const ws={identity:null,messages:[],closed:false,serializeAttachment(v){this.identity=structuredClone(v);},deserializeAttachment(){return this.identity;},send(raw){this.messages.push(JSON.parse(raw));},close(){this.closed=true;}};ctx.sockets.push(ws);return ws;}
async function request(room,path,body){return room.fetch(new Request('https://room'+path,body?{method:'POST',body:JSON.stringify(body)}:undefined));}
async function send(room,ws,msg){await room.webSocketMessage(ws,JSON.stringify(msg));return ws.messages.at(-1);}
const hostHello=r=>({type:'hello',role:'player',name:'Host',playerId:r.playerId,reconnectToken:r.reconnectToken});
async function setup(game='tic-tac-toe',extra={}) {
 const saved=new Map(),ctx=state(saved),env={}; const room=new NightRoom(ctx,env);await ctx.ready;
 const result=await request(room,'/init',{roomCode:'ABCDEF',game,name:'Host',...extra});assert.equal(result.status,201);const credentials=await result.json();
 const host=socket(ctx);await send(room,host,hostHello(credentials));
 return {room,ctx,saved,env,credentials,host};
}
test('room hibernation preserves moves and reconnect authentication; async expiry is seven days',async()=>{
 const {room,ctx,saved,env,credentials,host}=await setup('tic-tac-toe',{async:true});
 const other=socket(ctx);await send(room,other,{type:'hello',role:'player',name:'Second',inviteToken:credentials.inviteToken});const second=other.messages.at(-1).you;
 await send(room,host,{type:'start',id:'start',hostKey:credentials.hostKey});
 let snap=host.messages.at(-1).snapshot;
 await send(room,host,{type:'action',id:'move1',revision:snap.revision,action:{type:'place',cell:0}});
 const before=host.messages.at(-1).snapshot;assert.equal(before.gameState.cells[0][0],0);
 assert.ok(before.expiresAt-before.serverNow>6.99*86400000);assert.equal(ctx.alarmAt,before.expiresAt,'async schedules expiry without polling');
 const resumedCtx=state(saved),resumed=new NightRoom(resumedCtx,env);await resumedCtx.ready;
 const player=socket(resumedCtx);await send(resumed,player,{type:'hello',role:'player',playerId:second.playerId,reconnectToken:second.reconnectToken});
 const stateAfter=player.messages.at(-1);assert.equal(stateAfter.snapshot.gameState.cells[0][0],0);
 const thief=socket(resumedCtx);const rejected=await send(resumed,thief,{type:'hello',role:'player',playerId:second.playerId,reconnectToken:'wrong'});assert.equal(rejected.type,'error');
 const res=await resumed.fetch(new Request('https://room/state',{headers:{'X-Player-Id':second.playerId,'X-Reconnect-Token':second.reconnectToken}}));assert.equal(res.status,200);
 assert.equal((await request(resumed,'/state')).status,401);
});
test('invalid game identifiers cannot select inherited properties; flags prevent init',async()=>{
 for(const game of ['constructor','__proto__','invalid']){const ctx=state(),room=new NightRoom(ctx,{});await ctx.ready;assert.equal((await request(room,'/init',{game})).status,400);}
 const ctx=state(),room=new NightRoom(ctx,{NIGHT_DISABLED_GAMES:'tic-tac-toe'});await ctx.ready;assert.equal((await request(room,'/init',{game:'tic-tac-toe'})).status,400);
});
test('expiry closes connections and deletes credentials after hibernation; display does not extend life',async()=>{
 const {ctx,saved,env,room}=await setup();const tv=socket(ctx);const stored=saved.get('room');
 const exp=stored.lastActivity+86400000;await send(room,tv,{type:'hello',role:'display'});assert.equal(saved.get('room').lastActivity,stored.lastActivity);
 const oldNow=Date.now;try{Date.now=()=>exp+1;const resumedCtx=state(saved),resumed=new NightRoom(resumedCtx,env);await resumedCtx.ready;const ws=socket(resumedCtx);await resumed.alarm();assert.equal(saved.size,0);assert.equal(ws.closed,true);assert.equal((await (await request(resumed,'/exists')).json()).exists,false);}finally{Date.now=oldNow;}
});
test('trivia deadlines survive hibernation and reveal only when due',async()=>{
 const {room,ctx,saved,env,credentials,host}=await setup('buzzer-trivia');await send(room,host,{type:'start',id:'start',hostKey:credentials.hostKey});
 const before=host.messages.at(-1).snapshot;assert.equal(before.gameState.reveal,null);assert.equal(ctx.alarmAt,before.gameState.deadline);
 const oldNow=Date.now;try{Date.now=()=>before.gameState.deadline+1;const resumedCtx=state(saved),resumed=new NightRoom(resumedCtx,env);await resumedCtx.ready;await resumed.alarm();assert.equal(saved.get('room').gameState.phase,'reveal');assert.ok(resumedCtx.alarmAt>Date.now(),'no expired-deadline hot loop');}finally{Date.now=oldNow;}
});
test('public display and other player projection never expose hidden identities or reconnect credentials',async()=>{
 const {room,ctx,credentials,host}=await setup('who-is-it');const other=socket(ctx);await send(room,other,{type:'hello',role:'player',name:'Second'});
 const tv=socket(ctx);await send(room,tv,{type:'hello',role:'display'});await send(room,host,{type:'start',id:'start',hostKey:credentials.hostKey});
 const msg=tv.messages.at(-1);assert.equal(msg.you,null);assert.equal(msg.snapshot.gameState.identities,undefined);assert.equal(msg.snapshot.gameState.ownIdentity,null);
 const raw=JSON.stringify(msg);for(const secret of [credentials.hostKey,credentials.reconnectToken,credentials.inviteToken])assert.equal(raw.includes(secret),false);
 assert.equal(other.messages.at(-1).you.host,false);
});
test('host may switch games in the same lobby while retaining authenticated seats',async()=>{
 const {room,ctx,credentials,host}=await setup();const other=socket(ctx);await send(room,other,{type:'hello',role:'player',name:'Friend'});
 const before=host.messages.at(-1).snapshot.players.map(p=>p.id);
 const rejected=await send(room,other,{type:'set-game',game:'four-in-a-row',id:'nope',hostKey:credentials.hostKey});assert.equal(rejected.type,'error');
 await send(room,host,{type:'set-game',game:'four-in-a-row',id:'switch',hostKey:credentials.hostKey});const after=host.messages.at(-1).snapshot;
 assert.equal(after.game,'four-in-a-row');assert.deepEqual(after.players.map(p=>p.id),before);assert.equal(after.gameState,null);
 await send(room,host,{type:'start',id:'start',hostKey:credentials.hostKey});assert.equal(host.messages.at(-1).snapshot.gameState.game,'four-in-a-row');
});
test('unknown stored schema fails closed and preserves state across init and alarms',async()=>{
 const raw={schemaVersion:99,private:'future-version-data'},saved=new Map([['room',raw]]),ctx=state(saved),room=new NightRoom(ctx,{});await ctx.ready;
 assert.equal((await request(room,'/exists')).status,503);assert.equal((await request(room,'/init',{game:'tic-tac-toe'})).status,503);
 await room.alarm();assert.deepEqual(saved.get('room'),raw);assert.equal(saved.size,1);
});
test('malformed host game switches cannot partially mutate in-memory state',async()=>{
 const {room,credentials,host}=await setup();const initial=host.messages.at(-1).snapshot;
 const error=await send(room,host,{type:'set-game',id:'invalid-settings',hostKey:credentials.hostKey,game:'buzzer-trivia',settings:'bad'});assert.equal(error.type,'error');
 const publicInfo=await (await request(room,'/exists')).json();assert.equal(publicInfo.game,initial.game);
 const response=await room.fetch(new Request('https://room/state',{headers:{'X-Player-Id':credentials.playerId,'X-Reconnect-Token':credentials.reconnectToken}}));const after=await response.json();assert.equal(after.snapshot.revision,initial.revision);
});
