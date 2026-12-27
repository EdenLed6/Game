// vocab.js — VOCAB step: one new word at a time.
//
// The newest word is a large card that says itself; the ones already met wait
// in a compact list underneath, so nothing has to be scrolled to go on.

import { el } from "../../dom.js";
import { speak } from "../../speaker.js";
import { soundButton } from "../../feedback.js";

// How many words were already shown, per lesson, so going back and forward
// inside a lesson doesn't start over.
const shown = new Map();

function bigCard(item) {
  return el("section", { class: "newword" },
    el("div", { class: "newword__emoji", "aria-hidden": "true" }, item.emoji || ""),
    el("p", { class: "newword__romaji" }, el("bdi", {}, item.romaji || "")),
    el("p", { class: "newword__ja", lang: "ja", dir: "ltr" }, item.japanese || ""),
    el("p", { class: "newword__he" }, item.hebrew || ""),
    soundButton(item.japanese || "", { cls: "sound--big" }));
}

const row = (item) => el("li", { class: "word" },
  el("span", { class: "word__emoji", "aria-hidden": "true" }, item.emoji || ""),
  el("span", { class: "word__text" },
    el("bdi", { class: "word__romaji" }, item.romaji || ""),
    el("span", { class: "word__he" }, item.hebrew || "")),
  soundButton(item.japanese || ""));

export function Vocab({ hostEl, lesson, journey }) {
  const items = lesson.vocabulary || [];
  const total = items.length;
  if (!total) { journey.advance(); return; }

  let count = Math.min(shown.get(lesson.id) || 1, total);

  function render(aloud) {
    shown.set(lesson.id, count);
    const known = items.slice(0, count - 1).reverse();
    journey.setContinueLabel(count === total ? "לתרגול" : "המילה הבאה");
    journey.setStepProgress((count - 1) / total);
    hostEl.replaceChildren(el("div", { class: "lj-step lj-step--vocab" },
      el("div", { class: "ask" },
        el("p", { class: "ask__count" }, `${count} / ${total}`),
        el("h2", { class: "ask__label" }, "מילה חדשה")),
      bigCard(items[count - 1]),
      known.length ? el("section", { class: "lj-card" },
        el("h3", { class: "lj-intro__preview-title" }, "כבר ראינו"),
        el("ul", { class: "words" }, known.map(row))) : null));
    hostEl.scrollTop = 0;
    if (aloud) speak(items[count - 1].japanese || "");
  }

  journey.onContinueOverride = () => {
    if (count >= total) return false;
    count++;
    render(true);
    return true;
  };
  journey.onBackOverride = () => {
    if (count <= 1) { shown.delete(lesson.id); return false; }
    count--;
    render(false);
    return true;
  };
  journey.onDispose(() => {
    journey.onContinueOverride = null;
    journey.onBackOverride = null;
  });
  render(true);
}
