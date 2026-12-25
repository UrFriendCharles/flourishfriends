import test from 'node:test';
import assert from 'node:assert/strict';
import {createParty,actParty,expireParty,projectParty} from './party.ts';
import {IMPOSTER_WORDS} from './imposterWords.ts';
import {DEFAULT_IMPOSTER_OPTIONS,maxImposters,maxRandomImposters,validateImposterOptions} from './imposterOptions.ts';
const seats=n=>Array.from({length:n},(_,i)=>'p'+i);
const seeded=seed=>()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296;};
const game=(n,options={},seed=1,content)=>createParty('cover-blown',seats(n),0,seeded(seed),{content,imposter:{...DEFAULT_IMPOSTER_OPTIONS,discussion:0,...options}});
const clues=s=>{for(const id of s.players)s=actParty(s,id,{type:'text',value:'zzz clue'},1);return s;};
const vote=(s,id,...targets)=>actParty(s,id,{type:'vote',targets},2);
test('word bank: unique words per category, valid pairs, family lengths',()=>{
 let total=0;for(const {pairs}of Object.values(IMPOSTER_WORDS)){assert(pairs.length>=20);const words=pairs.flat();total+=words.length;assert.equal(new Set(words.map(w=>w.toLowerCase())).size,words.length);for(const pair of pairs){assert.equal(pair.length,2);assert(pair.every(w=>/^[A-Za-z][A-Za-z -]{1,30}$/.test(w)),pair.join());}}
 assert(total>=500);
});
test('settings are validated and imposters stay outnumbered',()=>{
 for(const bad of [null,[],{imposters:6},{imposters:0},{word:'x'},{hint:true},{category:'constructor'},{extra:1},{rounds:2}])assert.throws(()=>validateImposterOptions(bad));
 assert.deepEqual(validateImposterOptions({}),DEFAULT_IMPOSTER_OPTIONS);
 assert.deepEqual([3,4,5,7,11,25].map(maxImposters),[1,1,2,3,5,5]);
 assert.throws(()=>game(2));assert.throws(()=>game(26));
 for(let n=3;n<=25;n++)for(const imposters of [1,2,3,4,5,'random'])for(let seed=1;seed<9;seed++){const s=game(n,{imposters},seed),count=s.imposter.ids.length;assert.equal(new Set(s.imposter.ids).size,count);assert(count>=1&&count*2<n);if(imposters==='random')assert(count<=maxRandomImposters(n));else assert.equal(count,Math.min(imposters,maxImposters(n)));}
});
test('no-word imposters see only their role and the chosen hint',()=>{
 for(const [hint,pattern]of [['none',null],['category',/^Category: Animals$/],['letter',/^Category: Animals · starts with [A-Z]$/]]){
  const s=game(6,{imposters:2,hint,category:'animals'});
  for(const id of s.players){const you=projectParty(s,id).you,imposter=s.imposter.ids.includes(id);assert.equal(you.role,imposter?'imposter':'informed');assert.equal(you.secret,imposter?null:s.secret);if(imposter&&pattern)assert.match(you.hint,pattern);else assert.equal(you.hint,null);if(imposter)assert(!JSON.stringify(projectParty(s,id)).includes(s.secret));}
  const tv=JSON.stringify(projectParty(s,null));assert(!tv.includes(s.secret));assert(!tv.includes(s.imposter.decoy));
 }
 const own=game(4,{hint:'category'},3,{secretWords:['garden','bicycle','rainbow','sandwich','castle']});
 assert.match(projectParty(own,own.imposter.ids[0]).you.hint,/^It starts with [A-Z]$/);
});
test('different-word imposters cannot tell from anything sent before they are caught',()=>{
 let s=game(5,{word:'similar',hint:'letter'});const bad=s.imposter.ids[0],good=s.players.filter(p=>p!==bad);
 const shape=(state,id)=>{const {id:_,secret,team,...rest}=projectParty(state,id).you;return rest;};
 assert.equal(projectParty(s,bad).you.secret,s.imposter.decoy);assert.notEqual(s.imposter.decoy,s.secret);
 assert.deepEqual(shape(s,bad),shape(s,good[0]));
 s=clues(s);for(const id of s.players)for(const viewer of [bad,good[0],null]){const v=projectParty(s,viewer);assert.equal(v.reveal,null);assert.deepEqual(v.imposter.caught,[]);if(viewer)assert.equal(v.you.role,null);}
 s=vote(s,bad,good[0]);for(const id of good)s=vote(s,id,bad);
 assert.equal(s.phase,'guess');assert.equal(projectParty(s,bad).you.role,'imposter');assert.equal(projectParty(s,good[0]).you.role,null);assert.deepEqual(s.scores,Object.fromEntries(s.players.map(p=>[p,0])));
 s=actParty(s,bad,{type:'guess',value:'The '+s.secret.toUpperCase()+'!'},3);
 assert.equal(s.phase,'reveal');assert.equal(s.scores[bad],2);for(const id of good)assert.equal(s.scores[id],2);assert.equal(projectParty(s,null).reveal.decoy,s.imposter.decoy);
});
test('a clue check never confirms the secret to an imposter',()=>{
 const s=game(4),bad=s.imposter.ids[0],good=s.players.find(p=>p!==bad);
 assert.throws(()=>actParty(s,good,{type:'text',value:`big ${s.secret}s`},1),/your word/);
 assert.equal(actParty(s,bad,{type:'text',value:s.secret},1).answers[bad],s.secret);
});
test('several imposters: accused by rank, escapees score only at the reveal',()=>{
 let s=clues(game(9,{imposters:3}));const [a,b,c]=s.imposter.ids,good=s.players.filter(p=>!s.imposter.ids.includes(p));
 assert.equal(projectParty(s,good[0]).imposter.picks,3);
 assert.throws(()=>vote(s,good[0],a,a));assert.throws(()=>vote(s,good[0],good[0]));assert.throws(()=>vote(s,good[0],a,b,c,good[1]));assert.throws(()=>vote(s,good[0]));
 for(const id of good)s=vote(s,id,a,b,id===good[0]?good[1]:good[0]);for(const id of [a,b,c])s=vote(s,id,good[0]);
 assert.equal(s.phase,'guess');assert.deepEqual(new Set(projectParty(s,null).imposter.caught),new Set([a,b]));assert(!JSON.stringify(projectParty(s,null).results).includes(c));assert.equal(s.scores[c],0);
 assert.throws(()=>actParty(s,c,{type:'guess',value:'x'},3));
 s=actParty(s,a,{type:'guess',value:'zzz'},3);assert.equal(s.phase,'guess');s=actParty(s,b,{type:'guess',value:s.secret},3);
 assert.equal(s.phase,'reveal');assert.equal(s.scores[a],0);assert.equal(s.scores[b],2);assert.equal(s.scores[c],3);for(const id of good)assert.equal(s.scores[id],4);
});
test('ties get one runoff, then the tied players escape',()=>{
 let s=clues(game(4));const bad=s.imposter.ids[0],good=s.players.filter(p=>p!==bad);
 const tie=()=>{s=vote(s,bad,good[0]);s=vote(s,good[0],bad);s=vote(s,good[1],bad);s=vote(s,good[2],good[0]);};
 tie();assert.equal(s.phase,'vote');assert.equal(s.runoff,true);assert.deepEqual(new Set(s.candidates),new Set([bad,good[0]]));assert.throws(()=>vote(s,bad,good[1]));
 tie();assert.equal(s.phase,'reveal');assert.equal(s.scores[bad],3);assert.equal(s.caught,false);
});
test('surprise mode hides the real number of imposters until the reveal',()=>{
 const counts=new Set();for(let seed=1;seed<60;seed++){const s=game(12,{imposters:'random'},seed);counts.add(s.imposter.ids.length);const v=projectParty(s,null).imposter;assert.equal(v.count,null);assert.equal(v.picks,3);}assert.deepEqual([...counts].sort(),[1,2,3]);
});
test('out loud: speaking order, host skip, timer and discussion',()=>{
 let s=game(4,{clues:'aloud',discussion:2});const order=s.imposter.order;assert.deepEqual([...order].sort(),s.players);
 assert.throws(()=>actParty(s,order[1],{type:'done'},1));assert.throws(()=>actParty(s,order[0],{type:'text',value:'typed'},1));
 s=actParty(s,order[0],{type:'done'},1);assert.equal(projectParty(s,null).imposter.speaker,order[1]);
 s=actParty(s,'p0',{type:'next'},2);s=expireParty(s,s.deadline);s=actParty(s,order[3],{type:'done'},70000);
 assert.equal(s.phase,'discuss');assert.equal(s.deadline,70000+120000);
 assert.equal(actParty(s,'p0',{type:'next'},70001).phase,'vote');assert.equal(expireParty(s,s.deadline).phase,'vote');
});
test('rooms saved mid-game by the previous release keep playing',()=>{
 let s=clues(game(4));const bad=s.imposter.ids[0],good=s.players.filter(p=>p!==bad);
 delete s.imposter;s.votes={[good[0]]:bad};
 assert.equal(projectParty(s,bad).you.secret,null);assert.equal(projectParty(s,bad).you.role,'imposter');assert.equal(projectParty(s,good[0]).you.canVote,false);
 for(const id of [good[1],good[2]])s=actParty(s,id,{type:'vote',value:bad},2);s=actParty(s,bad,{type:'vote',value:good[0]},2);
 assert.equal(s.phase,'guess');s=expireParty(s,s.deadline);assert.deepEqual(good.map(id=>s.scores[id]),[2,2,2]);
 s=actParty(s,'p0',{type:'next'},200000);assert.equal(s.round,2);assert.equal(s.imposter.ids.length,1);
});
test('every setting finishes at 3 and 25 players without repeating a word, even if nobody answers',()=>{
 for(const n of [3,25])for(const word of ['none','similar'])for(const mode of ['typed','aloud'])for(const imposters of [1,'random'])for(const category of ['mix','travel']){
  let s=game(n,{word,clues:mode,imposters,category,discussion:1},n),steps=0;const words=[];
  while(s.phase!=='ended'){assert(steps++<400);if(s.phase==='write'&&words.length<s.round)words.push(s.secret);s=s.phase==='reveal'?actParty(s,'p0',{type:'next'},0):expireParty(s,s.deadline);}
  assert.equal(s.round,5);assert.equal(new Set(words).size,5);
 }
});
