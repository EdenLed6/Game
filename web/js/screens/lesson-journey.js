// lesson-journey.js — 1:1 port of LessonJourneyActivity.kt.
//
// The Activity walks the user through a lesson in sequential steps (SPEAK and TALK are web additions):
//
//   INTRO → TEACH → VOCAB → PRACTICE → SPEAK → (TALK) → QUIZ → COMPLETE
//
// VOCAB is skipped if `lesson.vocabulary.length === 0`.
// PRACTICE is skipped if `lesson.practiceCards.length === 0`.
// TALK exists only for lessons with a dialogue in data/dialogues.json.
// COMPLETE is reached only on quiz score >= 80%; otherwise the QUIZ step shows
// a retry card that resets the quiz.
//
// This module is the SHELL: header banner, progress indicator, step title,
// back arrow, persistent bottom continue button, FrameLayout-equivalent host
// for the active step's content. It mirrors activity_lesson_journey.xml.
//
// Each step is a separate module under web/js/screens/journey/*.js. A step
// module exports `function StepName({ hostEl, lesson, journey, ctx })`. The
// shell calls the step's renderer when entering the step. The step renders
// into `hostEl` and uses `journey.advance()` / `journey.back()` /
// `journey.setQuizComplete(passed)` to drive transitions.

import { el, mount } from "../dom.js";
import { noteNodes } from "../feedback.js";
import { Intro }    from "./journey/intro.js";
import { Teach }    from "./journey/teach.js";
import { Vocab }    from "./journey/vocab.js";
import { Practice } from "./journey/practice.js";
import { Speak }    from "./journey/speak.js";
import { Talk }     from "./journey/talk.js";
import { Quiz }     from "./journey/quiz.js";
import { Complete } from "./journey/complete.js";

// ─────────────────────────────────────────────────────────────
// Step state machine — mirrors the `Step` enum in
// LessonJourneyActivity.kt:33 and showStep() at :128–158.
// ─────────────────────────────────────────────────────────────

const STEPS = ["intro", "teach", "vocab", "practice", "speak", "talk", "quiz", "complete"];

// LessonJourneyActivity.kt:133–140 — progress bar % per step
const PROGRESS = {
  intro:    0,
  teach:    15,
  vocab:    40,
  practice: 55,
  speak:    65,
  talk:     75,
  quiz:     80,
  complete: 100,
};

// LessonJourneyActivity.kt:142–149 — step title ("intro" uses the lesson title)
function titleFor(step, lesson) {
  switch (step) {
    case "intro":    return lesson.title;
    case "teach":    return "למד";
    case "vocab":    return "מילים חדשות";
    case "practice": return "תרגל";
    case "speak":    return "דיבור";
    case "talk":     return "שיחה";
    case "quiz":     return "חידון";
    case "complete": return "הושלם!";
  }
  return "";
}

// LessonJourneyActivity.kt:160–191 — the rules that decide which step comes
// next, including the skip-empty-vocab and skip-empty-practice conditions.
function nextOf(step, lesson, hasTalk) {
  switch (step) {
    case "intro":
      return "teach";
    case "teach":
      return lesson.vocabulary && lesson.vocabulary.length > 0 ? "vocab" : "practice";
    case "vocab":
      return "practice";
    case "practice":
      return "speak";
    case "speak":
      return hasTalk ? "talk" : "quiz";
    case "talk":
      return "quiz";
    case "quiz":
      return "complete";
    case "complete":
      return null; // finish() — back to Learn
  }
  return null;
}

// ─────────────────────────────────────────────────────────────
// Renderer registry
// ─────────────────────────────────────────────────────────────

const RENDERERS = {
  intro:    Intro,
  teach:    Teach,
  vocab:    Vocab,
  practice: Practice,
  speak:    Speak,
  talk:     Talk,
  quiz:     Quiz,
  complete: Complete,
};

// ─────────────────────────────────────────────────────────────
// Screen entry point
// ─────────────────────────────────────────────────────────────

export function LessonJourney({ host, ctx, params }) {
  const { lessons, router } = ctx;
  const lessonId = Number(params.id);
  const lesson = (lessons || []).find((l) => Number(l.id) === lessonId);

  if (!lesson) {
    router.go("#/learn");
    return;
  }

  const hasTalk = !!ctx.dialogues[lessonId];

  // Resolve initial step from the URL (e.g. #/lesson/3/teach), defaulting to
  // INTRO if the URL is just #/lesson/:id or names an unknown step.
  let currentStep = STEPS.includes(params.step) ? params.step : "intro";
  if (currentStep === "talk" && !hasTalk) currentStep = "speak";

  // Disposer registry — step renderers can register cleanup (e.g. clearing
  // a timer, destroying a video iframe). Called before the next render.
  const disposers = [];
  function flushDisposers() {
    while (disposers.length) {
      try { disposers.pop()(); } catch (_) { /* ignore */ }
    }
  }

  // ───── Build outer DOM (mirrors activity_lesson_journey.xml) ─────

  // Header (HeaderLinearLayout port) — cherry-blossom red banner with the
  // gold progress bar at the top, then a 56dp toolbar row with back arrow,
  // centered step title, and a balancing 44dp spacer.
  const progressFill = el("div", { class: "lj-progress__fill" });
  const titleEl = el("h1", { class: "lj-title" }, titleFor(currentStep, lesson));
  const backBtn = el(
    "button",
    {
      type: "button",
      class: "lj-back",
      "aria-label": "חזור",
      onClick: () => onBack(),
    },
    el("img", { src: "assets/icons/ic_arrow_back.svg", alt: "" }),
  );

  const headerEl = el(
    "header",
    { class: "lj-header" },
    el(
      "div",
      { class: "lj-progress", role: "progressbar",
        "aria-valuemin": 0, "aria-valuemax": 100, "aria-valuenow": 0 },
      progressFill,
    ),
    el(
      "div",
      { class: "lj-toolbar" },
      backBtn,
      titleEl,
      el("div", { class: "lj-toolbar__spacer", "aria-hidden": "true" }),
    ),
  );

  // Step host — the FrameLayout where each step's content lives.
  const hostEl = el("div", { class: "lj-step-host" });

  // Bottom dock — the one place for the main button, an optional quiet second
  // button, and the note that says how an answer went. It is part of the
  // column (not fixed), so it can grow without covering the exercise.
  const continueLabel = el("span", { class: "lj-continue__label" }, "המשך");
  const continueBtn = el(
    "button",
    {
      type: "button",
      class: "lj-continue btn btn--block",
      onClick: () => onContinue(),
    },
    continueLabel,
  );

  const secondBtn = el("button", { type: "button", class: "btn btn--quiet dock__second", hidden: true });
  const noteEl = el("div", { class: "dock__note", role: "status" });
  const dockEl = el("div", { class: "dock" },
    el("div", { class: "dock__inner" }, noteEl,
      el("div", { class: "dock__row" }, continueBtn, secondBtn)));

  const root = el("div", { class: "screen lesson-journey" }, headerEl, hostEl, dockEl);

  function setNote(note) {
    dockEl.className = note ? `dock dock--${note.tone}` : "dock";
    noteEl.replaceChildren(...(note ? noteNodes(note) : []));
  }
  function setProgress(step, part) {
    const from = PROGRESS[step] ?? 0;
    const to = PROGRESS[nextOf(step, lesson, hasTalk)] ?? 100;
    const pct = Math.round(from + (to - from) * part);
    progressFill.style.width = pct + "%";
    headerEl.querySelector(".lj-progress").setAttribute("aria-valuenow", String(pct));
  }

  mount(host, root);

  // Leaving by the browser's back button skips goto(); clean up there too so
  // the microphone and voice stop with the screen.
  window.addEventListener("hashchange", flushDisposers, { once: true });

  // ───── Journey controller — passed to each step renderer ─────

  const journey = {
    advance: () => onContinue(),
    back:    () => onBack(),
    // Step modules call this from the QUIZ step when the user finishes the
    // quiz. The journey decides where to go (COMPLETE if passed, retry if
    // not) but the step itself manages all per-question state.
    setQuizComplete: (passed) => {
      if (passed) goto("complete");
      // On fail, the quiz step renders its own retry card and re-enters
      // itself; nothing for the shell to do.
    },
    // Lets the active step ask the shell to show/hide the bottom button or
    // change its label without re-rendering everything.
    setContinueLabel: (text) => { continueLabel.textContent = text; },
    setContinueVisible: (visible) => {
      continueBtn.style.display = visible ? "" : "none";
    },
    // Skipping shouldn't look like the thing to do next.
    setContinueQuiet: (quiet) => continueBtn.classList.toggle("btn--quiet", quiet),
    setContinueEnabled: (enabled) => {
      if (enabled) continueBtn.removeAttribute("disabled");
      else continueBtn.setAttribute("disabled", "true");
    },
    // { tone: "right" | "wrong" | "plain", title, ja, body } or null
    setNote,
    // A quieter button beside the main one, or null
    setSecond: (action) => {
      secondBtn.hidden = !action;
      if (action) { secondBtn.replaceChildren(...action.content); secondBtn.onclick = action.onClick; }
    },
    // How much of the current step is done (0..1), so the bar moves with
    // every answer and not only between steps.
    setStepProgress: (part) => setProgress(currentStep, part),
    result: null, // the quiz leaves { score, total } here for the last screen
    // Step renderers register a cleanup to run before the next step.
    onDispose: (fn) => { if (typeof fn === "function") disposers.push(fn); },
    // Some steps (TEACH / VOCAB) update the continue label as the user reveals
    // items — they call this each time. Re-rendering the whole step is fine.
    rerender: () => renderStep(currentStep, /* preserveState */ true),
  };

  // ───── Step rendering ─────

  function renderStep(step, preserveState) {
    flushDisposers();
    currentStep = step;

    // Update header
    titleEl.textContent = titleFor(step, lesson);
    setProgress(step, 0);

    // Dock defaults; each step changes what it needs.
    setNote(null);
    journey.setSecond(null);
    journey.setContinueQuiet(false);
    continueBtn.style.display = "";
    continueBtn.removeAttribute("disabled");
    continueLabel.textContent = "המשך";

    // Clear and mount the step content
    hostEl.innerHTML = "";
    const renderer = RENDERERS[step];
    if (!renderer) {
      hostEl.appendChild(el("p", { class: "lj-error" }, `Unknown step: ${step}`));
      return;
    }
    renderer({ hostEl, lesson, journey, ctx, preserveState: !!preserveState });

    // Reflect the step in the URL so back/forward + reload preserve position.
    const want = step === "intro"
      ? `#/lesson/${lessonId}`
      : `#/lesson/${lessonId}/${step}`;
    if (location.hash !== want) {
      try { history.replaceState(null, "", want); } catch (_) { /* file:// */ }
    }
  }

  function goto(step) {
    if (step === null) {
      flushDisposers();
      router.go("#/learn");
      return;
    }
    renderStep(step, false);
  }

  // ───── onContinue / onBack — mirrors LessonJourneyActivity.onContinue
  //   (:160–191) and onBack (:193–226). Step modules can intercept by
  //   overriding journey.advance via onContinueOverride / onBackOverride
  //   stored on the journey object (TEACH/VOCAB use these for progressive
  //   reveal back-stepping).

  function onContinue() {
    // If the active step needs special handling (e.g. TEACH advancing card
    // by card before moving to VOCAB), it sets journey.onContinueOverride.
    if (typeof journey.onContinueOverride === "function") {
      const handled = journey.onContinueOverride();
      if (handled === true) return;
    }
    const nxt = nextOf(currentStep, lesson, hasTalk);
    goto(nxt);
  }

  function onBack() {
    if (typeof journey.onBackOverride === "function") {
      const handled = journey.onBackOverride();
      if (handled === true) return;
    }
    // Default: previous step, or back to Learn from INTRO.
    switch (currentStep) {
      case "intro":    return router.go("#/learn");
      case "teach":    return goto("intro");
      case "vocab":    return goto("teach");
      case "practice": return goto(lesson.vocabulary && lesson.vocabulary.length > 0 ? "vocab" : "teach");
      case "speak":    return goto("practice");
      case "talk":     return goto("speak");
      case "quiz":     return goto(hasTalk ? "talk" : "speak");
      case "complete": return router.go("#/learn");
    }
  }

  // First mount
  renderStep(currentStep, false);
}
