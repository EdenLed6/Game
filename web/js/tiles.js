// tiles.js — turns a practice card into something to tap instead of type.
//
//   words   "Watashi wa sensei desu" → word tiles plus a few that don't belong
//   letters "Ohayou"                 → o·ha·yo·u plus a few syllables
//   choice  "Kore", "15"             → pick one of the answers in the same drill
//
// Pure functions (no DOM), so tests/tiles.test.mjs runs them in Node.

import { hasHebrew, romajiKey } from "./japanese.js";

const FAMILIES = [
  ["wa", "wo", "ni", "de", "no"],
  ["desu", "janaidesu", "deshita"],
  ["kore", "sore", "are"],
  ["kono", "sono", "ano"],
];
const ENDINGS = ["masu", "masen", "mashita", "masendeshita"];
const VERB = /^(.+?)(masendeshita|masen|mashita|masu)$/i;

const key = (s) => (hasHebrew(s) || /^\d+$/.test(s) ? s : romajiKey(s) || s.toLowerCase());

export function shuffle(list, rnd = Math.random) {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export function splitWords(answer) {
  const words = String(answer).replace(/[.,!?]+(?=\s|$)/g, "").trim().split(/\s+/);
  // A capital letter would give away the first word. Names keep theirs.
  if (words[1] !== "san") words[0] = words[0].toLowerCase();
  return words;
}

export function syllables(word) {
  return word.toLowerCase().match(
    /(?:tch|cch|ssh|tts|([bcdfgkpstz])\1y?|ch|sh|ts|[bcdfghjklmprstvwyz]y?|ny?)?[aeiou]-?|[a-z'-]/g) || [word];
}

// Words that would make a believable mistake for this one.
function rivals(word) {
  const w = word.toLowerCase();
  const family = FAMILIES.find((f) => f.includes(w));
  if (family) return family.filter((x) => x !== w);
  const verb = VERB.exec(w);
  return verb ? ENDINGS.filter((e) => e !== verb[2]).map((e) => verb[1] + e) : [];
}

function pickOthers(candidates, used, count, rnd) {
  const seen = new Set(used.map(key));
  const out = [];
  for (const c of candidates) {
    if (out.length >= count) break;
    if (!c || seen.has(key(c))) continue;
    seen.add(key(c));
    out.push(c);
  }
  return shuffle(out, rnd);
}

// siblings: all practice cards of the lesson.
// → { mode, tiles, solution, join } or null when only typing makes sense
export function buildTiles(card, siblings, rnd = Math.random) {
  const answer = String(card.answer || "").trim();
  const drill = siblings.filter((c) => c !== card && c.promptLabel === card.promptLabel).map((c) => c.answer);
  const words = splitWords(answer);
  const hebrew = hasHebrew(answer);

  if (words.length > 1) {
    const grammar = hebrew ? [] : shuffle(words.flatMap(rivals), rnd);
    const content = shuffle(
      [...drill, ...siblings.map((c) => c.answer)].filter((a) => hasHebrew(a) === hebrew).flatMap(splitWords)
        .filter((w) => !/^\d/.test(w)), rnd);
    const extra = pickOthers([...grammar.slice(0, 1), ...content], words, words.length > 6 ? 2 : 3, rnd);
    return { mode: "words", tiles: scramble([...words, ...extra], words, rnd), solution: words, join: " " };
  }

  const parts = hebrew || /^\d+$/.test(answer) ? [answer] : syllables(words[0]);
  if (parts.length <= 3) {
    const single = shuffle(drill.filter((a) => !/\s/.test(a.trim())), rnd);
    const extra = pickOthers(single, [answer], 3, rnd);
    if (extra.length >= 2) return { mode: "choice", tiles: shuffle([answer, ...extra], rnd), solution: [answer], join: "" };
  }
  if (parts.length < 2) return null;

  // In a conjugation drill the ending is the point, so keep it whole.
  const verb = /הפכו|מאסו/.test(card.promptLabel) && VERB.exec(words[0]);
  if (verb) {
    const solution = [...syllables(verb[1]), verb[2]];
    return { mode: "letters", tiles: scramble([...solution, ...ENDINGS.filter((e) => e !== verb[2])], solution, rnd), solution, join: "" };
  }
  const others = shuffle(drill.concat(siblings.map((c) => c.answer))
    .filter((a) => !hasHebrew(a) && !/\d/.test(a)).flatMap((a) => splitWords(a).flatMap(syllables)), rnd);
  return { mode: "letters", tiles: scramble([...parts, ...pickOthers(others, parts, 2, rnd)], parts, rnd), solution: parts, join: "" };
}

// Shuffled, but never handed over already solved.
function scramble(tiles, solution, rnd) {
  for (let i = 0; i < 8; i++) {
    const s = shuffle(tiles, rnd);
    if (solution.some((w, k) => s[k] !== w)) return s;
  }
  return [...tiles].reverse();
}

// Which placed tiles belong to the solution in this order. A forgotten word
// must not turn everything after it wrong. (Longest common subsequence.)
export function inPlace(placed, solution) {
  const n = placed.length, m = solution.length;
  const best = Array.from({ length: n + 1 }, () => new Array(m + 1).fill(0));
  for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) {
    best[i][j] = placed[i] === solution[j] ? best[i + 1][j + 1] + 1 : Math.max(best[i + 1][j], best[i][j + 1]);
  }
  const ok = new Array(n).fill(false);
  for (let i = 0, j = 0; i < n && j < m;) {
    if (placed[i] === solution[j]) { ok[i] = true; i++; j++; }
    else if (best[i + 1][j] >= best[i][j + 1]) i++;
    else j++;
  }
  return ok;
}
