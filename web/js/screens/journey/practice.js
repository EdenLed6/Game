// practice.js — PRACTICE step: one card at a time.
//
// Answers are built from tiles (tiles.js). Whoever wants a harder round can
// switch to typing; the choice is remembered. Typed answers go through
// checkTyped(), which accepts any common romaji spelling as well as kana.
//
// The dock's main button is "check" and then "next"; peeking is always
// allowed and never counts against the learner.

import { el } from "../../dom.js";
import { speak } from "../../speaker.js";
import { checkTyped, hasHebrew, toJapanese } from "../../japanese.js";
import { buildTiles, inPlace } from "../../tiles.js";
import { icon, maru } from "../../icons.js";
import { play } from "../../sfx.js";
import { praise, almost, missed, soundButton, dirOf } from "../../feedback.js";

const SKIPPABLE_FROM = 10; // cards
const TYPING_KEY = "kimura.practice_typing";
const LEADING_EMOJI = /^(?:[\p{Extended_Pictographic}\p{Regional_Indicator}\u200d\ufe0f\u20e3]+)\s*/u;

function prefersTyping() {
  try { return localStorage.getItem(TYPING_KEY) === "1"; } catch { return false; }
}
function rememberTyping(on) {
  try { on ? localStorage.setItem(TYPING_KEY, "1") : localStorage.removeItem(TYPING_KEY); } catch { /* private mode */ }
}

function promptCard(card) {
  const text = card.prompt || "";
  const picture = (LEADING_EMOJI.exec(text) || [""])[0];
  const rest = text.slice(picture.length);
  // A Japanese prompt can be heard. English loanword prompts can't: the voice
  // would give the answer away or mangle the word.
  const sayable = /[a-z]/i.test(rest) && !/\d/.test(rest) && !hasHebrew(rest) && !/Japanglish/.test(card.promptLabel) && toJapanese(rest);
  return el("div", { class: "prompt" },
    picture ? el("div", { class: "prompt__picture", "aria-hidden": "true" }, picture.trim()) : null,
    el("p", { class: ["prompt__text", rest.length > 40 && "prompt__text--long"], dir: dirOf(rest) }, rest),
    sayable ? soundButton(rest) : null);
}

// ── Two ways to answer. Each returns { node, value(), lock(), focus() } ──

function tileAnswer(set, hebrew, onChange, romajiVoice) {
  if (set.mode === "choice") {
    let picked = null;
    const buttons = set.tiles.map((text) => el("button", {
      type: "button", class: "tile tile--choice", "aria-pressed": "false",
      onClick: () => {
        picked = text;
        buttons.forEach((b) => b.setAttribute("aria-pressed", String(b.textContent === text)));
        play("tap");
        romajiVoice(text);
        onChange(true);
      },
    }, text));
    return {
      node: el("div", { class: "choices", dir: "ltr" }, buttons),
      value: () => picked || "",
      lock: () => buttons.forEach((b) => {
        b.disabled = true;
        if (b.textContent === set.solution[0]) b.classList.add("tile--right");
        else if (b.textContent === picked) b.classList.add("tile--wrong");
      }),
    };
  }

  const placed = []; // indexes into set.tiles, in the learner's order
  const dir = hebrew ? "rtl" : "ltr";
  const line = el("div", { class: ["line", set.mode === "letters" && "line--letters", set.solution.join(" ").length > 24 && "line--long"], dir, "aria-label": "התשובה שלך" });
  let locked = false;
  const bank = set.tiles.map((text, i) => el("button", {
    type: "button", class: "tile",
    onClick: () => { if (!locked) { placed.push(i); update(); romajiVoice(text); } },
  }, text));

  function update() {
    play("tap");
    bank.forEach((b, i) => { b.disabled = placed.includes(i); });
    line.replaceChildren(...placed.map((i, at) => el("button", {
      type: "button", class: ["tile", "tile--placed", at === placed.length - 1 && "tile--new"], "aria-label": `${set.tiles[i]}, הסר`,
      onClick: () => { if (!locked) { placed.splice(placed.indexOf(i), 1); update(); } },
    }, set.tiles[i])));
    onChange(placed.length > 0);
  }

  return {
    node: el("div", { class: "build" }, line, el("div", { class: "bank", dir }, bank)),
    value: () => placed.map((i) => set.tiles[i]).join(set.join),
    lock: () => {
      locked = true;
      bank.forEach((b) => { b.disabled = true; });
      const fits = inPlace(placed.map((i) => set.tiles[i]), set.solution);
      [...line.children].forEach((t, at) => {
        t.disabled = true;
        t.classList.remove("tile--new");
        t.classList.add(fits[at] ? "tile--right" : "tile--wrong");
      });
    },
  };
}

function typedAnswer(card, onChange, onEnter) {
  const input = el("textarea", {
    class: "typed", rows: 2, dir: "auto", placeholder: card.inputHint || "כתבו את התשובה...",
    autocapitalize: "off", autocomplete: "off", spellcheck: false, enterkeyhint: "done", "aria-label": card.promptLabel || "תשובה",
    onInput: () => onChange(input.value.trim().length > 0),
    onKeydown: (e) => { if (e.key === "Enter" && !e.isComposing) { e.preventDefault(); onEnter(); } },
  });
  return {
    node: input,
    value: () => input.value,
    lock: () => { input.readOnly = true; input.blur(); },
    focus: () => requestAnimationFrame(() => input.focus()),
  };
}

export function Practice({ hostEl, lesson, journey }) {
  const cards = lesson.practiceCards || [];
  const total = cards.length;
  if (!total) { journey.advance(); return; }

  let index = 0;
  let streak = 0;
  let typing = prefersTyping();

  function render() {
    const card = cards[index];
    const isLast = index === total - 1;
    const hebrew = hasHebrew(card.answer);
    const set = buildTiles(card, cards);
    let done = false;

    // Hearing each piece as it is placed turns the exercise into listening
    // too. Digits stay silent: their sound is the question.
    const sayPiece = (text) => { if (!hebrew && !/^\d/.test(text)) speak(text); };
    const onChange = (ready) => journey.setContinueEnabled(ready);
    const useTiles = set && !typing;
    const answer = useTiles
      ? tileAnswer(set, hebrew, onChange, sayPiece)
      : typedAnswer(card, onChange, () => { if (!done && answer.value().trim()) check(); });

    const prompt = promptCard(card);

    function reveal(note) {
      done = true;
      requestAnimationFrame(() => (answer.node.querySelector(".line") || answer.node).scrollIntoView({ block: "nearest", behavior: "smooth" }));
      answer.lock();
      links.remove();
      journey.setSecond(null);
      journey.setStepProgress((index + 1) / total);
      journey.setNote({
        ...note,
        body: [
          el("p", { class: "note__answer" },
            el("bdi", {}, card.answer),
            card.audioText ? soundButton(card.audioText, { label: "השמע את התשובה" }) : null),
          card.answerSub ? el("p", { class: "note__sub", dir: dirOf(card.answerSub) }, card.answerSub) : null,
        ],
      });
      journey.setContinueLabel(isLast ? "לדיבור" : "הבא");
      journey.setContinueEnabled(true);
    }

    function check() {
      const value = answer.value();
      // Digits and number words compare equal, so copying the prompt of a
      // number card must not pass as an answer.
      const copied = value.trim().toLowerCase() === (card.prompt || "").toLowerCase();
      let result = copied ? "wrong" : checkTyped(value, card.answer || "");
      if (result === "correct") {
        streak++;
        prompt.append(maru());
        play("right");
        if (card.audioText) setTimeout(() => { if (done && cards[index] === card) speak(card.audioText); }, 450);
        reveal(praise(streak));
      } else {
        streak = 0;
        play("wrong");
        // With tiles, "one letter off" means another word (wa / wo), not a typo.
        reveal(result === "close" && !useTiles ? almost : missed);
      }
    }

    journey.onContinueOverride = () => {
      if (!done) { check(); return true; }
      if (isLast) return false;
      index++;
      render();
      return true;
    };

    const links = el("div", { class: "links" },
      set ? el("button", {
        type: "button", class: "link",
        onClick: () => { typing = !typing; rememberTyping(typing); render(); },
      }, icon(typing ? "tiles" : "keyboard"), typing ? "לבנות מאריחים" : "להקליד במקום") : null,
      total > SKIPPABLE_FROM && !isLast ? el("button", {
        type: "button", class: "link",
        onClick: () => { journey.onContinueOverride = null; journey.advance(); },
      }, "דלגו לדיבור") : null);

    journey.setNote(null);
    journey.setContinueLabel("בדיקה");
    journey.setContinueEnabled(false);
    journey.setSecond({ content: [icon("eye"), "גלה"], onClick: () => reveal({ tone: "plain", title: "התשובה" }) });
    journey.setStepProgress(index / total);

    hostEl.replaceChildren(el("div", { class: "lj-step lj-step--practice" },
      el("div", { class: "ask" },
        el("p", { class: "ask__count" }, `${index + 1} / ${total}`),
        el("h2", { class: "ask__label" }, card.promptLabel || "")),
      prompt, answer.node, links));
    hostEl.scrollTop = 0;
    if (answer.focus) answer.focus();
  }

  journey.onDispose(() => {
    index = -1; // stops a pending voice
    journey.onContinueOverride = null;
  });
  render();
}
