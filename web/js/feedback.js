// feedback.js — what the learner sees after an answer. The praise is Japanese
// people really use, so it gets learned along the way.

import { el } from "./dom.js";
import { icon } from "./icons.js";
import { hasHebrew } from "./japanese.js";
import { speak } from "./speaker.js";

const PRAISE = [
  [5, { title: "מושלם!", romaji: "Subarashii!", ja: "すばらしい" }],
  [3, { title: "מדהים!", romaji: "Sugoi!", ja: "すごい" }],
  [0, { title: "נכון!", romaji: "Seikai!", ja: "せいかい" }],
];

export function praise(streak) {
  const p = PRAISE.find(([from]) => streak >= from)[1];
  return { tone: "right", ...p, streak: streak >= 3 ? streak : 0 };
}
export const almost = { tone: "wrong", title: "כמעט!", romaji: "Oshii!", ja: "おしい" };
export const missed = { tone: "wrong", title: "לא מדויק" };

export function noteNodes({ title, romaji, ja, streak, body = [] }) {
  return [
    el("p", { class: "note__head" },
      el("strong", { class: "note__title" }, title),
      romaji ? el("button", { type: "button", class: "note__ja", "aria-label": `השמע ${romaji}`, onClick: () => speak(ja) },
        el("bdi", {}, romaji), el("span", { lang: "ja" }, ja)) : null,
      streak ? el("span", { class: "note__streak" }, `${streak} ברצף`) : null),
    ...body.filter(Boolean),
  ];
}

// Mixed text is a Hebrew sentence even when it opens with a Japanese word.
export const dirOf = (text) => (hasHebrew(text) ? "rtl" : "ltr");

export function soundButton(text, { label = "השמע", cls = "" } = {}) {
  return el("button", {
    type: "button", class: ["sound", cls], "aria-label": label,
    onClick: (e) => { e.stopPropagation(); speak(text); },
  }, icon("volume"));
}
