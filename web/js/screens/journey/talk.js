// talk.js — TALK step: a role-play of the lesson's dialogue from the course
// booklets (data/dialogues.json). The app voices the other side and waits for
// the learner's lines.

import { el } from "../../dom.js";
import { speak, stopSpeaking } from "../../speaker.js";
import { icon } from "../../icons.js";
import { createSpeakPanel, micNote } from "../../speak-panel.js";

export function Talk({ hostEl, lesson, journey, ctx }) {
  const dialogue = ctx.dialogues[lesson.id];
  const roles = Object.keys(dialogue.roles);
  let panel = null;
  let run = 0; // bumped on every restart so a stale await can't add lines

  const markDone = (n) => journey.setStepProgress(n / dialogue.lines.length);
  const say = (line) => el("button", {
    type: "button", class: "tk-play", "aria-label": "השמע", onClick: () => { if (!panel) speak(line.ja); },
  }, icon("volume"));

  function bubble(line, mine, body) {
    return el("div", { class: ["tk-line", mine && "tk-line--mine"] },
      el("span", { class: "tk-who" }, mine ? "את/ה" : dialogue.roles[line.who]),
      body || [
        el("div", { class: "tk-text" },
          el("p", { class: "tk-romaji dir-ltr" }, line.romaji),
          el("p", { class: "tk-he" }, line.he)),
        say(line),
      ]);
  }

  function reset() {
    run++;
    if (panel) panel.destroy();
    panel = null;
    stopSpeaking();
  }

  function chooseRole() {
    reset();
    journey.onBackOverride = null; // back leaves the step
    journey.setContinueVisible(true);
    journey.setContinueLabel("דלג לחידון");
    journey.setContinueQuiet(true);
    const solo = roles.length === 1;
    hostEl.replaceChildren(el("div", { class: "lj-step lj-step--talk" },
      el("p", { class: "sp-lead" }, solo ? "מספרים סיפור ביפנית" : "שיחה ביפנית"),
      el("h2", { class: "tk-title" }, dialogue.title),
      el("p", { class: "tk-place" }, dialogue.place),
      el("p", { class: "sp-lead" }, solo ? "תראו משפט בעברית ותגידו אותו ביפנית." : "מי תהיו בשיחה?"),
      el("div", { class: "tk-roles" }, roles.map((r) =>
        el("button", { type: "button", class: "sp-btn sp-btn--primary", onClick: () => start(r) },
          solo ? "התחל" : dialogue.roles[r]))),
      micNote(),
    ));
  }

  async function start(me) {
    reset();
    const mine = run;
    // The pinned button would cover the microphone mid-conversation. The back
    // arrow returns to the role choice, where skipping is possible.
    journey.setContinueVisible(false);
    journey.onBackOverride = () => { chooseRole(); return true; };
    const list = el("div", { class: "tk-list" });
    const step = el("div", { class: "lj-step lj-step--talk" }, el("h2", { class: "tk-title" }, dialogue.title), list);
    hostEl.replaceChildren(step);
    const show = (node) => {
      list.append(node);
      requestAnimationFrame(() => node.scrollIntoView({ behavior: "smooth", block: "center" }));
    };

    for (const [n, line] of dialogue.lines.entries()) {
      markDone(n);
      if (line.who !== me) {
        show(bubble(line, false));
        await speak(line.ja);
      } else {
        await new Promise((next) => {
          const go = el("button", { type: "button", class: "sp-btn", onClick: next }, "דילוג על השורה");
          panel = createSpeakPanel({
            phrase: line,
            recall: true,
            onResult: () => { go.textContent = "ממשיכים"; go.classList.add("sp-btn--primary"); },
          });
          show(bubble(line, true, [el("p", { class: "sp-prompt" }, line.he), panel.node, go]));
        });
        if (mine !== run) return;
        panel.destroy();
        panel = null;
        list.lastChild.replaceWith(bubble(line, true));
      }
      if (mine !== run) return;
    }

    markDone(dialogue.lines.length);
    journey.setContinueVisible(true);
    journey.setContinueLabel("לחידון");
    journey.setContinueQuiet(false);
    const other = roles.find((r) => r !== me);
    show(el("div", { class: "tk-end" },
      el("p", { class: "sp-feedback sp-feedback--great" }, roles.length === 1 ? "סיפרת את זה ביפנית!" : "ניהלת שיחה ביפנית!"),
      el("button", { type: "button", class: "sp-btn", onClick: () => (other ? start(other) : start(me)) },
        other ? `החלפת תפקידים: ${dialogue.roles[other]}` : "עוד פעם")));
  }

  journey.onDispose(() => { reset(); journey.onBackOverride = null; });
  chooseRole();
}
