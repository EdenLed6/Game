// review.js — which phrases to say, and when each one comes back.
//
// Every phrase the learner says in a lesson enters a Leitner schedule: said
// well → it returns after a longer gap, missed → it returns tomorrow.

import { hasHebrew, hasJapanese, romajiKey, toJapanese } from "./japanese.js";

const KEY = "kimura.speaking_review"; // cleared by store.resetProgress()
const GAPS = [1, 2, 4, 8, 16, 32];    // days
export const SESSION_SIZE = 10;
const PHRASES_PER_LESSON = 6;

// Same local-day count as store.localDay(). Kept here so this module also
// loads next to an older cached store.js right after a release.
const today = () => {
  const now = new Date();
  return Math.floor((now.getTime() - now.getTimezoneOffset() * 60000) / 86400000);
};

// ── Phrases of a lesson ─────────────────────────────────────
// Whole sentences first, then practice answers, then single words.

export function speakingPhrases(lesson) {
  const out = [];
  const seen = new Set();
  const add = (romaji, he, ja) => {
    romaji = romaji.replace(/\s*\([^)]*\)/g, "").trim();
    he = he.replace(/^[AB]:\s*/, "").trim();
    const key = romajiKey(romaji);
    if (!key || seen.has(key) || romaji.length > 60 || hasHebrew(romaji)) return;
    ja = hasJapanese(ja) ? ja : toJapanese(romaji);
    if (!ja) return;
    seen.add(key);
    out.push({ id: `${lesson.id}:${key}`, romaji, ja, he });
  };

  for (const e of lesson.examples || []) {
    if (!e.japanese) continue;
    const number = /^(\d+) = ([^(]+)/.exec(e.romaji); // "17 = juu nana"
    if (number) add(number[2], number[1], e.japanese.split("=")[1].trim());
    else if (!/[/=→]| [AB]:/.test(e.romaji)) add(e.romaji.replace(/^[AB]:\s*/, ""), e.hebrew, e.japanese);
  }
  for (const c of lesson.practiceCards || []) {
    // "הפכו..." cards are conjugation drills, not something you would say.
    if (/^(תרגמו לרומאג|כיצד אומרים|מה תגידו|הזמינו|אמרו את|הרכיבו)/.test(c.promptLabel)) add(c.answer, c.prompt, "");
  }
  for (const v of lesson.vocabulary || []) {
    if (!/[/(]/.test(v.romaji + v.japanese)) add(v.romaji, v.hebrew, v.japanese);
  }
  return out.slice(0, PHRASES_PER_LESSON);
}

// ── Schedule ────────────────────────────────────────────────

function load() {
  try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; }
}
function save(data) {
  try { localStorage.setItem(KEY, JSON.stringify(data)); } catch { /* private mode */ }
}

export function recordSpoken(id, success) {
  const data = load();
  const prev = data[id];
  // Repeating a phrase on the same day must not push it further away.
  if (prev && prev.last === today() && success) return;
  const box = success ? Math.min(prev ? prev.box + 1 : 0, GAPS.length - 1) : 0;
  data[id] = { box, last: today(), due: today() + GAPS[box] };
  save(data);
}

// Phrases due now. Lessons finished before this feature existed have no
// schedule yet, so their phrases count as due.
export function duePhrases(lessons, completedIds) {
  const data = load();
  const due = [];
  for (const lesson of lessons || []) {
    for (const p of speakingPhrases(lesson)) {
      const s = data[p.id];
      if (s ? s.due <= today() : completedIds.has(lesson.id)) due.push({ ...p, due: s ? s.due : 0 });
    }
  }
  return due.sort((a, b) => a.due - b.due);
}
