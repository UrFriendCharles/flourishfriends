import { BuntingMark } from "../components/BuntingMark";
import { SiteFooter } from "../components/SiteFooter";

interface Props {
  hasSavedGame: boolean;
  threeCities?: boolean;
  onStart: () => void;
  onContinue: () => void;
  onHostTv: () => void;
  onHeadToHead: () => void;
  onJoinRoom: () => void;
  onHighScores: () => void;
  onHowToPlay: () => void;
  onAbout: () => void;
  /** back to the platform picker (Flag Game / 0.5% Club) */
  onSwitchGame: () => void;
}

export function HomeScreen({
  hasSavedGame,
  threeCities,
  onStart,
  onContinue,
  onHostTv,
  onHeadToHead,
  onJoinRoom,
  onHighScores,
  onHowToPlay,
  onAbout,
  onSwitchGame,
}: Props) {
  return (
    <div className="mx-auto flex min-h-dvh max-w-md flex-col px-6 py-10">
      <button
        onClick={onSwitchGame}
        className="mb-2 self-start text-sm font-bold text-slate-400 transition active:scale-95"
      >
        ← All games
      </button>
      <div className="flex flex-1 flex-col items-center justify-center gap-8">
        <div className="text-center animate-pop-in">
          <div className="mb-2 flex justify-center">
            <BuntingMark size={96} />
          </div>
          <h1 className="text-4xl font-black leading-tight">
            Flourish Friends
            <span className="mt-1 block bg-gradient-to-r from-sky-300 via-violet-300 to-rose-300 bg-clip-text text-transparent">
              {threeCities ? "Three Cities" : "Flag Quiz"}
            </span>
          </h1>
          <p className="mt-3 text-sm text-slate-400">
            {threeCities ? "Three cities, all at once. Guess their state. Play solo or with friends." : "Guess the country. Beat your friends. Learn the world."}
          </p>
        </div>

        <div className="flex w-full flex-col gap-3">
          <button
            onClick={onStart}
            className="w-full rounded-2xl bg-gradient-to-r from-sky-500 to-violet-500 px-6 py-4 text-lg font-bold shadow-lg shadow-sky-500/25 transition active:scale-95"
          >
            🎮 Start Game
          </button>
          {hasSavedGame && (
            <button
              onClick={onContinue}
              className="w-full rounded-2xl border border-green-400/50 bg-green-500/15 px-6 py-3.5 font-bold text-green-200 transition active:scale-95"
            >
              ▶️ Continue Game
            </button>
          )}
          <button
            onClick={onHeadToHead}
            className="w-full rounded-2xl border border-rose-400/50 bg-rose-500/15 px-6 py-3.5 font-bold text-rose-200 transition active:scale-95"
          >
            ⚔️ Head to Head
            <span className="block text-xs font-semibold text-rose-200/70">
              Challenge a friend — send them a link
            </span>
          </button>
          <div className="flex gap-3">
            <button
              onClick={onHostTv}
              className="flex-1 rounded-2xl border border-violet-400/40 bg-violet-500/15 px-4 py-3.5 font-bold text-violet-200 transition active:scale-95"
            >
              📺 Host TV Game
            </button>
            <button
              onClick={onJoinRoom}
              className="flex-1 rounded-2xl border border-violet-400/40 bg-violet-500/15 px-4 py-3.5 font-bold text-violet-200 transition active:scale-95"
            >
              📱 Join Game
            </button>
          </div>
          <button
            onClick={onHighScores}
            className="w-full rounded-2xl border border-white/15 bg-white/5 px-6 py-3.5 font-bold transition active:scale-95"
          >
            🏆 High Scores
          </button>
          <button
            onClick={onHowToPlay}
            className="w-full rounded-2xl border border-white/15 bg-white/5 px-6 py-3.5 font-bold transition active:scale-95"
          >
            ❓ How to Play
          </button>
          <button
            onClick={onAbout}
            className="w-full rounded-2xl border border-white/15 bg-white/5 px-6 py-3.5 font-bold transition active:scale-95"
          >
            📖 About this game
          </button>
        </div>
      </div>

      <SiteFooter />
    </div>
  );
}
