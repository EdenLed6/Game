// review.js — daily speaking review (#/review): the Hebrew is shown, the
// learner says the Japanese from memory.

import { el, mount } from "../dom.js";
import { createSpeakPanel, micNote } from "../speak-panel.js";
import { duePhrases, recordSpoken, SESSION_SIZE } from "../review.js";
import { getCompletedLessonIds, addXP, recordActivity } from "../store.js";

const XP_PER_PHRASE = 5;

export function Review({ host, ctx }) {
  const queue = duePhrases(ctx.lessons, getCompletedLessonIds()).slice(0, SESSION_SIZE);
  let index = 0;
  let said = 0;
  let panel = null;

  const fill = el("div", { class: "lj-progress__fill" });
  const body = el("div", { class: "lj-step-host" });
  const label = el("span", { class: "lj-continue__label" });
  mount(host, el("div", { class: "screen lesson-journey" },
    el("header", { class: "lj-header" },
      el("div", { class: "lj-progress" }, fill),
      el("div", { class: "lj-toolbar" },
        el("button", { type: "button", class: "lj-back", "aria-label": "חזור", onClick: () => ctx.router.go("#/learn") },
          el("img", { src: "assets/icons/ic_arrow_back.svg", alt: "" })),
        el("h1", { class: "lj-title" }, "חזרה יומית"),
        el("div", { class: "lj-toolbar__spacer", "aria-hidden": "true" }))),
    body,
    el("button", { type: "button", class: "lj-continue btn btn--block", onClick: next }, label)));

  // The router swaps screens without telling them; stop the mic on the way out.
  window.addEventListener("hashchange", () => { if (panel) panel.destroy(); }, { once: true });

  function next() {
    if (index >= queue.length) { ctx.router.go("#/learn"); return; }
    index++;
    render();
  }

  function render() {
    if (panel) panel.destroy();
    panel = null;
    fill.style.width = `${queue.length ? (index / queue.length) * 100 : 100}%`;
    body.scrollTop = 0;

    if (index >= queue.length) {
      label.textContent = "חזרה לשיעורים";
      body.replaceChildren(el("div", { class: "lj-step lj-step--complete" },
        el("div", { class: "lj-complete__emoji", "aria-hidden": "true" }, "🎤"),
        el("h2", { class: "lj-complete__title" }, queue.length ? "סיימת להיום!" : "אין מה לחזור היום"),
        el("p", { class: "lj-complete__subtitle" }, queue.length
          ? `אמרת נכון ${said} מתוך ${queue.length} משפטים. השאר יחכו לכם לפעם הבאה.`
          : "סיימו שיעור, והמשפטים שלו יופיעו כאן.")));
      return;
    }

    const phrase = queue[index];
    label.textContent = "דלג";
    panel = createSpeakPanel({
      phrase,
      recall: true,
      onResult: (level) => {
        label.textContent = "הבא";
        recordSpoken(phrase.id, level === "great");
        recordActivity();
        if (level === "great") { said++; addXP(XP_PER_PHRASE); }
      },
    });
    body.replaceChildren(el("div", { class: "lj-step lj-step--speak" },
      el("p", { class: "lj-counter" }, `${index + 1} / ${queue.length}`),
      el("p", { class: "sp-lead" }, "איך אומרים ביפנית?"),
      el("p", { class: "sp-prompt" }, phrase.he),
      panel.node,
      index === 0 ? micNote() : null));
  }

  render();
}
