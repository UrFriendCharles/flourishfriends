import assert from 'node:assert/strict';
import {test} from 'node:test';
import {createCards,actCards,projectCards,pokerRank,compareRanks,blackjackTotal,shuffledDeck} from './cards.ts';
const seeded=()=>{let x=123;return ()=>((x=(x*1664525+1013904223)>>>0)/4294967296)};
const chips=s=>s.players.reduce((n,p)=>n+p.chips+p.contribution,0);
const card=(r,s=0)=>s*13+r-1;
test('deck manifests and reproducible shuffle',()=>{assert.equal(new Set(shuffledDeck(seeded())).size,52);assert.deepEqual(shuffledDeck(seeded()),shuffledDeck(seeded()));const bust=shuffledDeck(seeded(),true);assert.equal(bust.length,48);for(let n=1;n<=12;n++)assert.equal(bust.filter(x=>x===n).length,4)});
test('poker ranking categories, wheel, seven-card best hand and suits do not break ties',()=>{
 const royal=[10,11,12,13,1].map(r=>card(r));const four=[card(8),card(8,1),card(8,2),card(8,3),card(1)];assert.equal(pokerRank(royal)[0],8);assert.equal(pokerRank(four)[0],7);assert.ok(compareRanks(pokerRank(royal),pokerRank(four))>0);
 assert.deepEqual(pokerRank([card(1),card(2,1),card(3,2),card(4),card(5,3)]),[4,5]);assert.deepEqual(pokerRank([...royal,card(2,1),card(3,2)]),[8,14]);assert.equal(compareRanks(pokerRank(royal),pokerRank(royal.map(c=>c+13))),0);
});
test('poker ten check/call hands conserve chips, private hands never leak',()=>{
 let s=createCards('poker',['a','b','c','d'],seeded());for(let step=0;s.phase!=='ended'&&step<1000;step++){
 assert.equal(chips(s),4000);const publicView=JSON.stringify(projectCards(s));assert.ok(!publicView.includes('deck'));assert.equal(projectCards(s,'a').hand.length,2);if(s.phase==='reveal'){s=actCards(s,'a',{type:'next'},0,seeded());continue}
 const p=s.players[s.turn];s=actCards(s,p.id,{type:p.street<s.currentBet?'call':'check'});
 }assert.equal(s.phase,'ended');assert.equal(chips(s),4000);
});
test('invalid poker actions are atomic; short all-in does not reopen betting',()=>{
 let s=createCards('poker',['a','b','c'],seeded());const original=structuredClone(s);assert.throws(()=>actCards(s,'b',{type:'check'}));assert.deepEqual(s,original);
 // a acts first at 20; b short all-in raises to 25; c calls. a may call but not re-raise.
 s=actCards(s,'a',{type:'call'});s.players[1].chips=15;s=actCards(s,'b',{type:'raise',amount:25});s=actCards(s,'c',{type:'call'});assert.equal(s.players[s.turn].id,'a');assert.throws(()=>actCards(s,'a',{type:'raise',amount:50}));s=actCards(s,'a',{type:'call'});assert.equal(s.streetIndex,1);
});
test('poker all-in side pots and odd split chips conserve chips',()=>{
 let s=createCards('poker',['a','b','c','d'],seeded());s.players[0].chips=100;s.players[1].chips=190;s.players[2].chips=280;s.players[3].chips=400;const initial=chips(s);
 s=actCards(s,'d',{type:'raise',amount:400});s=actCards(s,'a',{type:'call'});s=actCards(s,'b',{type:'call'});s=actCards(s,'c',{type:'call'});assert.ok(['reveal','ended'].includes(s.phase));assert.equal(chips(s),initial);assert.equal(s.lastPots.length,4);
});
test('blackjack aces, natural 3:2, dealer soft 17 and private projections',()=>{
 assert.deepEqual(blackjackTotal([card(1),card(1),card(9)]),{total:21,soft:true});assert.deepEqual(blackjackTotal([card(1),card(6)]),{total:17,soft:true});
 let s=createCards('blackjack',['a','b'],seeded());s.deck=[card(8,2),card(7,1),card(10,2),card(9),card(10),card(8)];
 s=actCards(s,'a',{type:'bet',amount:100});s=actCards(s,'b',{type:'bet',amount:100});const tv=projectCards(s);assert.deepEqual(tv.hands,{});assert.equal(tv.dealerHand[1],null);assert.equal(Object.keys(projectCards(s,'a').hands).length,1);
 while(s.phase==='playing')s=actCards(s,s.players[s.turn].id,{type:'stand'});assert.ok(s.players.every(p=>Number.isInteger(p.chips)));
 // Reverse dealing order: a first ace then king, dealer 9 + 8.
 let n=createCards('blackjack',['a'],seeded());n.deck=[card(8),card(13),card(9),card(1)];n=actCards(n,'a',{type:'bet',amount:100});assert.equal(n.phase,'reveal');assert.equal(n.players[0].chips,1150);
});
test('blackjack one split, double and bust payout',()=>{
 let s=createCards('blackjack',['a'],seeded());s.deck=[card(10,2),card(10,1),card(3),card(2),card(7),card(8,1),card(9),card(8)];s=actCards(s,'a',{type:'bet',amount:100});s=actCards(s,'a',{type:'split'});assert.equal(s.hands.a.length,2);assert.throws(()=>actCards(s,'a',{type:'split'}));s=actCards(s,'a',{type:'double'});assert.equal(s.hands.a[0].bet,200);while(s.phase==='playing')s=actCards(s,'a',{type:'stand'});assert.equal(s.hands.a.every(h=>h.done),true);
});
test('cheat final card window, lying challenge, deadline and face-down privacy',()=>{
 let s=createCards('cheat',['a','b','c'],seeded());s.players[0].hand=[card(2)];s=actCards(s,'a',{type:'claim',cards:[card(2)]},100);assert.equal(s.phase,'challenge');assert.equal(s.pending.deadline,5100);const view=projectCards(s,'b');assert.equal(view.pending.cards,undefined);assert.equal(view.pile,undefined);assert.throws(()=>actCards(s,'a',{type:'challenge'},200));s=actCards(s,'b',{type:'challenge'},200);assert.equal(s.phase,'playing');assert.equal(s.players[0].hand.length,1);assert.equal(s.players[1].hand.length,17);
 s.turn=0;s.rank=2;s=actCards(s,'a',{type:'claim',cards:[card(2)]},1000);s=actCards(s,'__timer',{type:'timeout'},6000);assert.equal(s.phase,'ended');assert.deepEqual(s.winners,['a']);
});
test('bust duplicate loses unbanked points, seven unique bonus and round threshold',()=>{
 let s=createCards('bust-or-stay',['a','b','c'],seeded());s.deck=[1,1];s=actCards(s,'a',{type:'draw'});s.turn=0;s=actCards(s,'a',{type:'draw'});assert.equal(s.players[0].busted,true);assert.equal(s.players[0].score,0);
 s=createCards('bust-or-stay',['a','b','c'],seeded());s.players[0].hand=[1,2,3,4,5,6];s.deck=[7];s=actCards(s,'a',{type:'draw'});assert.equal(s.players[0].score,43);assert.equal(s.players[0].banked,true);s.players[0].score=201;s=actCards(s,'b',{type:'bank'});s=actCards(s,'c',{type:'bank'});assert.equal(s.phase,'ended');assert.deepEqual(s.winners,['a']);
});

test('seeded poker varied betting stress preserves all chips',()=>{
 for(let count=2;count<=8;count++)for(let seed=1;seed<=15;seed++){let x=seed;const random=()=>((x=(x*1664525+1013904223)>>>0)/4294967296);let s=createCards('poker',Array.from({length:count},(_,i)=>String(i)),random);let steps=0;while(s.phase!=='ended'&&steps++<1000){assert.equal(chips(s),count*1000);if(s.phase==='reveal'){s=actCards(s,s.players[0].id,{type:'next'},0,random);continue}const p=s.players[s.turn],r=random();let action={type:p.street<s.currentBet?'call':'check'};if(r<.12)action={type:'fold'};else if(r<.3&&p.street+p.chips>s.currentBet&&s.players.filter(q=>!q.folded&&q.chips>0).length>1&&(s.acted[p.id]===undefined||s.currentBet-s.acted[p.id]>=s.minRaise))action={type:'raise',amount:p.street+p.chips};s=actCards(s,p.id,action)}assert.equal(s.phase,'ended');assert.equal(chips(s),count*1000)}
});
test('poker tied pot assigns odd chip clockwise after dealer',()=>{
 let s=createCards('poker',['a','b','c'],seeded());s.phase='playing';s.board=[10,11,12,13,1].map(r=>card(r));s.streetIndex=3;s.currentBet=0;s.acted={a:0,b:0};s.turn=0;
 s.players.forEach((p,i)=>{p.hand=[card(2+i,1),card(5+i,2)];p.chips=999;p.street=0;p.contribution=1;p.folded=i===2});s=actCards(s,'a',{type:'check'});assert.equal(s.players[0].chips,1000);assert.equal(s.players[1].chips,1001);assert.equal(s.players[2].chips,999);assert.equal(chips(s),3000);
});
test('blackjack stands soft17 and split aces cannot hit or receive natural bonus',()=>{
 let s=createCards('blackjack',['a'],seeded());s.deck=[card(6),card(8),card(1),card(10)];s=actCards(s,'a',{type:'bet',amount:100});s=actCards(s,'a',{type:'stand'});assert.equal(s.dealerHand.length,2);assert.equal(s.players[0].chips,1100);
 s=createCards('blackjack',['a'],seeded());s.deck=[card(10,2),card(10,1),card(8),card(1,1),card(9),card(1)];s=actCards(s,'a',{type:'bet',amount:100});s=actCards(s,'a',{type:'split'});assert.equal(s.phase,'reveal');assert.equal(s.players[0].chips,1200);assert.ok(s.hands.a.every(h=>h.done));assert.throws(()=>actCards(s,'a',{type:'hit'}));
});
test('eight-player blackjack games with hit and available splits always terminate',()=>{
 for(let seed=1;seed<=15;seed++){let x=seed;const r=()=>((x=(x*1664525+1013904223)>>>0)/4294967296);let s=createCards('blackjack',Array.from({length:8},(_,i)=>String(i)),r);let steps=0;while(s.phase!=='ended'&&steps++<2000){if(s.phase==='betting'){for(const p of s.players)if(s.bets[p.id]===undefined&&p.chips>=2)s=actCards(s,p.id,{type:'bet',amount:Math.min(100,Math.floor(p.chips/2)*2)})}else if(s.phase==='reveal')s=actCards(s,'0',{type:'next'},0,r);else {const p=s.players[s.turn],h=s.hands[p.id][s.handIndex];let a={type:blackjackTotal(h.cards).total<17?'hit':'stand'};if(s.hands[p.id].length===1&&h.cards.length===2&&h.cards[0]%13===h.cards[1]%13&&p.chips>=h.bet)a={type:'split'};s=actCards(s,p.id,a)}}assert.equal(s.phase,'ended');assert.ok(s.players.every(p=>p.chips>=0&&Number.isInteger(p.chips)))}
});
test('bust exhausted deck auto-banks all survivors and tied threshold is shared win',()=>{
 let s=createCards('bust-or-stay',['a','b','c'],seeded());s.players[0].score=199;s.players[1].score=198;s.players[0].hand=[1];s.players[1].hand=[2];s.deck=[];s=actCards(s,'a',{type:'draw'});assert.equal(s.phase,'ended');assert.deepEqual(s.winners,['a','b']);assert.equal(s.players[0].score,200);assert.equal(s.players[1].score,200);
});
