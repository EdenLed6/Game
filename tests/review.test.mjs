import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { learnLexicon, hasJapanese, hasHebrew, scoreSpeech } from "../web/js/japanese.js";
import { speakingPhrases, recordSpoken, duePhrases } from "../web/js/review.js";

const lessons = JSON.parse(readFileSync(new URL("../web/data/lessons.json", import.meta.url)));
learnLexicon(lessons);

const mem = new Map();
globalThis.localStorage = { getItem: (k) => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, v) };

test("every lesson has speakable phrases", () => {
  for (const l of lessons) {
    const ps = speakingPhrases(l);
    assert.ok(ps.length >= 4, `lesson ${l.id} has ${ps.length}`);
    for (const p of ps) {
      assert.ok(p.he && hasJapanese(p.ja) && !hasHebrew(p.romaji), JSON.stringify(p));
      assert.equal(scoreSpeech(p.romaji, [p.ja], p.ja).level, "great", JSON.stringify(p));
      assert.ok(scoreSpeech(p.romaji, [p.ja]).score > 0.8, `romaji and kana differ: ${JSON.stringify(p)}`);
    }
  }
});

test("schedule: finished lessons are due, success moves away, a miss returns tomorrow", (t) => {
  t.mock.timers.enable({ apis: ["Date"], now: new Date("2026-12-26T10:00:00") });
  const day = 86400000;
  const isDue = (id) => duePhrases(lessons, new Set([4])).some((p) => p.id === id);
  assert.equal(duePhrases(lessons, new Set()).length, 0);
  const { id } = speakingPhrases(lessons[3])[0];
  assert.ok(isDue(id));
  recordSpoken(id, true);
  recordSpoken(id, true); // same day: no double promotion
  assert.ok(!isDue(id));
  t.mock.timers.tick(day);
  assert.ok(isDue(id));
  recordSpoken(id, true);
  t.mock.timers.tick(day);
  assert.ok(!isDue(id));
  t.mock.timers.tick(day);
  assert.ok(isDue(id));
  recordSpoken(id, false);
  t.mock.timers.tick(day);
  assert.ok(isDue(id));
});
