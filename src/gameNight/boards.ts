/** Original, dependency-free game rules. The room service owns state and identity selection. */
export type BoardGame = 'tic-tac-toe' | 'ultimate-tic-tac-toe' | 'four-in-a-row' | 'who-is-it';
export type Seat = 0 | 1;
export type Cell = Seat | null;
export type CharacterAttribute = 'hair' | 'glasses' | 'hat' | 'shirt';
export interface Character { id: number; name: string; hair: string; glasses: boolean; hat: boolean; shirt: string }
// These structured attributes are also the rendering source of truth. No downloaded artwork.
export const CHARACTERS: Character[] = Array.from({length: 24}, (_, id) => ({
  id, name: ['Alex','Blair','Casey','Devon','Ellis','Frankie','Gray','Harper','Indigo','Jules','Kai','Logan','Morgan','Noel','Oakley','Parker','Quinn','Remy','Sage','Taylor','Uma','Val','Wren','Zion'][id],
  hair: ['brown','black','gold'][id % 3], glasses: Math.floor(id / 3) % 2 === 1,
  hat: Math.floor(id / 6) % 2 === 1, shirt: ['blue','coral'][Math.floor(id / 12)],
}));
export interface BoardState {
  game: BoardGame; cells: Cell[][]; local: (Seat | 'draw' | null)[]; forced: number | null;
  turn: Seat; starter: Seat; round: number; scores: [number, number]; target: number;
  roundResult: Seat | 'draw' | null; winner: Seat | null; ended: boolean;
  identities: [number, number] | null;
  questions: {player: Seat; attribute: CharacterAttribute; value: string | boolean; answer: boolean}[];
}
export type BoardAction = {type:'place'; cell:number; board?:number} | {type:'question';attribute:CharacterAttribute;value:string|boolean} | {type:'guess';character:number} | {type:'next-round'} | {type:'resign'};
const LINES = [[0,1,2],[3,4,5],[6,7,8],[0,3,6],[1,4,7],[2,5,8],[0,4,8],[2,4,6]];
export function lineWinner(cells: readonly (Seat | 'draw' | null)[]): Seat | null {
  for (const [a,b,c] of LINES) if ((cells[a] === 0 || cells[a] === 1) && cells[a] === cells[b] && cells[b] === cells[c]) return cells[a] as Seat;
  return null;
}
/** Upgrade an old completed Ultimate draw without changing the board or scores. */
export function recoverBoardGame(state:BoardState):BoardState {
  if(!state || state.game!=='ultimate-tic-tac-toe' || state.roundResult!=='draw' || state.ended || state.winner!==null) return state;
  if(!Array.isArray(state.local) || state.local.length!==9 || !Array.isArray(state.cells) || state.cells.length!==9 || lineWinner(state.local)!==null) return state;
  const closed=state.local.every((owner,i)=>{
    const cells=state.cells[i];
    if(!Array.isArray(cells) || cells.length!==9 || cells.some(c=>c!==null&&c!==0&&c!==1)) return false;
    return owner==='draw' ? cells.every(c=>c!==null)&&lineWinner(cells)===null : (owner===0||owner===1)&&lineWinner(cells)===owner;
  });
  return closed ? {...state,ended:true} : state;
}
export function createBoardGame(game: BoardGame, options: {bestOf?:1|3|5;identities?:[number,number]} = {}): BoardState {
  if (!['tic-tac-toe','ultimate-tic-tac-toe','four-in-a-row','who-is-it'].includes(game)) throw Error('Unknown board game');
  if (game === 'who-is-it' && !options.identities) throw Error('Server must supply private identities');
  const ids = options.identities ?? [0,23];
  if (!Array.isArray(ids) || ids.length !== 2 || ids.some(id => !Number.isInteger(id) || id < 0 || id >= 24)) throw Error('Invalid identity');
  const bestOf = options.bestOf ?? 1;
  if (![1,3,5].includes(bestOf)) throw Error('Invalid series length');
  return {game,cells:Array.from({length:game === 'ultimate-tic-tac-toe' ? 9 : 1},()=>Array<Cell>(game === 'four-in-a-row' ? 42 : 9).fill(null)),local:Array(game === 'ultimate-tic-tac-toe' ? 9 : 1).fill(null),forced:null,turn:0,starter:0,round:1,scores:[0,0],target:game === 'four-in-a-row' || game === 'who-is-it' ? 2 : (bestOf+1)/2,roundResult:null,winner:null,ended:false,identities:game === 'who-is-it' ? [...ids] : null,questions:[]};
}
function finish(state: BoardState, result: Seat | 'draw') {
  state.roundResult = result;
  if (result === 'draw' && state.game === 'ultimate-tic-tac-toe') state.ended = true;
  if (result !== 'draw') { state.scores[result]++; if (state.scores[result] >= state.target) {state.winner=result;state.ended=true;} }
}
function fourWinner(cells:Cell[], at:number):Seat | null {
  const player=cells[at]; if(player===null) return null;
  const row=Math.floor(at/7), col=at%7;
  for(const [dr,dc] of [[1,0],[0,1],[1,1],[1,-1]]) {
    let count=1;
    for(const direction of [-1,1]) for(let step=1;step<4;step++) {
      const r=row+dr*step*direction,c=col+dc*step*direction;
      if(r<0 || r>=6 || c<0 || c>=7 || cells[r*7+c]!==player) break;
      count++;
    }
    if(count>=4) return player;
  }
  return null;
}
export function legalBoardMoves(s:BoardState):{board:number;cell:number}[] {
  if(s.ended || s.roundResult!==null || s.game==='who-is-it') return [];
  if(s.game==='four-in-a-row') return Array.from({length:7},(_,cell)=>({board:0,cell})).filter(m=>s.cells[0][m.cell]===null);
  return s.cells.flatMap((cells,board)=>s.local[board]!==null || (s.forced!==null && s.forced!==board) ? [] : cells.flatMap((v,cell)=>v===null ? [{board,cell}] : []));
}
export function moveBoardGame(original:BoardState, player:Seat, action:BoardAction, nextIdentities?:[number,number]):BoardState {
  original=recoverBoardGame(original);
  if(player!==0 && player!==1) throw Error('Invalid player');
  if(original.ended) throw Error('Match has ended');
  const s=structuredClone(original);
  if(action.type==='resign') {s.ended=true;s.winner=player===0?1:0;return s;}
  if(action.type==='next-round') {
    if(s.roundResult===null) throw Error('Round is still active');
    // Randomness is supplied only by the authoritative room, never from a client action.
    const fresh=createBoardGame(s.game,{identities:nextIdentities});
    return {...fresh,target:s.target,scores:s.scores,round:s.round+1,starter:s.starter===0?1:0,turn:s.starter===0?1:0};
  }
  if(s.roundResult!==null || s.turn!==player) throw Error('Not your turn');
  const other:Seat=player===0?1:0;
  if(s.game==='who-is-it') {
    if(action.type==='guess') {
      if(!Number.isInteger(action.character) || !CHARACTERS[action.character]) throw Error('Invalid character');
      finish(s,action.character===s.identities![other] ? player : other);
    } else if(action.type==='question') {
      if(!['hair','glasses','hat','shirt'].includes(action.attribute)) throw Error('Invalid attribute');
      const values=CHARACTERS.map(c=>c[action.attribute]);
      if(!values.includes(action.value)) throw Error('Invalid attribute value');
      s.questions.push({player,attribute:action.attribute,value:action.value,answer:CHARACTERS[s.identities![other]][action.attribute]===action.value});
      s.turn=other;
    } else throw Error('Expected a question or final guess');
    return s;
  }
  if(action.type!=='place') throw Error('Expected a board move');
  const board=action.board ?? 0;
  if(!Number.isInteger(board) || !Number.isInteger(action.cell) || !legalBoardMoves(s).some(m=>m.board===board && m.cell===action.cell)) throw Error('Illegal move');
  let cell=action.cell;
  if(s.game==='four-in-a-row') while(cell+7<42 && s.cells[0][cell+7]===null) cell+=7;
  s.cells[board][cell]=player;
  const winner=s.game==='four-in-a-row' ? fourWinner(s.cells[0],cell) : lineWinner(s.cells[board]);
  if(winner!==null) s.local[board]=winner;
  else if(s.cells[board].every(c=>c!==null)) s.local[board]='draw';
  if(s.game==='ultimate-tic-tac-toe') {
    const global=lineWinner(s.local);
    if(global!==null) finish(s,global);
    else if(s.local.every(c=>c!==null)) finish(s,'draw');
    s.forced=s.local[cell]===null ? cell : null;
  } else if(winner!==null) finish(s,winner);
  else if(s.local[0]==='draw') finish(s,'draw');
  s.turn=other;
  return s;
}
export function projectBoardGame(state:BoardState, player?:Seat) {
  state=recoverBoardGame(state);
  const {identities,...publicState}=structuredClone(state);
  return {...publicState,ownIdentity:player===0 || player===1 ? identities?.[player] ?? null : null,legalMoves:legalBoardMoves(state)};
}

/** Server-side helper. Rejection sampling keeps all 24 characters equally likely. */
export function randomBoardIdentities():[number,number] {
  const sample=()=> {const value=new Uint8Array(1);do {crypto.getRandomValues(value);} while(value[0]>=240);return value[0]%24;};
  return [sample(),sample()];
}
