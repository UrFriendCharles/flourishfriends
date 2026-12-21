/** Original, dependency-free card rules. Card IDs 0..51: suit=floor(id/13), rank=id%13+1.
 * No wagering of real money. All chip balances are virtual and non-purchasable.
 * Deck manifests/timeouts/tie policies are documented in cards.md. */
export type CardGame = 'poker' | 'blackjack' | 'cheat' | 'bust-or-stay';
export type CardAction = { type: 'fold' | 'check' | 'call' | 'hit' | 'stand' | 'double' | 'split' | 'draw' | 'bank' | 'challenge' | 'next' | 'timeout' } | {type:'raise'|'bet'; amount:number} | {type:'claim'; cards:number[]};
export interface CardPlayer { id:string; chips:number; hand:number[]; folded:boolean; street:number; contribution:number; score:number; banked:boolean; busted:boolean }
interface Common { game:CardGame; players:CardPlayer[]; deck:number[]; turn:number; round:number; phase:'playing'|'betting'|'challenge'|'reveal'|'ended'; winners:string[]; log:string[] }
export interface PokerState extends Common { game:'poker'; dealer:number; board:number[]; streetIndex:number; currentBet:number; minRaise:number; acted:Record<string,number>; lastPots:{amount:number; winners:string[]}[] }
export interface BlackjackHand {cards:number[]; bet:number; done:boolean; split:boolean; payout:number}
export interface BlackjackState extends Common {game:'blackjack'; dealerHand:number[]; hands:Record<string,BlackjackHand[]>; handIndex:number; bets:Record<string,number>}
export interface CheatState extends Common {game:'cheat'; pile:number[]; rank:number; pending:{player:number; cards:number[]; rank:number; deadline:number}|null}
export interface BustState extends Common {game:'bust-or-stay'}
export type CardState = PokerState|BlackjackState|CheatState|BustState;
function fail(message='That action is not legal now.'):never {throw new Error(message)}
export const cardRank=(card:number)=>card%13+1;
export const cardLabel=(card:number)=>`${['A','2','3','4','5','6','7','8','9','10','J','Q','K'][cardRank(card)-1]}${['♠','♥','♦','♣'][Math.floor(card/13)]}`;
export function shuffledDeck(random:()=>number=Math.random, bust=false):number[]{const deck=Array.from({length:bust?48:52},(_,i)=>bust?i%12+1:i);for(let i=deck.length-1;i>0;i--){const r=random();if(r<0||r>=1||!Number.isFinite(r))fail('Invalid randomness');const j=Math.floor(r*(i+1));[deck[i],deck[j]]=[deck[j],deck[i]]}return deck}
export function blackjackShoe(random:()=>number=Math.random):number[]{const deck=Array.from({length:312},(_,i)=>i%52);for(let i=deck.length-1;i>0;i--){const r=random();if(r<0||r>=1||!Number.isFinite(r))fail('Invalid randomness');const j=Math.floor(r*(i+1));[deck[i],deck[j]]=[deck[j],deck[i]]}return deck}
const draw=(s:Common):number=>s.deck.pop()??fail('Deck exhausted');
const clone=<T>(v:T):T=>structuredClone(v);
const nextIndex=(s:Common,start:number,predicate:(p:CardPlayer)=>boolean):number=>{for(let n=1;n<=s.players.length;n++){const i=(start+n)%s.players.length;if(predicate(s.players[i]))return i}return -1};
const topScores=(s:Common,chip=false)=>{const max=Math.max(...s.players.map(p=>chip?p.chips:p.score));s.winners=s.players.filter(p=>(chip?p.chips:p.score)===max).map(p=>p.id)};
export function createCards(game:CardGame, ids:string[], random:()=>number=Math.random):CardState {
 const min=game==='blackjack'?1:game==='poker'?2:3,max=game==='poker'||game==='blackjack'?8:game==='cheat'?10:16;
 if(ids.length<min||ids.length>max||new Set(ids).size!==ids.length)fail('Invalid player count');
 const base:Common={game,players:ids.map(id=>({id,chips:1000,hand:[],folded:false,street:0,contribution:0,score:0,banked:false,busted:false})),deck:game==='blackjack'?blackjackShoe(random):shuffledDeck(random,game==='bust-or-stay'),turn:0,round:1,phase:'playing',winners:[],log:[]};
 if(game==='poker'){const s:PokerState={...base,game,dealer:0,board:[],streetIndex:0,currentBet:20,minRaise:20,acted:{},lastPots:[]};startPoker(s);return s}
 if(game==='blackjack')return {...base,game,phase:'betting',dealerHand:[],hands:{},handIndex:0,bets:{}};
 if(game==='cheat'){const s:CheatState={...base,game,pile:[],rank:1,pending:null};let i=0;while(s.deck.length)s.players[i++%ids.length].hand.push(draw(s));return s}
 return {...base,game};
}
/** Best of five/seven cards, lexicographic rank (category then kickers). Wheel straight supported. */
export function pokerRank(cards:number[]):number[]{
 if(cards.length<5||cards.length>7||new Set(cards).size!==cards.length)fail('Expected five to seven unique cards');
 let best:number[]=[];
 for(let a=0;a<cards.length-4;a++)for(let b=a+1;b<cards.length-3;b++)for(let c=b+1;c<cards.length-2;c++)for(let d=c+1;d<cards.length-1;d++)for(let e=d+1;e<cards.length;e++){
 const five=[cards[a],cards[b],cards[c],cards[d],cards[e]],r=five.map(x=>cardRank(x)===1?14:cardRank(x)).sort((x,y)=>y-x),flush=five.every(x=>Math.floor(x/13)===Math.floor(five[0]/13));
 const unique=[...new Set(r)],straight=unique.length===5?(unique[0]-unique[4]===4?unique[0]:unique.join(',')==='14,5,4,3,2'?5:0):0;
 const groups=[...new Set(r)].map(v=>({r:v,n:r.filter(x=>x===v).length})).sort((x,y)=>y.n-x.n||y.r-x.r);
 let rank:number[];
 if(flush&&straight)rank=[8,straight];else if(groups[0].n===4)rank=[7,groups[0].r,groups[1].r];else if(groups[0].n===3&&groups[1].n===2)rank=[6,groups[0].r,groups[1].r];else if(flush)rank=[5,...r];else if(straight)rank=[4,straight];else if(groups[0].n===3)rank=[3,...groups.map(g=>g.r)];else if(groups[0].n===2&&groups[1].n===2)rank=[2,...groups.map(g=>g.r)];else if(groups[0].n===2)rank=[1,...groups.map(g=>g.r)];else rank=[0,...r];
 if(compareRanks(rank,best)>0)best=rank;
 }return best;
}
export function compareRanks(a:number[],b:number[]):number{for(let i=0;i<Math.max(a.length,b.length);i++){const d=(a[i]??-1)-(b[i]??-1);if(d)return d}return 0}
function pay(s:PokerState,i:number,amount:number){const p=s.players[i],v=Math.min(p.chips,amount);p.chips-=v;p.street+=v;p.contribution+=v}
function startPoker(s:PokerState){s.phase='playing';s.board=[];s.streetIndex=0;s.currentBet=20;s.minRaise=20;s.acted={};s.lastPots=[];s.winners=[];for(const p of s.players){p.hand=[];p.folded=p.chips===0;p.street=0;p.contribution=0}
 for(let n=0;n<2;n++)for(let off=1;off<=s.players.length;off++){const p=s.players[(s.dealer+off)%s.players.length];if(!p.folded)p.hand.push(draw(s))}
 const alive=s.players.filter(p=>!p.folded).length;
 const small=alive===2?s.dealer:nextIndex(s,s.dealer,p=>!p.folded),big=nextIndex(s,small,p=>!p.folded);pay(s,small,10);pay(s,big,20);s.turn=nextIndex(s,big,p=>!p.folded&&p.chips>0);advancePoker(s);
}
function settlePoker(s:PokerState){
 const caps=[...new Set(s.players.map(p=>p.contribution).filter(x=>x>0))].sort((a,b)=>a-b);let previous=0;
 s.lastPots=[];for(const cap of caps){const contributors=s.players.filter(p=>p.contribution>=cap),amount=(cap-previous)*contributors.length;previous=cap;let eligible=contributors.filter(p=>!p.folded);if(!eligible.length){ // Uncalled excess is returned to its contributor.
 for(const p of contributors)p.chips+=cap-(caps[caps.indexOf(cap)-1]??0);continue}
 let winners=eligible;if(eligible.length>1){const ranks=eligible.map(p=>pokerRank([...p.hand,...s.board]));const best=ranks.reduce((a,b)=>compareRanks(a,b)>=0?a:b);winners=eligible.filter((_,i)=>compareRanks(ranks[i],best)===0)}
 const order=Array.from({length:s.players.length},(_,n)=>s.players[(s.dealer+1+n)%s.players.length]).filter(p=>winners.includes(p));const share=Math.floor(amount/order.length);let odd=amount%order.length;for(const p of order)p.chips+=share+(odd-->0?1:0);s.lastPots.push({amount,winners:order.map(p=>p.id)});
 }
 s.players.forEach(p=>{p.street=0;p.contribution=0});s.winners=[...new Set(s.lastPots.flatMap(p=>p.winners))];s.phase='reveal';if(s.round>=10||s.players.filter(p=>p.chips>0).length<=1){s.phase='ended';topScores(s,true)}
}
function advancePoker(s:PokerState){
 const contenders=s.players.filter(p=>!p.folded);if(contenders.length===1){settlePoker(s);return}
 const able=contenders.filter(p=>p.chips>0);
 const done=able.every(p=>p.street===s.currentBet&&s.acted[p.id]!==undefined);
 // A lone player must still match an outstanding all-in, but cannot bet into an empty side pot.
 const runout=able.length<=1&&able.every(p=>p.street>=Math.max(...contenders.map(q=>q.street)));
 if(!done&&!runout){if(s.turn<0)s.turn=nextIndex(s,s.dealer,p=>!p.folded&&p.chips>0);return}
 if(s.streetIndex===3){settlePoker(s);return}
 s.deck.pop();for(let n=0;n<(s.streetIndex===0?3:1);n++)s.board.push(draw(s));s.streetIndex++;s.currentBet=0;s.minRaise=20;s.acted={};s.players.forEach(p=>p.street=0);s.turn=nextIndex(s,s.dealer,p=>!p.folded&&p.chips>0);
 if(able.length<=1)advancePoker(s);
}
function actPoker(s:PokerState,id:string,a:CardAction){
 const p=s.players[s.turn];if(p?.id!==id)fail('Wait for your turn');const owed=s.currentBet-p.street;
 if(a.type==='fold')p.folded=true;
 else if(a.type==='check'){if(owed>0)fail('Call or fold');s.acted[id]=s.currentBet}
 else if(a.type==='call'){if(owed<=0)fail('Nothing to call');pay(s,s.turn,owed);s.acted[id]=s.currentBet}
 else if(a.type==='raise'){
 const target=a.amount,allIn=p.street+p.chips;if(!Number.isInteger(target)||target<=s.currentBet||target>allIn)fail('Invalid raise');
 if(s.acted[id]!==undefined&&s.currentBet-s.acted[id]<s.minRaise)fail('A short all-in does not reopen betting');
 if(s.players.filter(q=>!q.folded&&q.chips>0).length<2)fail('No opponent can match a raise');
 const increment=target-s.currentBet;if(increment<s.minRaise&&target!==allIn)fail('Raise must meet minimum or be all-in');
 pay(s,s.turn,target-p.street);s.currentBet=target;if(increment>=s.minRaise)s.minRaise=increment;s.acted[id]=target;
 }else fail();
 s.turn=nextIndex(s,s.turn,q=>!q.folded&&q.chips>0&&(q.street<s.currentBet||s.acted[q.id]===undefined));advancePoker(s);
}
export function blackjackTotal(cards:number[]):{total:number;soft:boolean}{let total=0,aces=0;for(const c of cards){const r=cardRank(c);total+=r===1?11:Math.min(r,10);if(r===1)aces++}while(total>21&&aces>0){total-=10;aces--}return {total,soft:aces>0}}
function natural(h:BlackjackHand){return !h.split&&h.cards.length===2&&blackjackTotal(h.cards).total===21}
function finishBlackjack(s:BlackjackState){
 const needsDealer=Object.values(s.hands).flat().some(h=>blackjackTotal(h.cards).total<=21&&!natural(h));
 if(needsDealer)while(blackjackTotal(s.dealerHand).total<17)s.dealerHand.push(draw(s));
 const d=blackjackTotal(s.dealerHand).total,dNatural=s.dealerHand.length===2&&d===21;
 for(const p of s.players)for(const h of s.hands[p.id]??[]){const total=blackjackTotal(h.cards).total;
 const payout=total>21?0:dNatural?(natural(h)?h.bet:0):natural(h)?h.bet*2.5:d>21||total>d?h.bet*2:total===d?h.bet:0;
 h.payout=payout;p.chips+=payout;h.done=true}
 s.phase='reveal';s.winners=s.players.filter(p=>(s.hands[p.id]??[]).reduce((sum,h)=>sum+h.payout-h.bet,0)>0).map(p=>p.id);
 if(s.round>=10||s.players.every(p=>p.chips<2)){s.phase='ended';topScores(s,true)}
}
function blackjackNext(s:BlackjackState){
 const hands=s.hands[s.players[s.turn]?.id]??[];while(s.handIndex<hands.length&&hands[s.handIndex].done)s.handIndex++;
 if(s.handIndex<hands.length)return;
 const next=nextIndex(s,s.turn,p=>(s.hands[p.id]??[]).some(h=>!h.done));if(next<0){finishBlackjack(s);return}s.turn=next;s.handIndex=0;while(s.hands[s.players[next].id][s.handIndex].done)s.handIndex++;
}
function dealBlackjack(s:BlackjackState){s.phase='playing';s.dealerHand=[];s.hands={};for(const p of s.players)if(s.bets[p.id])s.hands[p.id]=[{cards:[],bet:s.bets[p.id],done:false,split:false,payout:0}];for(let i=0;i<2;i++){for(const p of s.players)if(s.hands[p.id])s.hands[p.id][0].cards.push(draw(s));s.dealerHand.push(draw(s))}
 for(const h of Object.values(s.hands).flat())h.done=natural(h);s.turn=0;s.handIndex=0;
 if(blackjackTotal(s.dealerHand).total===21)finishBlackjack(s);else blackjackNext(s);
}
function actBlackjack(s:BlackjackState,id:string,a:CardAction){
 if(s.phase==='betting'){if(a.type!=='bet')fail('Place your bet');const p=s.players.find(p=>p.id===id)??fail();if(s.bets[id]!==undefined)fail('Bet already placed');if(!Number.isInteger(a.amount)||a.amount<2||a.amount%2||a.amount>p.chips)fail('Bet an even number of chips from 2 to your balance');p.chips-=a.amount;s.bets[id]=a.amount;if(s.players.every(p=>p.chips<2||s.bets[p.id]!==undefined))dealBlackjack(s);return}
 const p=s.players[s.turn];if(p?.id!==id)fail('Wait for your turn');const hs=s.hands[id],h=hs[s.handIndex];if(!h||h.done)fail();
 if(a.type==='hit'){h.cards.push(draw(s));if(blackjackTotal(h.cards).total>=21)h.done=true}
 else if(a.type==='stand')h.done=true;
 else if(a.type==='double'){if(h.cards.length!==2||p.chips<h.bet)fail('Cannot double');p.chips-=h.bet;h.bet*=2;h.cards.push(draw(s));h.done=true}
 else if(a.type==='split'){
 if(hs.length!==1||h.cards.length!==2||cardRank(h.cards[0])!==cardRank(h.cards[1])||p.chips<h.bet)fail('Cannot split');p.chips-=h.bet;const second:BlackjackHand={cards:[h.cards.pop()!],bet:h.bet,done:false,split:true,payout:0};h.split=true;h.cards.push(draw(s));second.cards.push(draw(s));hs.push(second);if(cardRank(h.cards[0])===1){h.done=true;second.done=true}else {h.done=blackjackTotal(h.cards).total===21;second.done=blackjackTotal(second.cards).total===21;}
 }else fail();blackjackNext(s);
}
function advanceCheat(s:CheatState){const pending=s.pending;if(!pending)fail();const claimant=s.players[pending.player];if(claimant.hand.length===0){s.phase='ended';s.winners=[claimant.id];s.pending=null;return}s.rank=s.rank%13+1;s.turn=(pending.player+1)%s.players.length;s.pending=null;s.phase='playing'}
function actCheat(s:CheatState,id:string,a:CardAction,now:number){
 if(s.phase==='challenge'){
 const pending=s.pending!;
 if(now>=pending.deadline){advanceCheat(s);if(a.type==='timeout')return;fail('Challenge window closed')}
 if(a.type!=='challenge'||id===s.players[pending.player].id)fail('Only another player may challenge');const challenger=s.players.find(p=>p.id===id)??fail();const liar=pending.cards.some(c=>cardRank(c)!==pending.rank);const recipient=liar?s.players[pending.player]:challenger;recipient.hand.push(...s.pile);s.pile=[];s.log.push(`${recipient.id} collected the pile (${liar?'false claim':'honest claim'}).`);advanceCheat(s);return;
 }
 if(a.type!=='claim'||s.players[s.turn].id!==id)fail('Wait for your turn');const p=s.players[s.turn];if(a.cards.length<1||a.cards.length>4||new Set(a.cards).size!==a.cards.length||a.cards.some(c=>!p.hand.includes(c)))fail('Choose 1–4 cards from your hand');p.hand=p.hand.filter(c=>!a.cards.includes(c));s.pile.push(...a.cards);s.pending={player:s.turn,cards:[...a.cards],rank:s.rank,deadline:now+5000};s.phase='challenge';
}
function finishBustRound(s:BustState){if(Math.max(...s.players.map(p=>p.score))>=200){s.phase='ended';topScores(s)}else s.phase='reveal'}
function actBust(s:BustState,id:string,a:CardAction){const p=s.players[s.turn];if(p.id!==id||!['draw','bank'].includes(a.type))fail('Draw or bank on your turn');
 if(a.type==='bank'){p.score+=p.hand.reduce((a,b)=>a+b,0);p.banked=true}
 else {if(!s.deck.length){for(const q of s.players)if(!q.banked&&!q.busted){q.score+=q.hand.reduce((a,b)=>a+b,0);q.banked=true}finishBustRound(s);return}
 const n=draw(s);if(p.hand.includes(n)){p.busted=true;p.hand=[]}else{p.hand.push(n);if(p.hand.length===7){p.score+=p.hand.reduce((a,b)=>a+b,0)+15;p.banked=true}}}
 const i=nextIndex(s,s.turn,q=>!q.banked&&!q.busted);if(i<0)finishBustRound(s);else s.turn=i;
}
/** Validates before mutating: failed actions never alter the supplied state. `next` supplies a freshly shuffled deck. */
export function actCards(state:CardState,id:string,action:CardAction,now=Date.now(),random:()=>number=Math.random):CardState {
 if(!state.players.some(p=>p.id===id)&&!(action.type==='timeout'&&id==='__timer'))fail('Unknown player');
 const s=clone(state);if(s.phase==='ended')fail('Game finished');
 if(action.type==='next'){
 if(s.phase!=='reveal')fail('Round still playing');s.round++;s.winners=[];s.deck=s.game==='blackjack'?blackjackShoe(random):shuffledDeck(random,s.game==='bust-or-stay');
 if(s.game==='poker'){s.dealer=nextIndex(s,s.dealer,p=>p.chips>0);startPoker(s)}
 else if(s.game==='blackjack'){s.phase='betting';s.hands={};s.bets={};s.dealerHand=[];s.handIndex=0;s.turn=0}
 else if(s.game==='bust-or-stay'){s.phase='playing';s.turn=(s.round-1)%s.players.length;s.players.forEach(p=>{p.hand=[];p.banked=false;p.busted=false})}else fail();return s;
 }
 if(s.game==='poker'){if(s.phase!=='playing')fail();actPoker(s,id,action)}else if(s.game==='blackjack'){if(!['betting','playing'].includes(s.phase))fail();actBlackjack(s,id,action)}else if(s.game==='cheat')actCheat(s,id,action,now);else{if(s.phase!=='playing')fail();actBust(s,id,action)}return s;
}
/** Explicit allow-list projection. Never serializes deck order, other hands or face-down claims. */
export function projectCards(s:CardState,id?:string){
 const publicPlayers=s.players.map(p=>({id:p.id,chips:p.chips,score:p.score,cardCount:p.hand.length,folded:p.folded,street:p.street,contribution:p.contribution,banked:p.banked,busted:p.busted,...(s.game==='bust-or-stay'?{drawn:p.hand}:{}),...(s.game==='poker'&&['reveal','ended'].includes(s.phase)&&!p.folded?{revealedHand:p.hand}:{})}));
 const base={game:s.game,players:publicPlayers,turn:s.players[s.turn]?.id??null,phase:s.phase,round:s.round,winners:s.winners,log:s.log.slice(-10),hand:id?s.players.find(p=>p.id===id)?.hand:undefined};
 if(s.game==='poker'){const p=s.players.find(p=>p.id===id);return {...base,board:s.board,dealer:s.players[s.dealer].id,streetIndex:s.streetIndex,currentBet:s.currentBet,minRaise:s.minRaise,pot:s.players.reduce((a,p)=>a+p.contribution,0),lastPots:s.lastPots,canRaise:!!p&&(s.acted[p.id]===undefined||s.currentBet-s.acted[p.id]>=s.minRaise)}}
 if(s.game==='blackjack')return {...base,dealerHand:s.phase==='playing'?[s.dealerHand[0],null]:s.dealerHand,hands:['reveal','ended'].includes(s.phase)?s.hands:id&&s.hands[id]?{[id]:s.hands[id]}:{},handCounts:Object.fromEntries(Object.entries(s.hands).map(([pid,hs])=>[pid,hs.map(h=>({count:h.cards.length,bet:h.bet,done:h.done}))])),handIndex:s.handIndex,bets:s.bets};
 if(s.game==='cheat')return {...base,rank:s.rank,pileCount:s.pile.length,pending:s.pending?{player:s.players[s.pending.player].id,count:s.pending.cards.length,rank:s.pending.rank,deadline:s.pending.deadline}:null};
 return {...base,remaining:s.deck.length};
}
