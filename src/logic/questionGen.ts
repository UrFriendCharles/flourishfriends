import type { Collection, Continent, Country, Difficulty, Question } from "../types";
import {
  collectionEntries,
  countries,
  countryById,
  countryShapeUrl,
  flagUrl,
  stateShapeUrl,
  usStates,
} from "../data/countries";
import cityBank from "../data/threeCities.json";
import { CAPITAL_TRAPS } from "../data/capitalTraps";
import { greetingFor } from "../data/greetings";
import { capitalHintText, postalCode, stateFacts } from "../data/placeFacts";
import { MAX_ROOM_HINTS } from "./scoring";

/** A single-pack question type (everything mode mixes these). */
type SubCollection = Exclude<Collection, "everything">;

function shuffle<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function poolForDifficulty(
  dataset: Country[],
  difficulty: Difficulty,
  continents: Continent[]
): Country[] {
  let pool: Country[];
  if (difficulty === "easy") {
    pool = dataset.filter((c) => c.difficulty === "easy");
  } else if (difficulty === "medium") {
    pool = dataset.filter((c) => c.difficulty !== "hard");
  } else {
    // hard: medium + hard, weighted toward hard at pick time
    pool = dataset.filter((c) => c.difficulty !== "easy");
  }
  if (continents.length > 0) {
    const filtered = pool.filter((c) => continents.includes(c.continent));
    // fall back to the unfiltered pool if the continent filter leaves too few
    if (filtered.length >= 4) pool = filtered;
  }
  return pool;
}

function pickCorrectCountries(pool: Country[], count: number, difficulty: Difficulty): Country[] {
  // In hard games, bias selection toward hard-rated flags
  const weighted =
    difficulty === "hard"
      ? [...pool, ...pool.filter((c) => c.difficulty === "hard")]
      : pool;
  const picked: Country[] = [];
  const usedIds = new Set<string>();
  for (const c of shuffle(weighted)) {
    if (usedIds.has(c.id)) continue;
    usedIds.add(c.id);
    picked.push(c);
    if (picked.length >= count) break;
  }
  return picked;
}

function pickDistractors(dataset: Country[], correct: Country, difficulty: Difficulty): string[] {
  const chosen: string[] = [];
  const taken = new Set<string>([correct.country]);
  const byName = new Map(dataset.map((c) => [c.country, c]));

  const addFrom = (candidates: Country[]) => {
    for (const c of shuffle(candidates)) {
      if (chosen.length >= 3) return;
      if (taken.has(c.country)) continue;
      taken.add(c.country);
      chosen.push(c.country);
    }
  };

  if (difficulty === "hard") {
    // Prefer explicitly confusable flags, then same region, then same continent
    const confusable = correct.confusableWith
      .map((name) => byName.get(name))
      .filter((c): c is Country => !!c);
    addFrom(confusable);
    addFrom(dataset.filter((c) => c.region === correct.region));
    addFrom(dataset.filter((c) => c.continent === correct.continent));
  } else if (difficulty === "medium") {
    // Same continent, favoring same region
    addFrom(dataset.filter((c) => c.region === correct.region));
    addFrom(dataset.filter((c) => c.continent === correct.continent));
  } else {
    // Easy: prefer visually/geographically distant entries
    addFrom(dataset.filter((c) => c.continent !== correct.continent));
    addFrom(dataset.filter((c) => c.region !== correct.region));
  }
  // Backstop: anything left
  addFrom(dataset);
  return chosen;
}

/**
 * Wrong answers for a capital question (state or country). Hard mode leads with
 * the place's own famous non-capital cities (Seattle for Washington…), then
 * nearby capitals; medium stays in-region; easy pulls far-away capitals.
 * CAPITAL_TRAPS only has entries for US states, so countries just fall through
 * to region/continent capitals.
 */
function pickCapitalDistractors(
  dataset: Country[],
  correct: Country,
  difficulty: Difficulty
): string[] {
  const chosen: string[] = [];
  const taken = new Set<string>([correct.capital]);
  const addNames = (candidates: string[]) => {
    for (const name of shuffle(candidates)) {
      if (chosen.length >= 3) return;
      if (taken.has(name)) continue;
      taken.add(name);
      chosen.push(name);
    }
  };
  const capitalsOf = (states: Country[]) =>
    states.filter((s) => s.id !== correct.id).map((s) => s.capital);

  if (difficulty === "hard") {
    addNames((CAPITAL_TRAPS[correct.id] ?? []).slice(0, 2)); // max 2 traps, keep 1 real capital
    addNames(capitalsOf(dataset.filter((s) => s.region === correct.region)));
    addNames(capitalsOf(dataset.filter((s) => s.continent === correct.continent)));
  } else if (difficulty === "medium") {
    addNames(capitalsOf(dataset.filter((s) => s.region === correct.region)));
    addNames(capitalsOf(dataset.filter((s) => s.continent === correct.continent)));
  } else {
    addNames(capitalsOf(dataset.filter((s) => s.region !== correct.region)));
  }
  addNames(capitalsOf(dataset));
  return chosen;
}

/**
 * Build one question. `sub` is the single-pack type. `mixed` is true inside
 * everything mode, where flag questions get an explicit prompt so players know
 * whether they're being asked for a country or a US state.
 */
function buildQuestion(
  dataset: Country[],
  country: Country,
  difficulty: Difficulty,
  idPrefix: string,
  i: number,
  sub: SubCollection,
  mixed: boolean
): Question {
  const id = `${idPrefix}-${i}-${country.id}`;
  const named = difficulty === "easy"; // easy names the place; harder hides it

  if (sub === "usCapitals") {
    return {
      id,
      countryId: country.id,
      flagImage: stateShapeUrl(country),
      correctAnswer: country.capital,
      choices: shuffle([country.capital, ...pickCapitalDistractors(dataset, country, difficulty)]),
      kind: "capital",
      silhouette: true,
      prompt: named
        ? `What's the capital of ${country.country}?`
        : "What's the capital of this state?",
    };
  }

  if (sub === "worldCapitals") {
    return {
      id,
      countryId: country.id,
      flagImage: flagUrl(country),
      correctAnswer: country.capital,
      choices: shuffle([country.capital, ...pickCapitalDistractors(dataset, country, difficulty)]),
      kind: "capital",
      prompt: named
        ? `What's the capital of ${country.country}?`
        : "What's the capital of this country?",
    };
  }

  if (sub === "worldShapes") {
    return {
      id,
      countryId: country.id,
      flagImage: countryShapeUrl(country),
      correctAnswer: country.country,
      choices: shuffle([country.country, ...pickDistractors(dataset, country, difficulty)]),
      kind: "shape",
      silhouette: true,
      prompt: "Which country is this?",
    };
  }

  // flag question (world or usStates)
  const isState = sub === "usStates";
  return {
    id,
    countryId: country.id,
    flagImage: flagUrl(country),
    correctAnswer: country.country,
    choices: shuffle([country.country, ...pickDistractors(dataset, country, difficulty)]),
    prompt: mixed
      ? isState
        ? "Which US state is this?"
        : "Which country is this?"
      : undefined,
  };
}

/**
 * Everything mode: draw questions from all four packs (world flags, state
 * flags, state capitals, world capitals). We avoid repeating a place until
 * every place has been used once, then allow the same place in a different
 * pack (e.g. France's flag and France's capital) to fill the count.
 */
function generateEverything(
  count: number,
  difficulty: Difficulty,
  exclude: Set<string> = new Set(),
  idPrefix = "q"
): Question[] {
  type Spec = { dataset: Country[]; country: Country; sub: SubCollection };
  const specs: Spec[] = [];
  const worldPool = poolForDifficulty(countries, difficulty, []);
  for (const c of worldPool) {
    if (exclude.has(c.id)) continue;
    specs.push({ dataset: countries, country: c, sub: "world" });
    specs.push({ dataset: countries, country: c, sub: "worldCapitals" });
  }
  for (const s of usStates) {
    if (exclude.has(s.id)) continue;
    specs.push({ dataset: usStates, country: s, sub: "usStates" });
    specs.push({ dataset: usStates, country: s, sub: "usCapitals" });
  }

  const shuffled = shuffle(specs);
  const picked: Spec[] = [];
  const usedCountry = new Set<string>();
  const usedKey = new Set<string>();
  const key = (s: Spec) => `${s.sub}:${s.country.id}`;
  // pass 1: unique place
  for (const s of shuffled) {
    if (picked.length >= count) break;
    if (usedCountry.has(s.country.id)) continue;
    usedCountry.add(s.country.id);
    usedKey.add(key(s));
    picked.push(s);
  }
  // pass 2: allow a place in a second pack to top up the count
  for (const s of shuffled) {
    if (picked.length >= count) break;
    if (usedKey.has(key(s))) continue;
    usedKey.add(key(s));
    picked.push(s);
  }

  return shuffle(picked).map((s, i) =>
    buildQuestion(s.dataset, s.country, difficulty, idPrefix, i, s.sub, true)
  );
}

/** Shuffle each state once before allowing another set for that state. */
function generateCityQuestions(count: number, difficulty: Difficulty, exclude = new Set<string>(), prefix = "q"): Question[] {
  const groups = shuffle(usStates.filter(s => !exclude.has(s.id))).map(state => ({
    state, sets: shuffle(cityBank.filter(q => q.state === state.country)),
  }));
  const questions: Question[] = [];
  for (let round = 0; round < 3; round++) {
    for (const { state, sets } of groups) {
      const entry = sets[round];
      if (!entry || questions.length >= count) continue;
      questions.push({
        id: `${prefix}-${entry.id}`, countryId: state.id, flagImage: "",
        kind: "cities", cities: entry.cities as [string, string, string],
        prompt: "Three cities. Which US state?", correctAnswer: state.country,
        choices: shuffle([state.country, ...pickDistractors(usStates, state, difficulty)]),
        hints: [],
      });
    }
  }
  return questions;
}

export function generateQuestions(
  count: number,
  difficulty: Difficulty,
  continents: Continent[],
  collection: Collection
): Question[] {
  if (collection === "usCities") return generateCityQuestions(count, difficulty);
  if (collection === "everything") return generateEverything(count, difficulty);
  const dataset = collectionEntries(collection);
  // capitals difficulty comes from naming + distractors, not which states appear
  const pool =
    collection === "usCapitals"
      ? dataset
      : poolForDifficulty(
          dataset,
          difficulty,
          collection === "world" || collection === "worldShapes" ? continents : []
        );
  const correctCountries = pickCorrectCountries(pool, count, difficulty);
  return correctCountries.map((c, i) =>
    buildQuestion(dataset, c, difficulty, "q", i, collection, false)
  );
}

/** Replace the answer / place name with a neutral phrase so a hint can't spell it out. */
function maskAnswer(text: string, names: string[]): string {
  let out = text;
  for (const name of [...names].sort((a, b) => b.length - a.length)) {
    if (!name) continue;
    const safe = name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    // whole words only, so "Mongolian" isn't mangled into "this placen"
    out = out
      .replace(new RegExp(`\\b${safe}'s\\b`, "gi"), "its")
      .replace(new RegExp(`\\b${safe}\\b`, "gi"), "this place");
  }
  return out;
}

/** Up to 3 answer-masked hint lines for a room question (baked on the host). */
function roomHints(country: Country, kind: Question["kind"], correctAnswer: string): string[] {
  const isState = country.id.startsWith("state-");
  const mask = (t: string) => maskAnswer(t, [country.country, correctAnswer]);
  if (!isState && kind !== "capital") {
    // Guess the Flag / Guess the Country: vaguest first, capital last (biggest giveaway)
    return [
      `🌍 Continent: ${country.continent}`,
      `👋 They say hello like this: "${greetingFor(country.id) ?? "Hello"}"`,
      mask(`🗣️ Language: ${country.languages.join(", ")}`),
      `🏛️ Capital: ${capitalHintText(country)}`,
    ].slice(0, MAX_ROOM_HINTS);
  }
  if (isState && kind !== "capital") {
    // US state flags: nickname first, postal code last (biggest giveaway)
    return [
      mask(`🏷️ Nickname: "${stateFacts(country.id)?.nickname ?? "—"}"`),
      `🗺️ Region: ${country.region}`,
      `🏛️ Capital: ${capitalHintText(country)}`,
      `📮 Postal code: ${postalCode(country.countryCode)}`,
    ].slice(0, MAX_ROOM_HINTS);
  }
  // capital questions (hints are currently off for these packs)
  const candidates: string[] = [];
  if (!isState) candidates.push(`Continent: ${country.continent}`);
  candidates.push(`Region: ${country.region}`);
  // don't reveal the capital itself (it's the answer) — nudge with its initial
  candidates.push(`The capital begins with "${correctAnswer.charAt(0).toUpperCase()}"`);
  candidates.push(mask(country.flagFact));
  if (country.funFacts[0]) candidates.push(mask(country.funFacts[0]));

  const out: string[] = [];
  const seen = new Set<string>();
  for (const c of candidates) {
    if (out.length >= MAX_ROOM_HINTS) break;
    if (c && !seen.has(c)) {
      seen.add(c);
      out.push(c);
    }
  }
  return out;
}

/** Attach baked hint lines to each question, for TV rooms (host-side only). */
export function withRoomHints(questions: Question[]): Question[] {
  return questions.map((q) => {
    if (q.kind === "cities") return { ...q, hints: [] };
    const country = countryById.get(q.countryId);
    return country ? { ...q, hints: roomHints(country, q.kind, q.correctAnswer) } : q;
  });
}

/** Extra questions for sudden-death tie-breakers, excluding countries already used. */
export function generateTieBreakerQuestions(
  usedCountryIds: Set<string>,
  difficulty: Difficulty,
  continents: Continent[],
  collection: Collection,
  count: number
): Question[] {
  if (collection === "usCities") {
    const remaining = usStates.filter(s => !usedCountryIds.has(s.id));
    return generateCityQuestions(count, difficulty, remaining.length >= count ? usedCountryIds : new Set(), "tb");
  }
  if (collection === "everything") {
    return generateEverything(count, difficulty, usedCountryIds, "tb");
  }
  const dataset = collectionEntries(collection);
  const basePool =
    collection === "usCapitals"
      ? dataset
      : poolForDifficulty(
          dataset,
          difficulty,
          collection === "world" || collection === "worldShapes" ? continents : []
        );
  const pool = basePool.filter((c) => !usedCountryIds.has(c.id));
  const source = pool.length >= count ? pool : basePool;
  const picked = pickCorrectCountries(source, count, difficulty);
  return picked.map((c, i) => buildQuestion(dataset, c, difficulty, "tb", i, collection, false));
}
