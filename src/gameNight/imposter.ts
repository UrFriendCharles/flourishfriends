/** Imposter rules (stored under the original game id, cover-blown). Pure reducer; every secret stays in PartyState. */
import type { PartyAction, PartyState, PartyView } from './party.ts';
import { DEFAULT_IMPOSTER_OPTIONS, maxImposters, maxRandomImposters, validateImposterOptions, type ImposterOptions } from './imposterOptions.ts';
import { IMPOSTER_CATEGORIES, IMPOSTER_WORDS } from './imposterWords.ts';
import { fail, normalizePartyText, sanitizePartyText } from './partyText.ts';

export interface ImposterState {
 options:ImposterOptions; ids:string[]; decoy:string; category:string;
 /** Out-loud speaking order and whose turn it is. */
 order:string[]; turn:number;
 ballots:Record<string,string[]>; accused:string[]; caughtBy:Record<string,string[]>;
 /** How many suspects each player may name in the current vote. */
 picks:number; tally:Record<string,number>; guesses:Record<string,string>;
}
export interface ImposterView {
 options:ImposterOptions; count:number|null; maxCount:number; picks:number; runoff:boolean; stage:string;
 order:string[]; speaker:string|null; voted:string[]; accused:string[]; caught:string[]; guessed:string[];
}
const STEP=90_000, SPEAK=60_000;
/** Rooms saved before Imposter had options carry one undercover player and single votes. */
function details(s:PartyState):ImposterState {
 return s.imposter??={options:{...DEFAULT_IMPOSTER_OPTIONS,discussion:0},ids:[s.undercover],decoy:'',category:'',order:[...s.players],turn:0,
  ballots:Object.fromEntries(Object.entries(s.votes).map(([id,v])=>[id,[v]])),accused:s.caught?[s.undercover]:[],caughtBy:{},picks:1,tally:{},guesses:{}};
}
const pick=<T>(items:readonly T[],random:()=>number)=>items[Math.min(items.length-1,Math.floor(random()*items.length))];
function shuffle<T>(input:readonly T[],random:()=>number):T[] { const out=[...input];for(let i=out.length-1;i>0;i--){const j=Math.min(i,Math.floor(random()*(i+1)));[out[i],out[j]]=[out[j],out[i]];}return out; }
/** Singular/plural, spacing and a leading "the" do not decide a guess. */
const canonical=(value:string)=>normalizePartyText(value).replace(/^the /,'').replaceAll(' ','').replace(/s$/,'');
const saysWord=(clue:string,word:string)=>[word,word+'s'].some(w=>` ${normalizePartyText(clue)} `.includes(` ${normalizePartyText(w)} `));

function drawWord(s:PartyState,options:ImposterOptions,random:()=>number) {
 const custom=s.content?.secretWords;
 const fresh=<T>(items:readonly T[],used:(item:T)=>boolean)=>{const left=items.filter(i=>!used(i));return pick(left.length?left:items,random);};
 if(custom){
  const word=fresh(custom,w=>s.usedPrompts.includes(w));s.usedPrompts.push(word);
  return {word,decoy:pick(custom.filter(w=>w!==word),random),category:''};
 }
 // Categories first, so a mixed game does not favour the longer lists.
 const category=options.category==='mix'?pick(IMPOSTER_CATEGORIES,random):options.category;
 const pair=fresh(IMPOSTER_WORDS[category].pairs,p=>p.some(w=>s.usedPrompts.includes(w)));
 const side=random()<.5?0:1;s.usedPrompts.push(pair[side]);
 return {word:pair[side],decoy:pair[1-side],category:IMPOSTER_WORDS[category].name};
}
export function beginImposter(s:PartyState,now:number,random:()=>number,chosen?:ImposterOptions) {
 const options=chosen?validateImposterOptions(chosen):s.imposter?.options??{...DEFAULT_IMPOSTER_OPTIONS};
 const count=options.imposters==='random'?1+Math.min(maxRandomImposters(s.players.length)-1,Math.floor(random()*maxRandomImposters(s.players.length))):Math.min(options.imposters,maxImposters(s.players.length));
 const {word,decoy,category}=drawWord(s,options,random);
 const ids=shuffle(s.players,random).slice(0,count);
 s.secret=word;s.undercover=ids[0];s.caught=false;
 s.imposter={options,ids,decoy,category,order:shuffle(s.players,random),turn:0,ballots:{},accused:[],caughtBy:{},picks:1,tally:{},guesses:{}};
 s.imposter.picks=maxPicks(s);
 s.phase='write';s.prompt=options.clues==='aloud'?'Say one clue out loud when it is your turn':'Give one clue without saying your word';
 s.deadline=now+(options.clues==='aloud'?SPEAK:STEP);
}
/** In surprise mode the ballot size is the most there could be, never the real number. */
function maxPicks(s:PartyState){const i=details(s);return i.options.imposters==='random'?maxRandomImposters(s.players.length):i.ids.length;}
const award=(s:PartyState,id:string,value:number)=>{s.scores[id]+=value;s.results[id]=(s.results[id]??0)+value;};

function startVote(s:PartyState,now:number){s.phase='vote';s.prompt='Who is the imposter?';s.deadline=now+STEP;}
function afterClues(s:PartyState,now:number){
 const i=details(s);
 if(i.options.clues==='typed')s.clues=s.players.map(p=>String(s.answers[p]??'(No clue)'));
 if(!i.options.discussion){startVote(s,now);return;}
 s.phase='discuss';s.prompt='Talk it over. Who seems suspicious?';s.deadline=now+i.options.discussion*60_000;
}
function nextSpeaker(s:PartyState,now:number){
 const i=details(s);i.turn++;
 if(i.turn>=i.order.length)afterClues(s,now);else s.deadline=now+SPEAK;
}
/** The most-named players are accused, as many as there really were imposters. A tie for the
 * last place goes to one runoff; players still tied after that escape. */
function countVotes(s:PartyState,now:number){
 const i=details(s),counts:Record<string,number>={};
 for(const named of Object.values(i.ballots))for(const id of named)counts[id]=(counts[id]??0)+1;
 if(!s.runoff)i.tally={...counts};
 const slots=i.ids.length-i.accused.length;
 const ranked=s.candidates.filter(p=>counts[p]).sort((a,b)=>counts[b]-counts[a]);
 let accused=ranked,tied:string[]=[];
 if(ranked.length>slots){
  const cut=counts[ranked[slots-1]];
  if(counts[ranked[slots]]===cut){accused=ranked.filter(p=>counts[p]>cut);tied=ranked.filter(p=>counts[p]===cut);}
  else accused=ranked.slice(0,slots);
 }else if(!ranked.length)tied=[...s.candidates];
 for(const id of accused){i.accused.push(id);if(i.ids.includes(id))i.caughtBy[id]=Object.keys(i.ballots).filter(v=>i.ballots[v].includes(id));}
 if(tied.length&&!s.runoff){
  s.runoff=true;s.candidates=tied;i.picks=Math.max(1,Math.min(i.ids.length-i.accused.length,tied.length-1));i.ballots={};s.votes={};
  s.prompt='It’s a tie! One more vote';s.deadline=now+STEP;return;
 }
 const caught=i.accused.filter(id=>i.ids.includes(id));s.caught=caught.length>0;
 if(!caught.length){finish(s);return;}
 s.phase='guess';s.prompt=caught.length>1?'Caught! Imposters, guess the word':'Caught! Imposter, guess the word';s.deadline=now+STEP;
}
/** Points wait for the reveal so scores cannot give away an imposter who escaped. */
function finish(s:PartyState){
 const i=details(s);
 for(const id of i.ids){
  const voters=i.caughtBy[id];
  if(!i.accused.includes(id)){award(s,id,3);continue;}
  // Rooms saved mid-guess by the earlier release already paid their voters.
  for(const voter of voters??[])if(!i.ids.includes(voter))award(s,voter,2);
  if(i.guesses[id]!==undefined&&canonical(i.guesses[id])===canonical(s.secret))award(s,id,2);
 }
 {const caught=i.ids.filter(p=>i.accused.includes(p)).length;s.prompt=caught===i.ids.length?(caught>1?'All the imposters were caught!':'The imposter was caught!'):caught?`${caught} of ${i.ids.length} imposters caught`:i.ids.length>1?'The imposters got away!':'The imposter got away!';}
 s.phase='reveal';s.deadline=null;
}
export function actImposter(s:PartyState,id:string,action:PartyAction,now:number,random:()=>number):PartyState {
 const i=details(s);
 if(action.type==='next'){ // The room service only accepts this from the host.
  if(s.phase==='write'&&i.options.clues==='aloud'){nextSpeaker(s,now);return s;}
  if(s.phase==='discuss'){startVote(s,now);return s;}
  if(s.phase!=='reveal')fail('Round is not over');
  if(s.round>=i.options.rounds){s.phase='ended';s.deadline=null;return s;}
  s.round++;s.answers={};s.votes={};s.clues=[];s.results={};s.startedAt=now;s.runoff=false;s.candidates=[...s.players];
  beginImposter(s,now,random);return s;
 }
 if(s.phase==='write'&&i.options.clues==='aloud'&&action.type==='done'){
  if(i.order[i.turn]!==id)fail('It is not your turn');
  nextSpeaker(s,now);return s;
 }
 if(s.phase==='write'&&i.options.clues==='typed'&&action.type==='text'&&!(id in s.answers)){
  const clue=sanitizePartyText(action.value),imposter=i.ids.includes(id);
  // Only check a player's own word: rejecting an imposter's clue would confirm the secret.
  const own=imposter?(i.options.word==='similar'?i.decoy:null):s.secret;
  if(own&&saysWord(clue,own))fail('Do not say your word');
  s.answers[id]=clue;
  if(Object.keys(s.answers).length===s.players.length)afterClues(s,now);
  return s;
 }
 if(s.phase==='vote'&&action.type==='vote'&&!(id in i.ballots)){
  const named=Array.isArray(action.targets)?action.targets.map(String):[String(action.value)];
  if(!named.length||named.length>i.picks||new Set(named).size!==named.length||named.some(t=>t===id||!s.candidates.includes(t)))fail('Invalid vote');
  i.ballots[id]=named;
  if(Object.keys(i.ballots).length===s.players.length)countVotes(s,now);
  return s;
 }
 if(s.phase==='guess'&&action.type==='guess'&&i.ids.includes(id)&&i.accused.includes(id)&&!(id in i.guesses)){
  i.guesses[id]=sanitizePartyText(action.value);
  if(i.ids.every(p=>!i.accused.includes(p)||p in i.guesses))finish(s);
  return s;
 }
 return fail('Invalid clue or vote');
}
export function expireImposter(s:PartyState,now:number):PartyState {
 const i=details(s);
 if(s.phase==='write'){if(i.options.clues==='aloud')nextSpeaker(s,now);else afterClues(s,now);}
 else if(s.phase==='discuss')startVote(s,now);
 else if(s.phase==='vote')countVotes(s,now);
 else finish(s);
 return s;
}
/** Identifies the step a move belongs to, so many phones can answer the same step at once. */
export function imposterStage(s:PartyState):string { return [s.round,s.phase,s.runoff?1:0,s.phase==='write'?s.imposter?.turn??0:0].join(':'); }
export function projectImposter(input:PartyState,id:string|null,base:PartyView):PartyView {
 const s=input.imposter?input:structuredClone(input),i=details(s);
 const show=s.phase==='reveal'||s.phase==='ended',judged=show||s.phase==='guess';
 const caught=i.accused.filter(p=>i.ids.includes(p)),surprise=i.options.imposters==='random';
 const view:ImposterView={options:{...i.options},count:surprise&&!show?null:i.ids.length,maxCount:maxPicks(s),picks:i.picks,runoff:s.runoff,stage:imposterStage(s),
  order:i.options.clues==='aloud'?[...i.order]:[],speaker:i.options.clues==='aloud'&&s.phase==='write'?i.order[i.turn]??null:null,
  voted:s.phase==='vote'?Object.keys(i.ballots):[],accused:judged?[...i.accused]:[],caught:judged?caught:[],guessed:judged?Object.keys(i.guesses):[]};
 let you=base.you;
 if(you&&id){
  const imposter=i.ids.includes(id),similar=i.options.word==='similar';
  // With lookalike words nobody may learn their role until they are caught.
  const known=!similar||show||(judged&&caught.includes(id));
  const letter=s.secret.replace(/^the /i,'')[0]?.toUpperCase();
  const hint=!imposter||similar||i.options.hint==='none'?null
   :!i.category?`It starts with ${letter}`
   :i.options.hint==='category'?`Category: ${i.category}`:`Category: ${i.category} · starts with ${letter}`;
  you={...you,secret:imposter?(similar?i.decoy:null):s.secret,role:known?(imposter?'imposter':'informed'):null,canVote:s.phase==='vote'&&!(id in i.ballots),hint};
 }
 return {...base,imposter:view,you,reveal:show?{secret:s.secret,decoy:i.options.word==='similar'?i.decoy:null,imposters:[...i.ids],tally:{...i.tally},guesses:{...i.guesses}}:null};
}
