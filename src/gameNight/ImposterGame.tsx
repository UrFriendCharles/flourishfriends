import { useState } from 'react';
import { DEFAULT_IMPOSTER_OPTIONS, maxImposters, type ImposterOptions } from './imposterOptions';
import { IMPOSTER_CATEGORIES, IMPOSTER_WORDS } from './imposterWords';
import type { PartyView } from './party';

const plural=(n:number)=>`${n} imposter${n===1?'':'s'}`;
const categoryName=(o:ImposterOptions)=>o.category==='mix'?'Mix of everything':IMPOSTER_WORDS[o.category].name;
/** Host settings, used both before creating a room and in the lobby. */
export function ImposterSettings({value,players,customWords,onChange}:{value?:ImposterOptions;players?:number;customWords?:boolean;onChange:(next:ImposterOptions)=>void}) {
 const options=value??DEFAULT_IMPOSTER_OPTIONS;
 const field=<K extends keyof ImposterOptions>(key:K,label:string,choices:[ImposterOptions[K],string][],note?:string)=><label>{label}<select aria-label={label} value={String(options[key])} onChange={e=>{const chosen=choices.find(([v])=>String(v)===e.target.value);if(chosen)onChange({...options,[key]:chosen[0]});}}>{choices.map(([v,text])=><option key={String(v)} value={String(v)}>{text}</option>)}</select>{note&&<small>{note}</small>}</label>;
 const limit=players===undefined?undefined:maxImposters(players);
 const capped=limit!==undefined&&typeof options.imposters==='number'&&options.imposters>limit;
 return <div className="night-imposter-settings">
  {field('imposters','How many imposters',[[1,'1'],[2,'2'],[3,'3'],[4,'4'],[5,'5'],['random','Surprise us']],capped?`With ${players} players there will be ${limit}.`:options.imposters==='random'?'Nobody is told how many there are.':undefined)}
  {field('word','What imposters get',[['none','No word'],['similar','A different word']],options.word==='similar'?'They get a similar word and aren’t told they’re the imposter.':'They know they’re the imposter.')}
  {options.word==='none'&&field('hint','Imposter hint',[['none','No hint'],['category','The category'],['letter','Category + first letter']],customWords&&options.hint!=='none'?'Your own words have no category, so the hint is the first letter.':undefined)}
  {customWords?<p className="night-muted">Using your own word list.</p>:field('category','Words',[['mix','Mix of everything'],...IMPOSTER_CATEGORIES.map((id):[ImposterOptions['category'],string]=>[id,IMPOSTER_WORDS[id].name])],options.category==='mix'?undefined:'Everyone can see the category you choose, imposters too.')}
  {field('clues','Giving clues',[['typed','Type them'],['aloud','Say them out loud']],options.clues==='aloud'?'For playing in the same room. Phones show whose turn it is.':undefined)}
  {field('discussion','Time to talk',[[0,'Straight to the vote'],[1,'1 minute'],[2,'2 minutes'],[3,'3 minutes'],[5,'5 minutes']])}
  {field('rounds','Rounds',[[1,'1'],[3,'3'],[5,'5']])}
 </div>;
}
export function ImposterSummary({options}:{options:ImposterOptions}) {
 return <p className="night-imposter-summary">{[options.imposters==='random'?'Surprise number of imposters':plural(options.imposters),options.word==='similar'?'Different word':options.hint==='none'?'No hints':options.hint==='category'?'Category hint':'Category and letter hint',categoryName(options),options.clues==='aloud'?'Out loud':'Typed clues',`${options.rounds} round${options.rounds===1?'':'s'}`].join(' · ')}</p>;
}

interface Props {state:PartyView;playerId?:string;display:boolean;host?:boolean;name:(id:string)=>string;action:(action:Record<string,unknown>)=>void}
export function ImposterSurface({state:s,playerId,display,host,name,action}:Props) {
 const [text,setText]=useState('');const [named,setNamed]=useState<string[]>([]);const [hidden,setHidden]=useState(false);
 const view=s.imposter,stage=view?.stage??'';
 // Drafts and picks belong to one step of one round.
 const [seen,setSeen]=useState(stage);if(seen!==stage){setSeen(stage);setText('');setNamed([]);}
 if(!view)return null;
 const me=display?null:s.you,aloud=view.options.clues==='aloud',similar=view.options.word==='similar';
 const act=(type:string,extra:Record<string,unknown>={})=>action({type,stage,...extra});
 const names=(ids:string[])=>ids.map(name).join(', ');
 const entry=(type:string,label:string)=><form className="night-inline night-answer-form" onSubmit={e=>{e.preventDefault();if(text.trim())act(type,{value:text});}}><input aria-label={label} value={text} maxLength={160} placeholder={label} autoComplete="off" onChange={e=>setText(e.target.value)}/><button className="night-primary" disabled={!text.trim()}>Send →</button></form>;
 const answered=!!playerId&&s.answered.includes(playerId),myTurn=!!playerId&&view.speaker===playerId;
 const count=view.count===null?`There could be 1 to ${view.maxCount} imposters.`:view.count===1?'There is 1 imposter.':`There are ${view.count} imposters.`;
 const reveal=s.reveal as {secret:string;decoy:string|null;imposters:string[];tally:Record<string,number>;guesses:Record<string,string>}|null;
 const playing=s.phase!=='reveal'&&s.phase!=='ended';
 return <>
  <h2 className="night-prompt">{s.prompt}</h2>
  {playing&&<p className="night-imposter-count">{count}{similar?` ${view.count===1?'They have':'They each have'} a slightly different word and don’t know it. It could be you!`:''}</p>}
  {playing&&me&&<div className="night-private night-imposter-word"><div>{hidden?<p>🔒 Hidden</p>:me.role==='imposter'?<><p>🔒 <strong>You are {view.count===1?'the':'an'} imposter.</strong> {me.secret?'You had a different word:':'Blend in!'}</p>{me.secret&&<strong className="night-imposter-secret">{me.secret}</strong>}{me.hint&&<p>💡 {me.hint}</p>}</>:<><p>🔒 Your secret word</p><strong className="night-imposter-secret">{me.secret}</strong></>}</div><button type="button" className="night-secondary" onClick={()=>setHidden(!hidden)}>{hidden?'Show':'Hide'}</button></div>}
  {s.phase==='write'&&aloud&&view.speaker&&<div className="night-result night-imposter-turn"><h3>{myTurn?'Your turn! Say your clue out loud.':`${name(view.speaker)}’s turn`}</h3><p>{view.order.indexOf(view.speaker)+1} of {view.order.length}{view.order[view.order.indexOf(view.speaker)+1]?` · Next: ${name(view.order[view.order.indexOf(view.speaker)+1])}`:''}</p>{me&&myTurn&&<button className="night-primary" onClick={()=>act('done')}>I said my clue →</button>}{me&&host&&!myTurn&&<button className="night-secondary" onClick={()=>act('next')}>Next player →</button>}</div>}
  {s.phase==='write'&&!aloud&&<>{me&&!answered&&entry('text','Give a subtle clue')}<p className="night-muted">{answered?'Clue saved. ':''}{s.answered.length} of {s.players.length} clues in</p></>}
  {s.phase==='discuss'&&me&&host&&<button className="night-primary" onClick={()=>act('next')}>Start voting →</button>}
  {s.phase==='vote'&&<>
   {me&&<p>{me.canVote?view.picks>1?`Pick up to ${view.picks} suspects, then lock in your vote.`:'Pick who you suspect, then lock in your vote.':'Vote locked in.'}</p>}
   <div className="night-choice-grid night-imposter-suspects">{s.candidates.map(id=><button key={id} aria-pressed={named.includes(id)} disabled={!me?.canVote||id===playerId} onClick={()=>setNamed(named.includes(id)?named.filter(n=>n!==id):view.picks===1?[id]:named.length<view.picks?[...named,id]:named)}><strong>{name(id)}{id===playerId?' (you)':''}</strong>{s.clues.length>0&&<em>“{s.clues[s.players.indexOf(id)]}”</em>}</button>)}</div>
   {me?.canVote&&<button className="night-primary" disabled={!named.length} onClick={()=>act('vote',{targets:named})}>Lock in vote</button>}
   <p className="night-muted">{view.voted.length} of {s.players.length} votes in</p>
  </>}
  {s.phase==='guess'&&<div className="night-result"><h3>🥸 {names(view.caught)} {view.caught.length===1?'was':'were'} caught!</h3>{me&&playerId&&view.caught.includes(playerId)?view.guessed.includes(playerId)?<p>Guess saved.</p>:<><p>Guess everyone else’s word for 2 points.</p>{entry('guess','Guess the secret word')}</>:<p>One last chance to guess the word…</p>}</div>}
  {reveal&&<div className="night-result night-imposter-reveal"><p>The word was</p><strong className="night-imposter-secret">{reveal.secret}</strong>{reveal.decoy&&<p>{reveal.imposters.length===1?'The imposter':'The imposters'} had <strong>{reveal.decoy}</strong></p>}
   <ul>{reveal.imposters.map(id=><li key={id}>🥸 <strong>{name(id)}</strong> {view.caught.includes(id)?'was caught':'got away'}{reveal.guesses[id]?` and guessed “${reveal.guesses[id]}”`:''}</li>)}</ul>
   {Object.keys(reveal.tally).length>0&&<p>Votes: {Object.entries(reveal.tally).sort(([,a],[,b])=>b-a).map(([id,n])=>`${name(id)}: ${n}`).join(' · ')}</p>}
   <div className="night-round-points">{Object.entries(s.results).map(([id,points])=><p key={id}>{name(id)} <strong>+{points}</strong></p>)}</div>
   {s.phase==='reveal'&&me&&host&&<button className="night-primary" onClick={()=>act('next')}>{s.round>=view.options.rounds?'See final scores →':'Next round →'}</button>}
  </div>}
  {s.clues.length>0&&s.phase!=='vote'&&<ul className="night-imposter-clues">{s.players.map((id,i)=><li key={id}><small>{name(id)}</small>“{s.clues[i]}”</li>)}</ul>}
 </>;
}
