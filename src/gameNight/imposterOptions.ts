import { IMPOSTER_CATEGORIES, type ImposterCategory } from './imposterWords.ts';
import { fail } from './partyText.ts';
export interface ImposterOptions {
 imposters: 1|2|3|4|5|'random';
 /** none: imposters get no word. similar: they get a lookalike word and are not told. */
 word: 'none'|'similar';
 /** What an imposter without a word is told. Unused when word is 'similar'. */
 hint: 'none'|'category'|'letter';
 category: 'mix'|ImposterCategory;
 clues: 'typed'|'aloud';
 /** Minutes to talk before voting. */
 discussion: 0|1|2|3|5;
 rounds: 1|3|5;
}
export const DEFAULT_IMPOSTER_OPTIONS:ImposterOptions={imposters:1,word:'none',hint:'none',category:'mix',clues:'typed',discussion:1,rounds:5};
const CHOICES:{[K in keyof ImposterOptions]:readonly unknown[]}={imposters:[1,2,3,4,5,'random'],word:['none','similar'],hint:['none','category','letter'],category:['mix',...IMPOSTER_CATEGORIES],clues:['typed','aloud'],discussion:[0,1,2,3,5],rounds:[1,3,5]};
export function validateImposterOptions(value:unknown):ImposterOptions {
 if(!value||typeof value!=='object'||Array.isArray(value))fail('Imposter settings must be an object');
 const out:Record<string,unknown>={...DEFAULT_IMPOSTER_OPTIONS};
 for(const [key,choice] of Object.entries(value as object)){
  if(!Object.hasOwn(CHOICES,key))fail('Unknown Imposter setting: '+key);
  if(!CHOICES[key as keyof ImposterOptions].includes(choice))fail('Invalid Imposter setting: '+key);
  out[key]=choice;
 }
 return out as unknown as ImposterOptions;
}
/** Imposters are always outnumbered, whatever the host asked for. */
export const maxImposters=(players:number)=>Math.max(1,Math.min(5,Math.floor((players-1)/2)));
/** Surprise mode stays nearer one imposter per four players. */
export const maxRandomImposters=(players:number)=>Math.min(maxImposters(players),Math.max(1,Math.round(players/4)));
