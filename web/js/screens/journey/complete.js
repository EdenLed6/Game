// complete.js — last step, reached only after passing the quiz. Awards the XP
// and the day's streak, and stamps the lesson with a hanamaru.

import { el } from "../../dom.js";
import { addXP, recordActivity } from "../../store.js";
import { hanamaru } from "../../icons.js";
import { play } from "../../sfx.js";

const XP = 100;
const PETALS = 16;

// Lessons already rewarded in this session, so going back and forward doesn't
// award twice.
const awarded = new Set();
let streak = 0;

export function Complete({ hostEl, lesson, journey }) {
  if (!awarded.has(lesson.id)) {
    awarded.add(lesson.id);
    addXP(XP);
    streak = recordActivity();
  }
  journey.setContinueLabel("המשך ללמוד");
  play("finish");

  const { score, total } = journey.result || {};
  const fact = (value, label) => el("li", {}, el("strong", {}, el("bdi", {}, value)), el("span", {}, label));

  hostEl.replaceChildren(
    el("div", { class: "petals", "aria-hidden": "true" }, Array.from({ length: PETALS }, (_, i) =>
      el("i", { style: { "--x": `${(i * 61) % 100}%`, "--d": `${(i % 7) * 0.45}s`, "--t": `${4.5 + (i % 5) * 0.7}s`, "--s": String(0.7 + (i % 4) * 0.2) } }))),
    el("div", { class: "lj-step lj-step--end" },
      el("div", { class: "end__flower" }, hanamaru()),
      el("h2", { class: "end__title" }, "כל הכבוד!"),
      el("p", { class: "end__text" }, `השלמת את השיעור ${lesson.title || ""}`),
      el("ul", { class: "facts" },
        fact(`+${XP}`, "XP"),
        total ? fact(`${score} / ${total}`, "בחידון") : null,
        streak ? fact(String(streak), streak === 1 ? "יום ראשון ברצף" : "ימים ברצף") : null),
      el("p", { class: "end__aside" },
        el("bdi", {}, "Hanamaru"), " ", el("span", { lang: "ja" }, "はなまる"), " הוא הפרח שמורים ביפן מציירים על עבודה מצוינת.")));
}
