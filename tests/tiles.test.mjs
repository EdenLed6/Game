// Run: node --test tests/*.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { buildTiles, syllables, inPlace } from "../web/js/tiles.js";
import { checkTyped } from "../web/js/japanese.js";

const web = new URL("../web/", import.meta.url);
const lessons = JSON.parse(readFileSync(new URL("data/lessons.json", web)));

test("every practice card can be solved with its tiles", () => {
  for (const l of lessons) for (const c of l.practiceCards) {
    const t = buildTiles(c, l.practiceCards);
    assert.ok(t, `no tiles: ${l.id} ${c.answer}`);
    assert.equal(checkTyped(t.solution.join(t.join), c.answer), "correct", `${l.id} ${c.answer} → ${t.solution}`);
    const left = [...t.tiles];
    for (const s of t.solution) {
      assert.ok(left.includes(s), `${s} missing for ${c.answer}`);
      left.splice(left.indexOf(s), 1);
    }
    assert.ok(left.length >= 2, `nothing to choose between: ${l.id} ${c.answer}`);
    if (t.mode !== "choice") assert.notDeepEqual(t.tiles.slice(0, t.solution.length), t.solution);
    if (t.mode === "choice") for (const o of left) assert.notEqual(checkTyped(o, c.answer), "correct", `${o} = ${c.answer}`);
  }
});

test("syllables", () => {
  for (const [w, s] of [["Konnichiwa", "ko n ni chi wa"], ["Gakkou", "ga kko u"], ["Koohii", "ko o hi i"], ["Bi-ru", "bi- ru"], ["Ryokou", "ryo ko u"], ["Shinbun", "shi n bu n"], ["Matsu", "ma tsu"]])
    assert.equal(syllables(w).join(" "), s);
});

test("a forgotten or extra word doesn't mark the rest wrong", () => {
  const s = ["watashi", "wa", "sensei", "desu"];
  assert.deepEqual(inPlace(["watashi", "sensei", "desu"], s), [true, true, true]);
  assert.deepEqual(inPlace(["watashi", "wo", "sensei", "desu"], s), [true, false, true, true]);
  assert.deepEqual(inPlace(["sensei", "wa", "watashi", "desu"], s).filter(Boolean).length, 2);
});

test("the import map and stylesheets in index.html cover every file with one version", () => {
  const html = readFileSync(new URL("index.html", web), "utf8");
  const map = JSON.parse(/<script type="importmap">([\s\S]*?)<\/script>/.exec(html)[1]).imports;
  const walk = (d) => readdirSync(new URL(d, web), { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? walk(`${d}${e.name}/`) : [`${d}${e.name}`]);
  for (const f of walk("js/")) if (f !== "js/main.js") assert.ok(map[`./${f}`]?.startsWith(`./${f}?v=`), f);
  for (const f of walk("css/")) assert.ok(html.includes(`href="${f}?v=`), f);
  assert.equal(new Set(html.match(/\?v=[\w-]+/g)).size, 1);
});
