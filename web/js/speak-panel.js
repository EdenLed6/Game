// speak-panel.js — "listen, say it, see how it went" for one phrase.
// Shared by the lesson's speaking step, the dialogues and the daily review.
//
//   const panel = createSpeakPanel({ phrase, recall, onResult });
//   host.append(panel.node);   panel.destroy() when leaving
//
// recall: true hides the Japanese until the learner answers or asks for it.
// onResult("great" | "close" | "retry") runs after each attempt; once a
// phrase was said well, later attempts are for fun and aren't reported.

import { el } from "./dom.js";
import { icon } from "./icons.js";
import { play as sound } from "./sfx.js";
import { speak, stopSpeaking, SLOW } from "./speaker.js";
import { canRecognize, canRecord, listen, record } from "./recognizer.js";
import { scoreSpeech } from "./japanese.js";

const FEEDBACK = {
  great: "מצוין, הבנו אותך!",
  close: "כמעט! שימו לב למילים המסומנות",
  retry: "עוד לא הבנו. הקשיבו ונסו שוב",
};
const TROUBLE = {
  silent: "לא שמענו כלום. נסו שוב, קרוב יותר לטלפון.",
  denied: "אין גישה למיקרופון. אפשרו אותו בהגדרות הדפדפן, או תרגלו בקול ודרגו לבד.",
  offline: "אין כרגע חיבור לזיהוי הדיבור. אפשר להקליט ולהשוות לבד.",
  unavailable: "הדפדפן הזה לא תומך בזיהוי דיבור. אפשר להקליט ולהשוות לבד.",
};

export function createSpeakPanel({ phrase, recall = false, onResult = () => {} }) {
  let active = null;      // running listen()/record()
  let recordingUrl = null;
  let selfOnly = false;   // no usable microphone → learner rates themselves
  let compareOnly = false;
  let passed = false;
  let destroyed = false;

  const chips = el("p", { class: "sp-words dir-ltr", lang: "ja-Latn" });
  const kana = el("p", { class: "sp-kana dir-ltr", lang: "ja" }, phrase.ja);
  const model = el("div", { class: "sp-model" }, chips, kana);
  const feedback = el("p", { class: "sp-feedback", role: "status" });
  const heard = el("p", { class: "sp-heard" });
  const extra = el("div", { class: "sp-row" });
  const micIcon = el("span", { class: "sp-mic__icon", "aria-hidden": "true" }, icon("mic"));
  const micLabel = el("span", {}, "");
  const mic = el("button", { type: "button", class: "sp-mic", onClick: onMic }, micIcon, micLabel);
  const button = (label, onClick, primary) =>
    el("button", { type: "button", class: ["sp-btn", primary && "sp-btn--primary"], onClick }, label);

  const reveal = button([icon("eye"), "הצג תשובה"], () => { showModel(); speak(phrase.ja); });
  const listenRow = el("div", { class: "sp-row" },
    button([icon("volume"), "השמע"], () => play(1)),
    button([icon("slow"), "לאט"], () => play(SLOW)));

  const node = el("div", { class: "sp-panel" },
    model, recall ? reveal : null, listenRow, mic, feedback, heard, extra);

  function play(rate) {
    if (active) return;
    speak(phrase.ja, rate === 1 ? {} : { rate });
  }
  function showWords(words) {
    chips.replaceChildren(...words.flatMap(({ text, ok }) => [
      el("span", { class: ok === undefined ? "sp-word" : ok ? "sp-word sp-word--ok" : "sp-word sp-word--miss" }, text), " ",
    ]));
  }
  function showModel() {
    model.hidden = false;
    listenRow.hidden = false;
    reveal.hidden = true;
  }
  function setMic(state) {
    mic.classList.toggle("sp-mic--on", state === "on");
    micIcon.replaceChildren(icon(state === "on" ? "stop" : "mic"));
    micLabel.textContent = state === "on" ? "מקשיבים... לחצו לסיום"
      : state === "again" ? "עוד פעם"
      : compareOnly || !canRecognize() ? "הקליטו את עצמכם" : "דברו";
  }
  function setFeedback(text, level = "") {
    feedback.textContent = text;
    feedback.className = `sp-feedback ${level && `sp-feedback--${level}`}`;
  }
  function report(level) {
    if (passed) return;
    passed = level === "great";
    onResult(level);
  }
  function dropRecording() {
    if (recordingUrl) URL.revokeObjectURL(recordingUrl);
    recordingUrl = null;
  }

  function askSelf() {
    const rate = (level, text) => () => { extra.replaceChildren(); setFeedback(text, level); setMic("again"); report(level); };
    extra.replaceChildren(
      recordingUrl ? button([icon("play"), "ההקלטה שלי"], () => { stopSpeaking(); new Audio(recordingUrl).play().catch(() => {}); }) : "",
      button("נשמע דומה", rate("great", "יופי! ממשיכים"), true),
      button("עוד לא", rate("retry", "זה בסדר. המשפט יחזור אליכם בחזרה היומית")),
    );
  }

  async function onMic() {
    if (active) { active.stop(); return; }
    stopSpeaking();
    dropRecording();
    extra.replaceChildren();
    heard.textContent = "";
    setFeedback("");

    const recognizing = canRecognize() && !compareOnly;
    active = recognizing ? listen() : record();
    setMic("on");
    const result = await active.done;
    active = null;
    if (destroyed) { if (result.url) URL.revokeObjectURL(result.url); return; }

    if (result.status !== "ok") {
      setMic("again");
      setFeedback(TROUBLE[result.status] || "", "retry");
      if (result.status === "offline" || result.status === "unavailable") {
        compareOnly = true;
        setMic("idle");
      }
      if (result.status === "denied" || (compareOnly && !canRecord())) { selfOnly = true; startSelfOnly(); }
      return;
    }
    showModel();
    setMic("again");
    if (!recognizing) {
      recordingUrl = result.url;
      setFeedback("הקשיבו להקלטה ולמקור. נשמע דומה?");
      askSelf();
      return;
    }
    const s = scoreSpeech(phrase.romaji, result.alternatives, phrase.ja);
    showWords(s.words);
    setFeedback(FEEDBACK[s.level], s.level);
    heard.replaceChildren("שמענו: ", el("bdi", { lang: "ja" }, s.heard || result.alternatives[0] || ""));
    sound(s.level === "retry" ? "wrong" : s.level === "great" ? "right" : "tap");
    report(s.level);
    if (s.level !== "great") play(SLOW);
    feedback.scrollIntoView({ behavior: "smooth", block: "center" });
  }

  function startSelfOnly() {
    mic.hidden = true;
    showModel();
    askSelf();
  }

  showWords(phrase.romaji.split(/\s+/).map((text) => ({ text })));
  if (recall) { model.hidden = true; listenRow.hidden = true; }
  setMic("idle");
  if (!canRecognize() && !canRecord()) {
    selfOnly = true;
    mic.hidden = true;
    setFeedback("אמרו בקול, ואז השוו להשמעה.");
    if (!recall) askSelf();
    else reveal.addEventListener("click", askSelf);
  }

  return {
    node,
    play: () => play(1),
    destroy() {
      destroyed = true;
      if (active) active.cancel();
      stopSpeaking();
      dropRecording();
    },
  };
}

// Shown once per screen, wherever the microphone is offered.
export function micNote() {
  if (!canRecognize() && !canRecord()) return null;
  return el("p", { class: "sp-note" }, canRecognize()
    ? "הזיהוי נעשה בשירות הדיבור של הדפדפן. קימורה לא שומרת הקלטות."
    : "ההקלטה נשארת במכשיר ונמחקת כשממשיכים.");
}
