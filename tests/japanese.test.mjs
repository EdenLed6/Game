// Run: node --test tests/*.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { romajiKey, toJapanese, learnLexicon, scoreSpeech, checkTyped, hasJapanese, hasHebrew } from "../web/js/japanese.js";

const load = (f) => JSON.parse(readFileSync(new URL(`../web/data/${f}`, import.meta.url)));
const lessons = load("lessons.json");
learnLexicon(lessons);

test("spelling variants of the same word share a key", () => {
  for (const [a, b] of [["Ko-hi-", "koohii"], ["mane-ja-", "maneejaa"], ["Tōkyō", "Toukyou"], ["hamba-ga-", "hanbaagaa"],
    ["wo nomimasu", "o nomimasu"], ["sushi", "susi"], ["7 ji", "shichi ji"], ["Fuoku", "fooku"], ["kicchin", "kitchin"]])
    assert.equal(romajiKey(a), romajiKey(b), `${a} / ${b}`);
});

test("real grammar differences are kept apart", () => {
  for (const [a, b] of [["tabemasu", "tabemasen"], ["kore", "sore"], ["ikimasu", "ikimashita"], ["ni", "de"]])
    assert.notEqual(romajiKey(a), romajiKey(b));
});

test("typed answers", () => {
  assert.equal(checkTyped("watashi wa bi-ru o nomimasu", "Watashi wa bi-ru wo nomimasu."), "correct");
  assert.equal(checkTyped("わたしはせんせいです", "Watashi wa sensei desu."), "correct");
  assert.equal(checkTyped("watasi wa sensei des", "Watashi wa sensei desu."), "close");
  assert.equal(checkTyped("tabemasu", "Tabemasen"), "wrong");
  assert.equal(checkTyped("", "Nana"), "wrong");
  assert.equal(checkTyped("חולצה שלי", "חולצה שלי"), "correct");
});

test("romaji becomes Japanese script for the voice", () => {
  assert.equal(toJapanese("Watashi wa sensei desu"), "わたしはせんせいです");
  assert.equal(toJapanese("Konnichiwa"), "こんにちは");
  assert.equal(toJapanese("Watashi no no-to"), "わたしのノート");
  assert.equal(toJapanese("Shichi ji"), "しちじ");
  assert.equal(toJapanese("Love"), null);
});

test("every romaji practice answer can be voiced in Japanese", () => {
  const bad = lessons.flatMap((l) => l.practiceCards)
    .filter((c) => !hasHebrew(c.audioText) && !hasJapanese(toJapanese(c.audioText)));
  assert.deepEqual(bad.map((c) => c.audioText), []);
});

test("romaji and Japanese of every example agree", () => {
  const off = [];
  for (const l of lessons) for (const e of l.examples) {
    if (!e.japanese || /[=/():]/.test(e.romaji)) continue;
    const r = scoreSpeech(e.romaji, [e.japanese]);
    if (r.score < 0.95) off.push([l.id, e.romaji, romajiKey(e.romaji), romajiKey(e.japanese), r.score]);
  }
  assert.deepEqual(off, []);
});

test("recognizer output in kanji scores as correct", () => {
  for (const [r, h] of [
    ["Watashi wa sensei desu.", "私は先生です"],
    ["Watashi wa 7 ji ni okimasu.", "私は7時に起きます"],
    ["Hotto koohii wo kudasai.", "ホットコーヒーを下さい"],
    ["Eki wa doko desu ka?", "駅はどこですか"],
    ["Sono kasa wa roppyaku hachi juu en desu.", "その傘は680円です"],
    ["Honda san wa sakana wo tabemasuka?", "本田さんは魚を食べますか"],
    ["Kinou jimu ni ikimashita", "昨日ジムに行きました"],
  ]) assert.equal(scoreSpeech(r, [h]).level, "great", `${r} ← ${h} ${romajiKey(r)} ${romajiKey(h)}`);
});

test("wrong or missing words are pointed out", () => {
  const r = scoreSpeech("Watashi wa sensei desu", ["私は学生です"]);
  assert.notEqual(r.level, "great");
  assert.deepEqual(r.words.map((w) => w.ok), [true, true, false, true]);
  assert.equal(scoreSpeech("Watashi wa sensei desu", ["天気がいい"]).level, "retry");
  assert.equal(scoreSpeech("Eki wa doko desu ka", []).level, "retry");
});

test("dialogue romaji and Japanese agree, and every role exists", () => {
  for (const [id, d] of Object.entries(load("dialogues.json"))) for (const l of d.lines) {
    assert.ok(d.roles[l.who], `lesson ${id}`);
    const { score } = scoreSpeech(l.romaji, [l.ja]);
    assert.ok(score > 0.97, `lesson ${id}: ${l.romaji} / ${l.ja} ${romajiKey(l.romaji)} ${romajiKey(l.ja)}`);
  }
});
