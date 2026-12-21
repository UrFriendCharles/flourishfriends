import { useState } from "react";
import type { AnswerStyle, Collection, Continent, Difficulty, GameMode, GameSettings } from "../types";
import { DEFAULT_SETTINGS } from "../logic/gameReducer";
import { loadSettings, saveSettings } from "../storage/localStore";

const CONTINENTS: Continent[] = [
  "Africa",
  "Asia",
  "Europe",
  "North America",
  "South America",
  "Oceania",
];

interface Props {
  onStart: (settings: GameSettings) => void;
  onBack: () => void;
  /** TV-room setup: multiple choice + classic only, no hints/lifelines */
  tv?: boolean;
  /** Head to head (implies tv rules): asks for your name, then onStartHeadToHead */
  headToHead?: boolean;
  onStartHeadToHead?: (settings: GameSettings, name: string) => void;
  notice?: string | null;
}

const H2H_NAME_KEY = "ffq:h2hName";

function loadH2hName(): string {
  try {
    return localStorage.getItem(H2H_NAME_KEY) ?? "";
  } catch {
    return "";
  }
}

function Chip({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      onClick={onClick}
      className={`rounded-full border px-4 py-2 text-sm font-bold transition active:scale-95 ${
        active
          ? "border-sky-300 bg-sky-500/25 text-white"
          : "border-white/15 bg-white/5 text-slate-300"
      }`}
    >
      {children}
    </button>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div>
      <div className="mb-2 text-xs font-bold uppercase tracking-wider text-slate-400">{title}</div>
      <div className="flex flex-wrap gap-2">{children}</div>
    </div>
  );
}

export function GameSetup({ onStart, onBack, tv, headToHead, onStartHeadToHead, notice }: Props) {
  const [name, setName] = useState(loadH2hName);
  const [creating, setCreating] = useState(false);
  const [settings, setSettings] = useState<GameSettings>(
    // merge so settings saved before newer options existed still get defaults
    () => ({ ...DEFAULT_SETTINGS, ...loadSettings() })
  );
  const [customCount, setCustomCount] = useState(false);

  const set = <K extends keyof GameSettings>(key: K, value: GameSettings[K]) =>
    setSettings((s) => ({ ...s, [key]: value }));

  // capitals & everything are multiple-choice classic (hints/typed are flag-centric);
  // shapes is multiple-choice with hints always on (forced learning for point decay)
  const isCapitals =
    settings.collection === "usCapitals" || settings.collection === "worldCapitals";
  const isCities = settings.collection === "usCities";
  const isEverything = settings.collection === "everything";
  const isShapes = settings.collection === "worldShapes";
  const forced = tv || isCapitals || isEverything || isShapes || isCities;

  const toggleContinent = (c: Continent) =>
    set(
      "continents",
      settings.continents.includes(c)
        ? settings.continents.filter((x) => x !== c)
        : [...settings.continents, c]
    );

  const start = () => {
    const clean: GameSettings = {
      ...settings,
      questionCount: Math.max(3, Math.min(50, settings.questionCount)),
    };
    saveSettings(clean); // saved before overrides so local-game prefs survive
    const capitalsOverride: Partial<GameSettings> =
      isCapitals || isEverything
        ? { answerStyle: "choices", mode: "classic", hintsEnabled: false }
        : {};
    // shapes: multiple choice + learning so the hints cost points
    const shapesOverride: Partial<GameSettings> =
      isShapes ? { answerStyle: "choices", mode: "learning", hintsEnabled: true } : {};
    // TV rooms keep their own hints toggle (penalized hints on phones); other
    // helps are off, and scoring is classic multiple-choice.
    const tvOverride: Partial<GameSettings> = tv
      ? { answerStyle: "choices", mode: "classic", lifelinesEnabled: false }
      : {};
    const final = { ...clean, ...capitalsOverride, ...shapesOverride, ...tvOverride,
      ...(isCities ? { answerStyle: "choices" as const, mode: "classic" as const, hintsEnabled: false, hintGuessRound: false } : {}),
    };
    if (headToHead && onStartHeadToHead) {
      const trimmed = name.trim().slice(0, 20);
      if (!trimmed || creating) return;
      try {
        localStorage.setItem(H2H_NAME_KEY, trimmed);
      } catch {
        // private mode — just don't remember it
      }
      setCreating(true);
      // no host to run a guessing round, and no TV — keep it quick
      Promise.resolve(
        onStartHeadToHead({ ...final, headToHead: true, hintGuessRound: false }, trimmed)
      ).finally(() => setCreating(false));
      return;
    }
    onStart(final);
  };

  return (
    <div className="mx-auto flex min-h-dvh max-w-md flex-col gap-5 px-6 py-8">
      <div className="flex items-center gap-3">
        <button onClick={onBack} className="rounded-full bg-white/10 px-3 py-1.5 text-sm font-bold">
          ←
        </button>
        <h2 className="text-2xl font-black">
          {headToHead ? "⚔️ Head to Head" : tv ? "📺 TV Game Setup" : "Game Setup"}
        </h2>
      </div>
      {headToHead ? (
        <>
          <p className="-mt-2 text-xs text-slate-400">
            Pick the rules, then send your friend a link. You both get the same questions at the same
            time on your own phones — fastest right answer wins!
          </p>
          <div>
            <div className="mb-2 text-xs font-bold uppercase tracking-wider text-slate-400">
              Your Name
            </div>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              maxLength={20}
              placeholder="Type your name"
              className="w-full rounded-xl border border-white/15 bg-white/5 px-4 py-3 font-bold outline-none focus:border-sky-300"
            />
          </div>
        </>
      ) : (
        tv && (
          <p className="-mt-2 text-xs text-slate-400">
            Everyone answers on their own phone — multiple choice, classic scoring.
          </p>
        )
      )}

      <Section title="Quiz Pack">
        {(
          [
            ["world", "🌍 World Flags"],
            ["usStates", "🇺🇸 US States"],
            ["usCities", "🏙️ Three Cities"],
            ["usCapitals", "🏛️ State Capitals"],
            ["worldCapitals", "🌆 World Capitals"],
            ["worldShapes", "🗺️ Guess the Country"],
            ["everything", "🌐 Everything"],
          ] as [Collection, string][]
        ).map(([collection, label]) => (
          <Chip
            key={collection}
            active={settings.collection === collection}
            onClick={() => set("collection", collection)}
          >
            {label}
          </Chip>
        ))}
      </Section>
      {isCities && <p className="-mt-3 text-xs text-slate-400">Three cities, all shown at once. Guess their US state. No state capitals; 150 combinations across all 50 states. Difficulty changes the wrong answers.</p>}
      {settings.collection === "usCapitals" && (
        <p className="-mt-3 text-xs text-slate-400">
          Guess the capital from the state's shape. Easy names the state — Medium and Hard show
          only the silhouette, and Hard mixes in trick cities like Seattle and New Orleans!
        </p>
      )}
      {settings.collection === "worldCapitals" && (
        <p className="-mt-3 text-xs text-slate-400">
          Guess each country's capital from its flag. Easy names the country — Medium and Hard show
          only the flag, and Hard mixes in tricky same-region cities!
        </p>
      )}
      {isShapes && (
        <p className="-mt-3 text-xs text-slate-400">
          Name the country from its map outline. Stuck? Spend a hint — how they say hello, the
          capital, the language or the continent — but each hint lowers the points. Nail it from the
          shape alone for the full 100!
        </p>
      )}
      {isEverything && (
        <p className="-mt-3 text-xs text-slate-400">
          The ultimate mix — every question is pulled at random from all four packs: world flags, US
          state flags, state capitals, and world capitals. Each question tells you what it's asking.
        </p>
      )}

      {!forced && (
        <Section title="Answers">
          {(
            [
              ["choices", "🔘 Multiple Choice"],
              ["typed", "⌨️ Type It In"],
            ] as [AnswerStyle, string][]
          ).map(([style, label]) => (
            <Chip
              key={style}
              active={settings.answerStyle === style}
              onClick={() => set("answerStyle", style)}
            >
              {label}
            </Chip>
          ))}
        </Section>
      )}
      {!forced && settings.answerStyle === "typed" && (
        <p className="-mt-3 text-xs text-slate-400">
          Spell the name yourself — small typos are forgiven. Lifelines are off in this style.
        </p>
      )}

      {!forced && (
        <Section title="Game Mode">
          {(
            [
              ["classic", "🎯 Classic"],
              ["learning", "📚 Learning"],
            ] as [GameMode, string][]
          ).map(([mode, label]) => (
            <Chip key={mode} active={settings.mode === mode} onClick={() => set("mode", mode)}>
              {label}
            </Chip>
          ))}
        </Section>
      )}
      {!forced && settings.mode === "learning" && (
        <p className="-mt-3 text-xs text-slate-400">
          Reveal hints as you play — each hint lowers the points for that question.
        </p>
      )}

      <Section title="Difficulty">
        {(["easy", "medium", "hard"] as Difficulty[]).map((d) => (
          <Chip key={d} active={settings.difficulty === d} onClick={() => set("difficulty", d)}>
            {d === "easy" ? "😊 Easy" : d === "medium" ? "🤔 Medium" : "🔥 Hard"}
          </Chip>
        ))}
      </Section>

      <Section title="Questions">
        {[10, 15, 25].map((n) => (
          <Chip
            key={n}
            active={!customCount && settings.questionCount === n}
            onClick={() => {
              setCustomCount(false);
              set("questionCount", n);
            }}
          >
            {n}
          </Chip>
        ))}
        <Chip active={customCount} onClick={() => setCustomCount(true)}>
          Custom
        </Chip>
        {customCount && (
          <input
            type="number"
            min={3}
            max={50}
            value={settings.questionCount}
            onChange={(e) => set("questionCount", Number(e.target.value) || 10)}
            className="w-20 rounded-full border border-sky-300 bg-white/5 px-3 py-1.5 text-center text-sm font-bold outline-none"
          />
        )}
      </Section>

      <Section title="Timer">
        <Chip active={settings.timerSeconds === null} onClick={() => set("timerSeconds", null)}>
          Off
        </Chip>
        {[10, 15, 30].map((s) => (
          <Chip
            key={s}
            active={settings.timerSeconds === s}
            onClick={() => set("timerSeconds", s)}
          >
            {s}s
          </Chip>
        ))}
      </Section>

      <Section title="Extras">
        {!forced && (
          <Chip active={settings.hintsEnabled} onClick={() => set("hintsEnabled", !settings.hintsEnabled)}>
            💡 Hints {settings.hintsEnabled ? "On" : "Off"}
          </Chip>
        )}
        {!tv && (settings.answerStyle === "choices" || isCapitals || isEverything || isShapes) && (
          <Chip
            active={settings.lifelinesEnabled}
            onClick={() => set("lifelinesEnabled", !settings.lifelinesEnabled)}
          >
            ⭐ Lifelines {settings.lifelinesEnabled ? "On" : "Off"}
          </Chip>
        )}
        <Chip
          active={settings.speedBonusEnabled}
          onClick={() => set("speedBonusEnabled", !settings.speedBonusEnabled)}
        >
          ⚡ Speed Bonus {settings.speedBonusEnabled ? "On" : "Off"}
        </Chip>
        {tv && !isCities && (
          <Chip active={settings.hintsEnabled} onClick={() => set("hintsEnabled", !settings.hintsEnabled)}>
            💡 Hints {settings.hintsEnabled ? "On" : "Off"}
          </Chip>
        )}
        {tv && !isCities && !headToHead && settings.hintsEnabled && (
          <Chip
            active={settings.hintGuessRound !== false}
            onClick={() => set("hintGuessRound", settings.hintGuessRound === false)}
          >
            🎲 Hint-Guess Round {settings.hintGuessRound !== false ? "On" : "Off"}
          </Chip>
        )}
      </Section>
      {tv && !isCities && settings.hintsEnabled && (
        <p className="-mt-3 text-xs text-slate-400">
          Players can reveal up to 4 hints per question on their own phone — each costs points
          (−5 / −10 / −15 / −20).{" "}
          {!headToHead &&
            settings.hintGuessRound !== false &&
            "At the end, everyone guesses who leaned on hints the most for bonus points."}
        </p>
      )}

      {(settings.collection === "world" || isShapes) && (
        <Section title="Continents (all if none picked)">
          {CONTINENTS.map((c) => (
            <Chip key={c} active={settings.continents.includes(c)} onClick={() => toggleContinent(c)}>
              {c}
            </Chip>
          ))}
        </Section>
      )}

      <div className="mt-auto pt-2">
        {notice && (
          <p className="mb-2 rounded-xl border border-rose-400/40 bg-rose-500/10 px-3 py-2 text-sm font-semibold text-rose-200">
            {notice}
          </p>
        )}
        <button
          onClick={start}
          disabled={headToHead && (!name.trim() || creating)}
          className="w-full rounded-2xl bg-gradient-to-r from-sky-500 to-violet-500 px-6 py-4 text-lg font-bold shadow-lg shadow-sky-500/25 transition active:scale-95 disabled:opacity-40"
        >
          {headToHead
            ? creating
              ? "Creating…"
              : name.trim()
                ? "Create Challenge ⚔️"
                : "Type your name first"
            : tv
              ? "Create Room 📺"
              : "Let's Play! 🚀"}
        </button>
      </div>
    </div>
  );
}
