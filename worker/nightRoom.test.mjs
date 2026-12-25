import {createBoardGame,moveBoardGame,legalBoardMoves,recoverBoardGame} from '../src/gameNight/boards.ts';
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
 const raw=JSON.stringify(msg);for(const secret of [credentials.hostKey,credentials.reconnectToken])assert.equal(raw.includes(secret),false);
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
test('configurable async expiry validates bounds and survives hibernation; live expiry stays one day',async()=>{
 for (const days of [1,3,30]) {
  const {saved,env,host,ctx}=await setup('tic-tac-toe',{async:true,settings:{expiryDays:days}});
  const snap=host.messages.at(-1).snapshot;assert.equal(snap.expiryDays,days);assert.ok(Math.abs(snap.expiresAt-snap.serverNow-days*86400000)<1000);assert.equal(ctx.alarmAt,snap.expiresAt);
  const resumedCtx=state(saved),resumed=new NightRoom(resumedCtx,env);await resumedCtx.ready;
  assert.equal((await (await request(resumed,'/exists')).json()).expiresAt,snap.expiresAt);
 }
 for(const expiryDays of [0,31,1.5,'7']) {
  const ctx=state(),room=new NightRoom(ctx,{});await ctx.ready;
  assert.equal((await request(room,'/init',{game:'tic-tac-toe',async:true,settings:{expiryDays}})).status,400);assert.equal((await (await request(room,'/exists')).json()).exists,false);
 }
 const {host}=await setup('tic-tac-toe',{settings:{expiryDays:30}});assert.equal(host.messages.at(-1).snapshot.expiryDays,1);
});
const customTrivia={trivia:Array.from({length:10},(_,i)=>({prompt:`Original family question ${i+1}?`,choices:['Canary answer','Choice B','Choice C','Choice D'],correct:0}))};
test('custom content is host editable before play, validated atomically, and absent from public projections',async()=>{
 const {room,ctx,saved,credentials,host}=await setup('buzzer-trivia',{settings:{content:customTrivia}});
 assert.deepEqual(host.messages.at(-1).you.content,customTrivia);
 const guest=socket(ctx);await send(room,guest,{type:'hello',role:'player',name:'Friend'});
 const tv=socket(ctx);await send(room,tv,{type:'hello',role:'display'});
 for(const ws of [guest,tv]){assert.equal(ws.messages.at(-1).you?.content,undefined);assert.equal(JSON.stringify(ws.messages.at(-1).snapshot).includes('Original family question'),false);}
 const denied=await send(room,guest,{type:'set-content',id:'guest-edit',hostKey:credentials.hostKey,content:{}});assert.equal(denied.type,'error');
 const before=structuredClone(saved.get('room'));
 const invalid=await send(room,host,{type:'set-content',id:'invalid-edit',hostKey:credentials.hostKey,content:{trivia:[{prompt:'bad'}]}});assert.equal(invalid.type,'error');assert.deepEqual(saved.get('room'),before);
 await send(room,host,{type:'start',id:'custom-start',hostKey:credentials.hostKey});
 assert.ok(customTrivia.trivia.some(q=>q.prompt===host.messages.at(-1).snapshot.gameState.prompt));
 for(const ws of [host,guest,tv]){const msg=ws.messages.at(-1);assert.equal(msg.you?.content,undefined);assert.equal(msg.snapshot.gameState.content,undefined);assert.equal(msg.snapshot.gameState.correct,undefined);}
 const playing=await send(room,host,{type:'set-content',id:'playing-edit',hostKey:credentials.hostKey,content:{}});assert.equal(playing.type,'error');
});
test('malformed custom content rejects room creation, safe reset restores built-in packs',async()=>{
 for(const content of [{unknown:[]},{trivia:[{}]},{teamWords:Array(25).fill('duplicate')},{quips:Array.from({length:12},(_,i)=>`bad shit ${i}`)}]) {
  const ctx=state(),room=new NightRoom(ctx,{});await ctx.ready;assert.equal((await request(room,'/init',{game:'buzzer-trivia',settings:{content}})).status,400);assert.equal((await (await request(room,'/exists')).json()).exists,false);
 }
 const {room,credentials,host,saved}=await setup('buzzer-trivia',{settings:{content:customTrivia}});
 await send(room,host,{type:'set-content',id:'clear',hostKey:credentials.hostKey,content:{}});assert.deepEqual(saved.get('room').settings.content,{});
 await send(room,host,{type:'start',id:'built-in-start',hostKey:credentials.hostKey});assert.equal(host.messages.at(-1).snapshot.gameState.prompt.startsWith('Original family question'),false);
});
test('shareable invitation metadata supports TV QR and refreshes without exposing private credentials',async()=>{
 const {room,ctx,credentials,host}=await setup('quips');
 const guest=socket(ctx);await send(room,guest,{type:'hello',role:'player',name:'Guest',inviteToken:credentials.inviteToken});
 const guestYou=guest.messages.at(-1).you;assert.equal(guestYou.inviteToken,credentials.inviteToken);assert.equal(guestYou.host,false);assert.equal(guestYou.hostKey,undefined);
 const tv=socket(ctx);await send(room,tv,{type:'hello',role:'display'});assert.equal(tv.messages.at(-1).you,null);assert.equal(tv.messages.at(-1).snapshot.invitation.token,credentials.inviteToken);assert.equal(tv.messages.at(-1).snapshot.invitation.expiresAt,tv.messages.at(-1).snapshot.expiresAt);for(const privateKey of [credentials.hostKey,credentials.reconnectToken,guestYou.reconnectToken])assert.equal(JSON.stringify(tv.messages.at(-1)).includes(privateKey),false);
 await send(room,host,{type:'revoke',id:'revoke-share-links',hostKey:credentials.hostKey});
 const refreshed=guest.messages.at(-1).you.inviteToken;assert.ok(refreshed);assert.notEqual(refreshed,credentials.inviteToken);assert.equal(refreshed,host.messages.at(-1).you.inviteToken);
 assert.equal(tv.messages.at(-1).snapshot.invitation.token,refreshed);const displayAction=await send(room,tv,{type:'start',id:'tv-start',hostKey:credentials.hostKey});assert.equal(displayAction.type,'error');
 const stale=socket(ctx);const rejected=await send(room,stale,{type:'hello',role:'player',name:'Stale link',inviteToken:credentials.inviteToken});assert.equal(rejected.type,'error');
 const fresh=socket(ctx);await send(room,fresh,{type:'hello',role:'player',name:'Fresh link',inviteToken:refreshed});assert.equal(fresh.messages.at(-1).you.inviteToken,refreshed);
 const denied=await send(room,guest,{type:'revoke',id:'guest-revoke',hostKey:credentials.hostKey});assert.equal(denied.type,'error');
});
test('authenticated discussion persists and deduplicates without invalidating game moves',async()=>{
 const {room,ctx,saved,env,credentials,host}=await setup();
 const guest=socket(ctx);await send(room,guest,{type:'hello',role:'player',name:'Friend'});
 const tv=socket(ctx);await send(room,tv,{type:'hello',role:'display'});
 await send(room,host,{type:'start',id:'start-chat',hostKey:credentials.hostKey});
 const revision=host.messages.at(-1).snapshot.revision;
 await send(room,guest,{type:'chat',id:'hello-chat',text:'Good luck, everyone!'});
 const chat=tv.messages.at(-1).snapshot.chat;assert.equal(chat.length,1);assert.equal(chat[0].name,'Friend');assert.equal(chat[0].text,'Good luck, everyone!');assert.equal(tv.messages.at(-1).snapshot.revision,revision);
 await send(room,guest,{type:'chat',id:'hello-chat',text:'A duplicate should not appear'});assert.equal(saved.get('room').chat.length,1);
 await send(room,host,{type:'action',id:'still-current-move',revision,action:{type:'place',cell:0}});assert.equal(host.messages.at(-1).snapshot.gameState.cells[0][0],0);
 const resumedCtx=state(saved),resumed=new NightRoom(resumedCtx,env);await resumedCtx.ready;const display=socket(resumedCtx);await send(resumed,display,{type:'hello',role:'display'});assert.deepEqual(display.messages.at(-1).snapshot.chat,chat);
});
test('discussion rejects outsider/display posts and invalid text atomically; history stays bounded',async()=>{
 const {room,ctx,saved,credentials,host}=await setup();
 const outsider=socket(ctx);assert.equal((await send(room,outsider,{type:'chat',id:'outsider',text:'No identity'})).type,'error');
 const tv=socket(ctx);await send(room,tv,{type:'hello',role:'display'});assert.equal((await send(room,tv,{type:'chat',id:'tv-chat',text:'Readonly',hostKey:credentials.hostKey})).type,'error');
 const before=structuredClone(saved.get('room'));
 for(const [index,text] of ['', '   ', 'x'.repeat(161),'bad shit',{},null].entries())assert.equal((await send(room,host,{type:'chat',id:'invalid-chat-'+index,text})).type,'error');
 assert.deepEqual(saved.get('room'),before);
 const oldNow=Date.now;let now=oldNow();try {
  Date.now=()=>now;
  for(let i=0;i<35;i++){if(i===25)now+=61000;await send(room,host,{type:'chat',id:'chat-'+i,text:'Message '+i});}
 }finally{Date.now=oldNow;}
 assert.equal(saved.get('room').chat.length,30);assert.equal(saved.get('room').chat[0].text,'Message 5');assert.equal(saved.get('room').chat[29].text,'Message 34');
});

test('legacy reachable Ultimate draws recover once without changing board scores or expiry',async()=>{
 let game=createBoardGame('ultimate-tic-tac-toe'),seed=9;
 while(game.roundResult===null){seed=(Math.imul(seed,1664525)+1013904223)>>>0;const legal=legalBoardMoves(game);game=moveBoardGame(game,game.turn,{type:'place',...legal[Math.floor(seed/4294967296*legal.length)]});}
 assert.equal(game.roundResult,'draw');game.ended=false;const original=structuredClone(game);
 const fixed=recoverBoardGame(game);assert.equal(fixed.ended,true);assert.deepEqual(game,original);assert.equal(recoverBoardGame(fixed),fixed);
 const malformed=structuredClone(game);malformed.local[0]=null;assert.equal(recoverBoardGame(malformed),malformed);
 const {saved,env}=await setup('ultimate-tic-tac-toe',{async:true,settings:{expiryDays:14}});
 const stored=saved.get('room');stored.gameState=game;stored.status='playing';const revision=stored.revision,lastActivity=stored.lastActivity;
 const ctx=state(saved);new NightRoom(ctx,env);await ctx.ready;
 const after=saved.get('room');assert.equal(after.status,'ended');assert.equal(after.gameState.ended,true);assert.equal(after.revision,revision+1);
 assert.equal(after.lastActivity,lastActivity);assert.equal(ctx.alarmAt,lastActivity+14*86400000);assert.deepEqual(after.gameState.cells,game.cells);assert.deepEqual(after.gameState.scores,game.scores);
 const ctx2=state(saved);new NightRoom(ctx2,env);await ctx2.ready;assert.equal(saved.get('room').revision,revision+1);
});
test('Imposter: host-only settings, 25 seats, and simultaneous votes are all counted',async()=>{
 const {room,ctx,credentials,host}=await setup('cover-blown',{settings:{imposter:{discussion:0}}});
 const guests=[];for(let i=1;i<25;i++){const g=socket(ctx);await send(room,g,{type:'hello',role:'player',name:'P'+i});guests.push(g);}
 const extra=socket(ctx);assert.match((await send(room,extra,{type:'hello',role:'player',name:'Extra'})).message,/full/);
 assert.equal((await send(room,guests[0],{type:'set-imposter',id:'x',hostKey:credentials.hostKey,imposter:{imposters:2}})).type,'error');
 assert.equal((await send(room,host,{type:'set-imposter',id:'bad',hostKey:credentials.hostKey,imposter:{imposters:99}})).type,'error');
 await send(room,host,{type:'set-imposter',id:'ok',hostKey:credentials.hostKey,imposter:{imposters:4,discussion:0}});
 assert.equal(guests[0].messages.at(-1).snapshot.settings.imposter.imposters,4);
 await send(room,host,{type:'start',id:'start',hostKey:credentials.hostKey});
 const all=[host,...guests];let snap=host.messages.at(-1).snapshot;assert.equal(snap.gameState.imposter.count,4);
 // Every phone answers from the same revision, as in a real room.
 for(const [i,ws]of all.entries())await send(room,ws,{type:'action',id:'c'+i,revision:snap.revision,action:{type:'text',value:'zzz',stage:snap.gameState.imposter.stage}});
 snap=host.messages.at(-1).snapshot;assert.equal(snap.gameState.phase,'vote');
 for(const [i,ws]of all.entries()){const me=ws.messages.at(-1).you.playerId;const target=snap.gameState.candidates.find(p=>p!==me);await send(room,ws,{type:'action',id:'v'+i,revision:snap.revision,action:{type:'vote',targets:[target],stage:snap.gameState.imposter.stage}});}
 const after=host.messages.at(-1).snapshot.gameState;assert.notEqual(after.imposter.stage,snap.gameState.imposter.stage,'all 25 votes counted');
 const late=await send(room,host,{type:'action',id:'late',revision:snap.revision,action:{type:'vote',targets:[],stage:snap.gameState.imposter.stage}});assert.match(late.message,/changed/);
 const playing=await send(room,host,{type:'set-imposter',id:'mid',hostKey:credentials.hostKey,imposter:{}});assert.equal(playing.type,'error');
});
test('a host-only creator holds no seat, sees no secrets and cannot take a turn',async()=>{
 const saved=new Map(),ctx=state(saved),room=new NightRoom(ctx,{});await ctx.ready;
 assert.equal((await request(room,'/init',{roomCode:'ABCDEF',game:'tic-tac-toe',hosting:true,async:true})).status,400);
 const made=await (await request(room,'/init',{roomCode:'ABCDEF',game:'cover-blown',hosting:true,settings:{imposter:{discussion:0}}})).json();assert.equal(made.playerId,undefined);assert.equal(made.reconnectToken,undefined);
 const thief=socket(ctx);assert.match((await send(room,thief,{type:'hello',role:'host',hostKey:'wrong'})).message,/credentials/);
 const host=socket(ctx);await send(room,host,{type:'hello',role:'host',hostKey:made.hostKey});assert.equal(host.messages.at(-1).snapshot.players.length,0);
 assert.match((await send(room,host,{type:'start',id:'early',hostKey:made.hostKey})).message,/More players/);
 const phones=[];for(let i=0;i<3;i++){const p=socket(ctx);await send(room,p,{type:'hello',role:'player',name:'P'+i});assert.equal(p.messages.at(-1).you.host,false);phones.push(p);}
 await send(room,host,{type:'start',id:'start',hostKey:made.hostKey});const msg=host.messages.at(-1);assert.equal(msg.snapshot.status,'playing');assert.equal(msg.snapshot.gameState.you,null);assert.equal(msg.you.content,undefined);
 const word=phones.map(p=>p.messages.at(-1).you&&p.messages.at(-1).snapshot.gameState.you.secret).find(Boolean);assert(!JSON.stringify(msg).includes(word));
 const act=(ws,id,action,hostKey)=>send(room,ws,{type:'action',id,revision:msg.snapshot.revision,hostKey,action});
 assert.match((await act(host,'cheat',{type:'text',value:'zzz'},made.hostKey)).message,/own phones/);
 assert.equal((await act(phones[0],'next',{type:'next'},made.hostKey)).type,'error');
 assert.equal((await send(room,host,{type:'chat',id:'chat',text:'hi'})).type,'error');
 const seated=await setup();const fake=socket(seated.ctx);assert.equal((await send(seated.room,fake,{type:'hello',role:'host',hostKey:seated.credentials.hostKey})).type,'error');
});
