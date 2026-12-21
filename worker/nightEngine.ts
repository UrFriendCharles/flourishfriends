import { createBoardGame, moveBoardGame, projectBoardGame, randomBoardIdentities } from '../src/gameNight/boards';
import type { BoardGame, BoardState, BoardAction, Seat } from '../src/gameNight/boards';
import { createParty, actParty, projectParty, expireParty } from '../src/gameNight/party';
import type { PartyGame, PartyState, PartyAction } from '../src/gameNight/party';
import { createCards, actCards, projectCards } from '../src/gameNight/cards';
import type { CardGame, CardState, CardAction } from '../src/gameNight/cards';
const boards = new Set(['tic-tac-toe','ultimate-tic-tac-toe','four-in-a-row','who-is-it']);
const cards = new Set(['poker','blackjack','cheat','bust-or-stay']);
// Random values originate exclusively in the authoritative worker.
const random = () => crypto.getRandomValues(new Uint32Array(1))[0] / 4294967296;
export function createNightGame(game:string, players:string[], settings:Record<string,unknown>, now:number):unknown {
  if (boards.has(game)) return createBoardGame(game as BoardGame, {
    bestOf: settings.bestOf === 3 ? 3 : settings.bestOf === 5 ? 5 : 1,
    ...(game === 'who-is-it' ? { identities: randomBoardIdentities() } : {}),
  });
  if (cards.has(game)) return createCards(game as CardGame, players, random);
  return createParty(game as PartyGame, players, now, random, { buzzer: settings.buzzer === true });
}
export function actNightGame(game:string, state:unknown, players:string[], id:string, action:Record<string,unknown>, now:number):unknown {
  if (boards.has(game)) return moveBoardGame(state as BoardState, players.indexOf(id) as Seat, action as BoardAction,
    game === 'who-is-it' && action.type === 'next-round' ? randomBoardIdentities() : undefined);
  if (cards.has(game)) return actCards(state as CardState,id,action as CardAction,now,random);
  return actParty(state as PartyState,id,action as PartyAction,now,random);
}
export function projectNightGame(game:string, state:unknown, players:string[], id?:string):unknown {
  if (boards.has(game)) return projectBoardGame(state as BoardState,id ? players.indexOf(id) as Seat : undefined);
  if (cards.has(game)) return projectCards(state as CardState,id);
  return projectParty(state as PartyState,id ?? null);
}
export function nightGameFinished(game:string,state:unknown):boolean {
  return boards.has(game) ? (state as BoardState).ended : (state as {phase:string}).phase === 'ended';
}
export function nightGameScores(game:string,state:unknown,players:string[]):Record<string,number> {
  if (boards.has(game)) return Object.fromEntries(players.map((id,i)=>[id,(state as BoardState).scores[i] ?? 0]));
  if (cards.has(game)) return Object.fromEntries((state as CardState).players.map(p=>[p.id,game === 'poker' || game === 'blackjack' ? p.chips : p.score]));
  return (state as PartyState).scores;
}
export function tickNightGame(game:string,state:unknown,now:number):unknown {
  if (!boards.has(game) && !cards.has(game)) {
    const s=state as PartyState;
    return s.deadline !== null && now >= s.deadline ? expireParty(s,now) : state;
  }
  if (game === 'cheat') {
    const s=state as CardState;
    if (s.game === 'cheat' && s.pending && now >= s.pending.deadline) return actCards(s,'__timer',{type:'timeout'},now,random);
  }
  return state;
}
export function nightDeadline(game:string,state:unknown):number|null {
  if (!state) return null;
  if (!boards.has(game) && !cards.has(game)) return (state as PartyState).deadline;
  const s=state as CardState;
  return game === 'cheat' && s.game === 'cheat' ? s.pending?.deadline ?? null : null;
}
