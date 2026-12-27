// quiz.js — QUIZ step. 80% passes the lesson; below that the learner can try
// again. Each question is picked, then checked with the dock's main button.

import { el } from "../../dom.js";
import { speak } from "../../speaker.js";
import { markLessonCompleted } from "../../store.js";
import { hasHebrew } from "../../japanese.js";
import { icon, maru } from "../../icons.js";
import { play } from "../../sfx.js";
import { praise, missed, soundButton, dirOf } from "../../feedback.js";

const PASS = 80;

// The part of a mixed sentence that the Japanese voice can read.
const sayable = (s) => String(s || "").split(/\s+/).filter((w) => w && !hasHebrew(w)).join(" ").trim();

export function Quiz({ hostEl, lesson, journey, ctx }) {
  const questions = lesson.exercises || [];
  const total = questions.length;
  if (!total) {
    markLessonCompleted(lesson.id);
    journey.setQuizComplete(true);
    return;
  }

  let results = []; // true / false per answered question
  let streak = 0;

  // One stamp per question: a red circle when it was right.
  const stamps = () => el("ol", { class: "stamps", "aria-label": `שאלה ${Math.min(results.length + 1, total)} מתוך ${total}` },
    questions.map((_, i) => el("li", {
      class: ["stamp", i < results.length ? (results[i] ? "stamp--right" : "stamp--wrong") : i === results.length && "stamp--now"],
    }, results[i] ? maru() : null)));

  function renderQuestion() {
    const index = results.length;
    if (index >= total) { finish(); return; }
    const q = questions[index];
    let picked = null;
    let done = false;

    const voice = sayable(q.question);
    const text = el("p", { class: "prompt__text prompt__text--question", dir: dirOf(q.question) }, q.question || "");
    if (voice) {
      text.classList.add("prompt__text--tap");
      text.addEventListener("click", () => speak(voice));
    }
    const card = el("div", { class: "prompt" }, text, voice ? soundButton(voice, { label: "השמע את השאלה" }) : null);

    const rows = (q.options || []).map((option, i) => {
      const say = sayable(option);
      const button = el("button", {
        type: "button", class: "option__pick", "aria-pressed": "false",
        onClick: () => {
          if (done) return;
          picked = i;
          rows.forEach((r, k) => {
            r.classList.toggle("option--picked", k === i);
            r.firstChild.setAttribute("aria-pressed", String(k === i));
          });
          play("tap");
          journey.setContinueEnabled(true);
        },
      }, el("span", { dir: dirOf(option) }, String(option)));
      return el("div", { class: "option" }, button, say ? soundButton(say, { label: "השמע אפשרות" }) : null);
    });

    function check() {
      done = true;
      const right = picked === q.correctIndex;
      results.push(right);
      streak = right ? streak + 1 : 0;
      rows.forEach((r, i) => {
        r.classList.remove("option--picked");
        r.firstChild.disabled = true;
        r.classList.add(i === q.correctIndex ? "option--right" : i === picked ? "option--wrong" : "option--rest");
      });
      if (right) card.append(maru());
      // The note takes room at the bottom; keep the right answer in view.
      requestAnimationFrame(() => rows[q.correctIndex].scrollIntoView({ block: "nearest", behavior: "smooth" }));
      play(right ? "right" : "wrong");
      track.replaceWith(track = stamps());
      const why = (q.explanation || "").trim();
      journey.setNote({
        ...(right ? praise(streak) : missed),
        body: right || !why ? [] : [el("p", { class: "note__why", dir: dirOf(why) }, why)],
      });
      journey.setStepProgress(results.length / total);
      journey.setContinueLabel(results.length === total ? "סיום" : "השאלה הבאה");
    }

    journey.onContinueOverride = () => {
      if (done) renderQuestion();
      else check();
      return true;
    };
    journey.setNote(null);
    journey.setSecond(null);
    journey.setContinueLabel("בדיקה");
    journey.setContinueEnabled(false);
    journey.setStepProgress(index / total);

    let track = stamps();
    hostEl.replaceChildren(el("div", { class: "lj-step lj-step--quiz" }, track, card, el("div", { class: "options" }, rows)));
    hostEl.scrollTop = 0;
  }

  function finish() {
    const score = results.filter(Boolean).length;
    const percent = Math.floor((score * 100) / total);
    journey.result = { score, total };
    if (percent >= PASS) {
      markLessonCompleted(lesson.id);
      journey.setQuizComplete(true);
      return;
    }
    const needed = Math.ceil((PASS / 100) * total);
    journey.setNote(null);
    journey.setContinueLabel("נסו שוב");
    journey.setSecond({ content: ["למסלול"], onClick: () => ctx.router.go("#/learn") });
    const track = stamps();
    journey.onContinueOverride = () => { results = []; streak = 0; renderQuestion(); return true; };
    hostEl.replaceChildren(el("div", { class: "lj-step lj-step--end" },
      el("p", { class: "end__score" }, el("bdi", {}, `${score} / ${total}`)),
      el("h2", { class: "end__title" }, needed - score === 1 ? "חסרה רק תשובה אחת" : `חסרות עוד ${needed - score} תשובות`),
      el("p", { class: "end__text" }, `כדי לעבור את השיעור צריך ${needed} תשובות נכונות מתוך ${total}.`),
      track));
  }

  journey.onDispose(() => { journey.onContinueOverride = null; });
  renderQuestion();
}
