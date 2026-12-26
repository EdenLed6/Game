// recognizer.js — listening to the learner.
//
// Two ways, because browsers differ:
//   listen()  — speech recognition (Chrome and Samsung on Android, Chrome and
//               Edge on desktop, Safari). Audio is processed by the browser's
//               own speech service.
//   record()  — plain recording for the learner to compare by ear. Used where
//               recognition is missing, e.g. a home-screen app on iPhone.
//               The recording stays in memory and is never sent or saved.

const Recognition = typeof window !== "undefined"
  && (window.SpeechRecognition || window.webkitSpeechRecognition);

let blocked = false; // the browser has the API but refuses to run it

export const canRecognize = () => !!Recognition && !blocked;
export const canRecord = () =>
  typeof MediaRecorder !== "undefined" && !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia);

// → { done: Promise<{ status, alternatives }>, stop(), cancel() }
// status: "ok" | "silent" | "denied" | "offline" | "unavailable" | "cancelled"
export function listen() {
  const rec = new Recognition();
  rec.lang = "ja-JP";
  rec.maxAlternatives = 5;
  rec.interimResults = false;
  rec.continuous = false;

  let finish;
  let timer;
  const done = new Promise((resolve) => {
    finish = (status, alternatives = []) => { clearTimeout(timer); resolve({ status, alternatives }); };
  });
  rec.onresult = (e) => {
    const last = e.results[e.results.length - 1];
    finish("ok", Array.from(last, (a) => a.transcript));
  };
  rec.onerror = (e) => {
    if (e.error === "not-allowed") finish("denied");
    else if (e.error === "service-not-allowed" || e.error === "language-not-supported") { blocked = true; finish("unavailable"); }
    else if (e.error === "network") finish("offline");
    else if (e.error === "audio-capture") finish("denied");
    else finish("silent");
  };
  rec.onend = () => finish("silent"); // no-op when a result already arrived
  timer = setTimeout(() => { try { rec.abort(); } catch {} finish("silent"); }, 12000);
  try { rec.start(); } catch { blocked = true; finish("unavailable"); }
  return {
    done,
    stop: () => { try { rec.stop(); } catch {} },
    cancel: () => { finish("cancelled"); try { rec.abort(); } catch {} },
  };
}

// → same shape; on "ok" the result carries `url`, a playable recording.
// The caller revokes the url.
export function record() {
  let recorder = null;
  let stream = null;
  let ended = false;
  let finish;
  const done = new Promise((resolve) => { finish = resolve; });
  const release = () => { if (stream) stream.getTracks().forEach((t) => t.stop()); };
  const stop = () => {
    ended = true;
    if (recorder && recorder.state === "recording") recorder.stop();
  };

  navigator.mediaDevices.getUserMedia({ audio: true }).then((s) => {
    stream = s;
    if (ended) { release(); finish({ status: "cancelled" }); return; }
    const chunks = [];
    recorder = new MediaRecorder(s);
    recorder.ondataavailable = (e) => { if (e.data.size) chunks.push(e.data); };
    recorder.onstop = () => {
      release();
      finish(chunks.length
        ? { status: "ok", url: URL.createObjectURL(new Blob(chunks, { type: recorder.mimeType })) }
        : { status: "silent" });
    };
    recorder.start();
    setTimeout(stop, 12000);
  }).catch(() => finish({ status: "denied" }));

  return { done, stop, cancel: () => { finish({ status: "cancelled" }); stop(); } };
}
