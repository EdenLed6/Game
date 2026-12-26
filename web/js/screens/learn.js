// learn.js — Learn tab.
//
// Header banner with streak and XP, then the course as a winding path of
// lessons grouped into units. Every lesson is open; the next unfinished one is
// marked and scrolled into view.

import { el, mount } from "../dom.js";
import {
  getCompletedLessonIds,
  getTotalXP,
  getStreak,
} from "../store.js";
import { icon } from "../icons.js";
import { duePhrases, SESSION_SIZE } from "../review.js";

// The course units. Colours are traditional Japanese dyes that sit well next
// to the red header: vermilion, indigo, ochre, plum, pine.
const UNITS = [
  { title: "פתיחה",        emoji: "🌸", from: 1,  to: 4,  color: "#C0362A" },
  { title: "דקדוק בסיסי",  emoji: "📖", from: 5,  to: 8,  color: "#2F5573" },
  { title: "פעלים",        emoji: "✍️", from: 9,  to: 13, color: "#96600F" },
  { title: "מתקדם",        emoji: "🏆", from: 14, to: 17, color: "#6C4A78" },
  { title: "למטיילים",     emoji: "🗾", from: 18, to: 23, color: "#4C6B38" },
  { title: "שיחה בטיול",   emoji: "🎒", from: 24, to: 30, color: "#C0362A" },
];

// Build the flat list of items (header / node) just like buildPathItems()
function buildPathItems(lessons, completedIds) {
  const items = [];
  // The first lesson that isn't finished. Every lesson stays open; this only
  // points at the natural next one.
  const current = lessons.find((l) => !completedIds.has(l.id));
  for (const unit of UNITS) {
    const unitLessons = lessons.filter(l => l.id >= unit.from && l.id <= unit.to);
    const completedInUnit = unitLessons.reduce(
      (n, l) => n + (completedIds.has(l.id) ? 1 : 0), 0,
    );
    items.push({
      kind: "header",
      title: unit.title,
      emoji: unit.emoji,
      done: completedInUnit,
      count: unitLessons.length,
      color: unit.color,
    });
    for (const lesson of unitLessons) {
      const state = completedIds.has(lesson.id) ? "completed" : lesson === current ? "current" : "open";
      items.push({ kind: "node", lesson, state, last: lesson === unitLessons[unitLessons.length - 1] });
    }
  }
  return items;
}

function renderUnitHeader(item) {
  return el("section", { class: "unit", style: { "--unit": item.color } },
    el("span", { class: "unit__emoji", "aria-hidden": "true" }, item.emoji),
    el("div", { class: "unit__text" },
      el("h2", { class: "unit__title" }, item.title),
      el("div", { class: "unit__bar", "aria-hidden": "true" },
        el("span", { style: { width: `${(item.done / item.count) * 100}%` } })),
      el("p", { class: "unit__count" }, item.done === item.count ? "הושלם" : `${item.done} מתוך ${item.count} שיעורים`)));
}

// How far each stop sits from the right edge, in steps: a winding path.
const BENDS = [0, 1, 2, 1];

// Stepping stones from this stop to the next one.
function stones(from, to) {
  return el("span", { class: "stop__stones", "aria-hidden": "true" }, [0.41, 0.5, 0.59].map((t) =>
    el("i", { style: { "--at": String(t), "--bend": String(from + (to - from) * t) } })));
}

function renderNode({ lesson, state, last }, n, router) {
  const bend = BENDS[n % BENDS.length];
  const done = state === "completed";
  const now = state === "current";
  return el("button", {
    type: "button",
    class: ["stop", `stop--${state}`],
    style: { "--bend": String(bend) },
    "aria-label": `${lesson.title}, ${lesson.number}${done ? ", הושלם" : now ? ", השיעור הבא שלך" : ""}`,
    onClick: () => router.go(`#/lesson/${lesson.id}`),
  },
    last ? null : stones(bend, BENDS[(n + 1) % BENDS.length]),
    el("span", { class: "stop__circle" },
      el("span", { class: "stop__emoji", "aria-hidden": "true" }, lesson.emoji || ""),
      done ? el("span", { class: "stop__done" }, icon("check")) : null),
    el("span", { class: "stop__label" },
      el("span", { class: "stop__number" }, now ? "ממשיכים מכאן" : lesson.number || ""),
      el("span", { class: "stop__title" }, lesson.title || "")));
}

function renderHeader({ streak, xp }) {
  return el("header", { class: "learn-header" },
    el("h1", { class: "learn-header__title" }, "Kimura"),
    el("div", { class: "learn-header__chips" },
      el("span", { class: "bg-stats-chip", "aria-label": `רצף ${streak} ימים` },
        el("span", { class: "chip-emoji", "aria-hidden": "true" }, "🔥"),
        el("span", { class: "chip-count" }, String(streak)),
      ),
      el("span", { class: "bg-stats-chip", "aria-label": `${xp} נקודות ניסיון` },
        el("span", { class: "chip-emoji", "aria-hidden": "true" }, "⭐"),
        el("span", { class: "chip-count" }, `${xp} XP`),
      ),
    ),
  );
}

function renderReviewCard(count, router) {
  const n = Math.min(count, SESSION_SIZE);
  return el("button", { type: "button", class: "review-card", onClick: () => router.go("#/review") },
    el("span", { class: "review-card__icon", "aria-hidden": "true" }, icon("mic")),
    el("span", {},
      el("span", { class: "review-card__title" }, "חזרה יומית בקול"),
      el("span", { class: "review-card__sub" }, n === 1 ? "משפט אחד מחכה לך" : `${n} משפטים מחכים לך`)));
}

export function Learn({ host, ctx }) {
  const { lessons = [], router } = ctx;
  const completedIds = getCompletedLessonIds();
  const items = buildPathItems(lessons, completedIds);

  let n = 0;
  const list = items.map((item) => (item.kind === "header" ? renderUnitHeader(item) : renderNode(item, n++, router)));

  const due = duePhrases(lessons, completedIds).length;
  if (due) list.unshift(renderReviewCard(due, router));

  const path = el("div", { class: "learn-path" }, el("div", { class: "learn-path__list" }, list));
  mount(host, el("div", { class: "learn-screen" }, renderHeader({ streak: getStreak(), xp: getTotalXP() }), path));

  // Open at the next lesson once it is further down than the first screen.
  const current = path.querySelector(".stop--current");
  if (current && completedIds.size) {
    const below = current.getBoundingClientRect().bottom - path.getBoundingClientRect().bottom;
    if (below > 0) path.scrollTop = below + path.clientHeight * 0.45;
  }
}
