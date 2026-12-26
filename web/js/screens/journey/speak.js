// speak.js — SPEAK step: hear each phrase of the lesson and say it aloud.
// Speaking is never a gate: the bottom button always lets the learner move on.

import { el } from "../../dom.js";
import { createSpeakPanel, micNote } from "../../speak-panel.js";
import { speakingPhrases, recordSpoken } from "../../review.js";

export function Speak({ hostEl, lesson, journey }) {
  const phrases = speakingPhrases(lesson);
  let index = 0;
  let panel = null;

  function render() {
    if (panel) panel.destroy();
    const phrase = phrases[index];
    const last = index >= phrases.length - 1;
    const next = last ? "המשך" : "המשפט הבא";
    journey.setContinueLabel("דלג");
    panel = createSpeakPanel({
      phrase,
      onResult: (level) => {
        recordSpoken(phrase.id, level === "great");
        journey.setContinueLabel(next);
      },
    });
    hostEl.replaceChildren(el("div", { class: "lj-step lj-step--speak" },
      el("p", { class: "lj-counter" }, `${index + 1} / ${phrases.length}`),
      el("p", { class: "sp-lead" }, "הקשיבו ואמרו בקול:"),
      el("p", { class: "sp-prompt" }, phrase.he),
      panel.node,
      index === 0 ? micNote() : null,
    ));
    hostEl.scrollTop = 0;
    panel.play();
  }

  journey.onContinueOverride = () => {
    if (index >= phrases.length - 1) return false;
    index++;
    render();
    return true;
  };
  journey.onBackOverride = () => {
    if (index === 0) return false;
    index--;
    render();
    return true;
  };
  journey.onDispose(() => {
    if (panel) panel.destroy();
    journey.onContinueOverride = null;
    journey.onBackOverride = null;
  });
  render();
}
