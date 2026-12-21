import test from 'node:test';
import assert from 'node:assert/strict';
import {createParty,actParty as actPartyRaw,projectParty,expireParty} from './party.ts';
const actParty=(s,id,a,now=0)=>actPartyRaw(s,id,a,now);
const p=['a','b','c','d'];
test('trivia answers private, speed points, invalid and late answers, timeout',()=>{
 let s=createParty('buzzer-trivia',p,1000);assert.equal(projectParty(s,null).reveal,null);assert.equal(JSON.stringify(projectParty(s,null)).includes('correct'),false);
 assert.throws(()=>actParty(s,'a',{type:'answer',value:8},1001));s=actParty(s,'a',{type:'answer',value:s.correct},1000);assert.equal(s.scores.a,150);assert.throws(()=>actParty(s,'a',{type:'answer',value:1},1001));assert.throws(()=>actParty(s,'b',{type:'answer',value:s.correct},31000));s=expireParty(s,31000);assert.equal(s.phase,'reveal');assert.equal(projectParty(s,null).reveal.correct,s.correct);
});
test('buzzer serializes claims, wrong loses 25 and reopens',()=>{
 let s=createParty('buzzer-trivia',p,0,()=>.5,{buzzer:true});s=actParty(s,'a',{type:'buzz'},0);assert.throws(()=>actParty(s,'b',{type:'buzz'},1));s=actParty(s,'a',{type:'answer',value:(s.correct+1)%4},1);assert.equal(s.scores.a,-25);s=actParty(s,'b',{type:'buzz'},2);s=actParty(s,'b',{type:'answer',value:s.correct},3);assert.equal(s.scores.b,100);assert.equal(s.phase,'reveal');
});
test('Quips odd player counts, anonymous options, author voting blocked',()=>{
 let s=createParty('quips',p.slice(0,3),0);for(let i=0;i<3;i++)for(const id of s.quips[i].authors)s=actParty(s,id,{type:'text',value:'Funny '+id,count:i});
 assert.equal(s.phase,'vote');const v=projectParty(s,null);assert.deepEqual(v.responses.map(v=>v.author),['0','1']);assert.throws(()=>actParty(s,'a',{type:'vote',value:'0'}));s=actParty(s,'c',{type:'vote',value:'0'});assert.equal(s.scores.a,100);assert.equal(s.promptIndex,1);
});
test('mind scoring boundaries and private giver target',()=>{
 let s=createParty('read-my-mind',p,0,()=>.5);assert.equal(s.target,50);assert.equal(projectParty(s,'b').you.target,null);assert.equal(projectParty(s,'a').you.target,50);
 s=actParty(s,'a',{type:'clue',value:'A normal conversation'});s=actParty(s,'b',{type:'guess',value:55});s=actParty(s,'c',{type:'guess',value:60});s=actParty(s,'d',{type:'guess',value:80});assert.equal(s.phase,'reveal');assert.deepEqual(s.results,{b:4,c:3,d:1,a:2});assert.equal(projectParty(s,null).reveal.target,50);
});
test('colour grid Chebyshev distances, two clue phases',()=>{
 let s=createParty('colour-clues',p,0,()=>0);for(let round=0;round<2;round++){s=actParty(s,'a',{type:'clue',value:'Forest'});s=actParty(s,'b',{type:'guess',value:0});s=actParty(s,'c',{type:'guess',value:17});s=actParty(s,'d',{type:'guess',value:34});}assert.equal(s.phase,'reveal');assert.deepEqual(s.results,{b:3,a:2,c:2,d:1});
});
test('Think Alike normalization and tied largest groups',()=>{
 let s=createParty('think-alike',p,0);for(const [i,answer]of ['Apple!','apple','PEAR','pear'].entries())s=actParty(s,p[i],{type:'text',value:answer});assert.deepEqual(Object.values(s.scores),[1,1,1,1]);assert.equal(s.phase,'reveal');
});
test('Spymaster distribution, team captain key isolation, trap loss',()=>{
 let s=createParty('spymaster',p,0,()=>.5);assert.equal(s.key.filter(v=>v==='0').length,9);assert.equal(s.key.filter(v=>v==='1').length,8);assert.equal(projectParty(s,'c').you.key,null);assert.equal(projectParty(s,null).colours.filter(Boolean).length,0);assert.equal(projectParty(s,'a').you.key.length,25);
 s=actParty(s,'a',{type:'clue',value:'Cosmic',count:1});assert.throws(()=>actParty(s,'a',{type:'guess',value:0}));s=actParty(s,'c',{type:'guess',value:s.key.indexOf('trap')});assert.equal(s.phase,'reveal');assert.equal(s.scores.b,1);
});
test('Cover Blown role isolation, caught guess and voter scores',()=>{
 let s=createParty('cover-blown',p,0,()=>0);assert.equal(s.undercover,'a');assert.equal(projectParty(s,'a').you.secret,null);assert.equal(projectParty(s,null).you,null);assert.equal(projectParty(s,'b').you.secret,'apple');for(const id of p)s=actParty(s,id,{type:'text',value:'A safe clue'});for(const id of p)s=actParty(s,id,{type:'vote',value:id==='a'?'b':'a'});assert.equal(s.phase,'guess');s=actParty(s,'a',{type:'guess',value:'Apple!'});assert.equal(s.phase,'reveal');assert.deepEqual(s.scores,{a:2,b:2,c:2,d:2});
});
test('reducers are immutable and player counts enforced',()=>{
 assert.throws(()=>createParty('quips',['a','b']));const s=createParty('think-alike',p,0);const n=actParty(s,'a',{type:'text',value:'Apple'});assert.equal(s.answers.a,undefined);assert.equal(n.answers.a,'Apple');assert.throws(()=>actParty(s,'stranger',{type:'text',value:'Apple'}));
});
test('host merges only revealed meaningful Think answers and recomputes scoring',()=>{
 let s=createParty('think-alike',p,0);assert.throws(()=>actParty(s,'a',{type:'text',value:'!!!'}));for(const [i,v]of ['fox','dog','puppy','cat'].entries())s=actParty(s,p[i],{type:'text',value:v});assert.throws(()=>actParty(s,'b',{type:'merge',value:'b',target:'c'}));s=actParty(s,'a',{type:'merge',value:'b',target:'c'});assert.deepEqual(s.scores,{a:0,b:1,c:1,d:0});
});
test('timeouts move disconnected party phases forward without awarding empty groups',()=>{
 for(const game of ['quips','read-my-mind','think-alike','colour-clues','cover-blown','spymaster']){
  const s=createParty(game,p,0);const next=expireParty(s,90000);assert.notEqual(next.phase==='write'||next.phase==='clue'&&next.team===s.team,true,game);
 }
});
test('original word bank meets count, uniqueness and character requirements',async()=>{
 const {PARTY_WORDS,PARTY_CONTENT_COUNTS}=await import('./party.ts');assert.equal(PARTY_WORDS.length,400);assert.equal(new Set(PARTY_WORDS).size,400);assert.equal(PARTY_CONTENT_COUNTS.secretWords,200);assert(PARTY_WORDS.every(w=>/^[a-z]+$/.test(w)));
});
test('family content counts and text guard',async()=>{
 const {PARTY_CONTENT_COUNTS:c}=await import('./party.ts');assert.equal(c.quips,200);assert.equal(c.thinkAlike,150);assert.equal(c.scales,100);const s=createParty('think-alike',p,0);assert.throws(()=>actParty(s,'a',{type:'text',value:'shit'}));
});
test('all seven games complete across timeout recovery and next-round transitions',()=>{
 for(const game of ['buzzer-trivia','quips','read-my-mind','think-alike','colour-clues','cover-blown','spymaster']){
  let now=0,s=createParty(game,p,now,()=>0);
  for(let step=0;step<300&&s.phase!=='ended';step++){
   if(s.phase==='reveal'){s=actParty(s,'a',{type:'next'},now);continue;}
   if(game==='spymaster'){s=actParty(s,s.players[s.team],{type:'clue',value:'Cosmic',count:1},now);const operative=s.players[s.team+2];s=actParty(s,operative,{type:'guess',value:s.key.indexOf('trap')},now);continue;}
   now=s.deadline;s=expireParty(s,now);
  }
  assert.equal(s.phase,'ended',game);
 }
});
test('trivia selection excludes repeats and the bank meets 500 questions',async()=>{
 const {PARTY_CONTENT_COUNTS:c}=await import('./party.ts');assert.equal(c.trivia,500);
 let now=0,s=createParty('buzzer-trivia',['a'],now,()=>0);const seen=new Set();
 for(let i=0;i<10;i++){assert(!seen.has(s.prompt));seen.add(s.prompt);s=actParty(s,'a',{type:'answer',value:s.correct},now);s=actParty(s,'a',{type:'next'},now);}
 assert.equal(s.phase,'ended');assert.equal(s.scores.a,1500);
});
