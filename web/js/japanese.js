// japanese.js — text helpers behind the speaking features.
//
// The course is written in romaji, but Japanese voices need Japanese script
// and speech recognition answers in kanji/kana. This module bridges the two:
//
//   toJapanese("Watashi wa sensei desu")  → "わたしはせんせいです"  (for TTS)
//   romajiKey("Ko-hi-") === romajiKey("koohii")                    (typed answers)
//   scoreSpeech("Watashi wa sensei desu", ["私は先生です"])          (spoken answers)
//
// Pure functions only (no DOM), so tests/japanese.test.mjs runs them in Node.

// ── Kana tables ─────────────────────────────────────────────

const KANA = {
  あ: "a", い: "i", う: "u", え: "e", お: "o",
  か: "ka", き: "ki", く: "ku", け: "ke", こ: "ko",
  さ: "sa", し: "shi", す: "su", せ: "se", そ: "so",
  た: "ta", ち: "chi", つ: "tsu", て: "te", と: "to",
  な: "na", に: "ni", ぬ: "nu", ね: "ne", の: "no",
  は: "ha", ひ: "hi", ふ: "fu", へ: "he", ほ: "ho",
  ま: "ma", み: "mi", む: "mu", め: "me", も: "mo",
  や: "ya", ゆ: "yu", よ: "yo",
  ら: "ra", り: "ri", る: "ru", れ: "re", ろ: "ro",
  わ: "wa", を: "wo", ん: "n",
  が: "ga", ぎ: "gi", ぐ: "gu", げ: "ge", ご: "go",
  ざ: "za", じ: "ji", ず: "zu", ぜ: "ze", ぞ: "zo",
  だ: "da", ぢ: "ji", づ: "zu", で: "de", ど: "do",
  ば: "ba", び: "bi", ぶ: "bu", べ: "be", ぼ: "bo",
  ぱ: "pa", ぴ: "pi", ぷ: "pu", ぺ: "pe", ぽ: "po", ゔ: "bu",
  ふぁ: "fa", ふぃ: "fi", ふぇ: "fe", ふぉ: "fo",
  てぃ: "ti", でぃ: "di", うぃ: "wi", うぇ: "we", うぉ: "wo",
  しぇ: "she", じぇ: "je", ちぇ: "che",
  ゔぁ: "ba", ゔぃ: "bi", ゔぇ: "be", ゔぉ: "bo",
};
for (const [k, r] of Object.entries({
  き: "ky", ぎ: "gy", に: "ny", ひ: "hy", び: "by", ぴ: "py", み: "my", り: "ry",
  し: "sh", ち: "ch", じ: "j",
})) {
  KANA[k + "ゃ"] = r + "a"; KANA[k + "ゅ"] = r + "u"; KANA[k + "ょ"] = r + "o";
}

const ROMAJI = {};
for (const [k, r] of Object.entries(KANA)) if (!(r in ROMAJI)) ROMAJI[r] = k;

const toHiragana = (s) =>
  s.replace(/[\u30a1-\u30f6]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0x60));
const toKatakana = (s) =>
  s.replace(/[\u3041-\u3096]/g, (c) => String.fromCharCode(c.charCodeAt(0) + 0x60));

export const hasJapanese = (s) => /[\u3040-\u30ff\u4e00-\u9fff]/.test(String(s || ""));
export const hasHebrew = (s) => /[\u0590-\u05ff]/.test(String(s || ""));

function kanaToRomaji(text) {
  const s = toHiragana(text);
  let out = "";
  let geminate = false;
  for (let i = 0; i < s.length; ) {
    if (s[i] === "っ") { geminate = true; i++; continue; }
    const two = KANA[s.slice(i, i + 2)];
    const r = two && s.length > i + 1 ? two : KANA[s[i]];
    if (r) {
      out += (geminate && /^[^aiueon]/.test(r) ? r[0] : "") + r;
      i += two && s.length > i + 1 ? 2 : 1;
    } else {
      out += s[i++]; // kanji, "ー", spaces — romajiKey() deals with them
    }
    geminate = false;
  }
  return out;
}

// One romaji word → hiragana, or null when it isn't valid Japanese ("Love").
function wordToKana(word) {
  let w = word.toLowerCase().replace(/tch/g, "cch").replace(/m(?=[bp])/g, "n")
    .replace(/m$/, "mu"); // "Kim"
  let out = "";
  while (w) {
    if (w[0] === "-") { out += "ー"; w = w.slice(1); continue; }
    if (w[0] === "'") { w = w.slice(1); continue; }
    if (w[0] === w[1] && /[^aiueon]/.test(w[0])) { out += "っ"; w = w.slice(1); continue; }
    let hit = null;
    for (const n of [3, 2, 1]) {
      const kana = ROMAJI[w.slice(0, n)];
      if (kana && w.length >= n) { hit = [n, kana]; break; }
    }
    if (!hit) return null;
    out += hit[1];
    w = w.slice(hit[0]);
  }
  return out;
}

// ── Numbers (the course writes "7 ji"; recognizers write "7時") ──────

const DIGIT = ["", "ichi", "ni", "san", "yon", "go", "roku", "nana", "hachi", "kyuu"];

export function numberToRomaji(n) {
  n = Number(n);
  if (!Number.isInteger(n) || n < 0 || n > 99999) return String(n);
  if (n === 0) return "zero";
  const unit = (d, name, irregular = {}) =>
    d === 0 ? "" : irregular[d] || (d === 1 ? name : `${DIGIT[d]} ${name}`);
  return [
    n >= 10000 ? `${DIGIT[Math.floor(n / 10000)]} man` : "",
    unit(Math.floor(n / 1000) % 10, "sen", { 3: "san zen", 8: "hassen" }),
    unit(Math.floor(n / 100) % 10, "hyaku", { 3: "san byaku", 6: "roppyaku", 8: "happyaku" }),
    unit(Math.floor(n / 10) % 10, "juu"),
    DIGIT[n % 10],
  ].filter(Boolean).join(" ");
}

// Hours use their own readings for 4, 7 and 9: yo-ji, shichi-ji, ku-ji.
function hourToRomaji(n) {
  return numberToRomaji(n)
    .replace(/yon$/, "yo").replace(/nana$/, "shichi").replace(/kyuu$/, "ku");
}

const asciiDigits = (s) =>
  s.replace(/[０-９]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0xfee0));

const TSU = ["", "ひと", "ふた", "みっ", "よっ", "いつ", "むっ", "なな", "やっ", "ここの"];

function expandNumbers(s) {
  return asciiDigits(s)
    .replace(/(?<!\d)([1-9])つ/g, (_, d) => `${TSU[d]}つ`) // recognizers write ひとつ as 1つ
    .replace(/(\d),(?=\d{3})/g, "$1")
    .replace(/[¥￥](\d+)/g, "$1 en")
    .replace(/(\d+)(?=\s*(?:ji\b|じ|時))/g, (_, n) => ` ${hourToRomaji(n)} `)
    .replace(/\d+/g, (n) => ` ${numberToRomaji(n)} `);
}

// ── Kanji the recognizer is likely to return for this course ─────────

const KANJI = Object.entries({
  お早うございます: "おはようございます", お早う: "おはよう", 今日は: "こんにちは", 今晩は: "こんばんは",
  有難う: "ありがとう", 有り難う: "ありがとう", 済みません: "すいません", すみません: "すいません",
  お休みなさい: "おやすみなさい", お休み: "おやすみ", 頂きます: "いただきます", ご馳走様: "ごちそうさま",
  ご馳走さま: "ごちそうさま", お疲れ様: "おつかれさま", お疲れさま: "おつかれさま", 初めまして: "はじめまして", 始めまして: "はじめまして",
  宜しく: "よろしく", お願い: "おねがい", 行って来ます: "いってきます", 行ってらっしゃい: "いってらっしゃい",
  私: "わたし", 貴方: "あなた", 先生: "せんせい", 学生: "がくせい", 友達: "ともだち", 子供: "こども", お母さん: "おかあさん",
  山田: "やまだ", 太郎: "たろう", 田中: "たなか", 鈴木: "すずき", 本田: "ほんだ", 木村: "きむら", 竹田: "たけだ", 武田: "たけだ", 金さん: "きむさん",
  日本: "にほん", 韓国: "かんこく", 中国: "ちゅうごく", 東京: "とうきょう", 語: "ご", 人: "じん", 円: "えん",
  時計: "とけい", 鞄: "かばん", 傘: "かさ", 財布: "さいふ", 靴: "くつ", 帽子: "ぼうし", 本: "ほん", 新聞: "しんぶん",
  何時: "なんじ", 何も: "なにも", 何人: "なにじん", 何: "なん", 時半: "じはん", 時: "じ", 半: "はん", 今: "いま", 毎日: "まいにち", 昨日: "きのう", 今日: "きょう", 朝: "あさ",
  朝ご飯: "あさごはん", 朝御飯: "あさごはん", 昼ご飯: "ひるごはん", 晩ご飯: "ばんごはん", ご飯: "ごはん", 仕事: "しごと", 家: "うち", 車: "くるま", 海: "うみ",
  食べ: "たべ", 飲み: "のみ", 飲む: "のむ", 読み: "よみ", 読む: "よむ", 見せ: "みせ", 見: "み", 起き: "おき", 寝: "ね", 話し: "はなし", 話す: "はなす",
  聞き: "きき", 聴き: "きき", 聞く: "きく", 行き: "いき", 行く: "いく", 帰り: "かえり", 帰る: "かえる", 来ま: "きま", 来る: "くる", 勉強: "べんきょう",
  入って: "はいって", 有り: "あり", 居: "い", 下さい: "ください", 映画: "えいが", 音楽: "おんがく", 料理: "りょうり", 街: "まち", 町: "まち",
  魚: "さかな", お肉: "おにく", 豚肉: "ぶたにく", 牛肉: "ぎゅうにく", 肉: "にく", 卵: "たまご", 玉子: "たまご", 海老: "えび", お蕎麦: "おそば", 蕎麦: "そば", 注文: "ちゅうもん", 乳産物: "にゅうさんぶつ",
  お茶: "おちゃ", 紅茶: "こうちゃ", お酒: "おさけ", 酒: "さけ", 炭酸水: "たんさんすい", お水: "おみず", 水: "みず", お箸: "おはし", 砂糖: "さとう", 塩: "しお", 胡椒: "こしょう", お会計: "おかいけい", お勧め: "おすすめ", お薦め: "おすすめ",
  美味し: "おいし", 可愛い: "かわいい", 凄い: "すごい", 面白い: "おもしろい", 大きい: "おおきい", 小さい: "ちいさい", 暑い: "あつい", 熱い: "あつい", 寒い: "さむい", 綺麗: "きれい", 楽しい: "たのしい", 近い: "ちかい", 遠い: "とおい",
  駅: "えき", 空港: "くうこう", 銀行: "ぎんこう", 病院: "びょういん", 神社: "じんじゃ", お寺: "おてら", 警察: "けいさつ", 公園: "こうえん", 猫: "ねこ", 近く: "ちかく", 隣: "となり", 上: "うえ", 下: "した", 前: "まえ", 後ろ: "うしろ",
  一: "いち", 二: "に", 三: "さん", 四: "よん", 五: "ご", 六: "ろく", 七: "なな", 八: "はち", 九: "きゅう", 十: "じゅう", 百: "ひゃく", 千: "せん",
  試着: "しちゃく", 探し: "さがし", 両替: "りょうがえ", 現金: "げんきん", お金: "おかね", 大丈夫: "だいじょうぶ", 自転車: "じてんしゃ", atm: "えーてぃーえむ",
  会社員: "かいしゃいん", 自営業: "じえいぎょう", 弁護士: "べんごし", 看護師: "かんごし", 看護士: "かんごし", 公務員: "こうむいん", 医者: "いしゃ", 美容師: "びようし", 働い: "はたらい",
  外国: "がいこく", 英語: "えいご", 和食: "わしょく", 洋食: "ようしょく", 鶏肉: "とりにく", 鳥肉: "とりにく", 乳製品: "にゅうせいひん", 野菜: "やさい", 果物: "くだもの", 小麦粉: "こむぎこ",
  牛乳: "ぎゅうにゅう", 豆乳: "とうにゅう", 日本酒: "にほんしゅ", 取り皿: "とりざら", お寿司: "おすし", 寿司: "すし", 味噌汁: "みそしる", みそ汁: "みそしる", 抹茶: "まっちゃ",
  誰: "だれ", 良く: "よく", 良い: "いい", 無い: "ない", 渋谷: "しぶや", 新宿: "しんじゅく", 温泉: "おんせん", 走り: "はしり", 食べられ: "たべられ", gu: "じーゆー",
  一つ: "ひとつ", 二つ: "ふたつ", 三つ: "みっつ", 四つ: "よっつ", 五つ: "いつつ", 六つ: "むっつ", 七つ: "ななつ", 八つ: "やっつ", 九つ: "ここのつ", 万: "まん",
  Google: "ぐーぐる", google: "ぐーぐる", Instagram: "いんすたぐらむ",
}).sort((a, b) => b[0].length - a[0].length);

function readKanji(s) {
  for (const [k, v] of KANJI) if (s.includes(k)) s = s.split(k).join(v);
  return s;
}

// ── Comparison key ──────────────────────────────────────────
// Folds spellings that sound the same (or that the course itself spells more
// than one way): ko-hi-/koohii, wo/o, Honda/Homda, particle は/wa, wapuro
// long vowels. It does NOT fold real differences such as masu/masen.

export function romajiKey(text) {
  let s = expandNumbers(String(text ?? "")).normalize("NFKC").toLowerCase();
  if (hasJapanese(s)) s = kanaToRomaji(readKanji(s));
  return s
    .normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z\u4e00-\u9fff]/g, "")
    .replace(/tch/g, "cch")
    .replace(/(^|[^ts])si/g, "$1shi").replace(/tu/g, "tsu").replace(/hu/g, (m, i, all) => (/[sc]/.test(all[i - 1] || "") ? m : "fu"))
    .replace(/fuo/g, "fo")
    .replace(/m(?=[bp])/g, "n")
    .replace(/(^|[^cs])h(?=[ae])/g, (_, p) => p + "H") // は/へ may be particles
    .replace(/Ha/g, "wa").replace(/He/g, "e")
    .replace(/(^|[^a-z]|[aiueon])wo/g, "$1o")
    .replace(/ou/g, "o")
    .replace(/([aiueo])\1+/g, "$1");
}

// ── Romaji → Japanese script for the voice ──────────────────

const lexicon = new Map(); // romajiKey → Japanese, learned from the lessons

const PARTICLES = { wa: "は", wo: "を", e: "へ" };

export function learnLexicon(lessons) {
  for (const l of lessons || []) {
    for (const v of [...(l.vocabulary || []), ...(l.examples || [])]) {
      const { romaji = "", japanese = "" } = v;
      // Skip "Tabemasu / Tabemasen", "8 = hachi" and similar compound rows.
      if (!hasJapanese(japanese) || /[/=():]/.test(romaji + japanese)) continue;
      const key = romajiKey(romaji);
      if (key && !lexicon.has(key)) lexicon.set(key, japanese);
    }
  }
}

// Returns null when the text isn't romaji (an English word, a stray label).
export function toJapanese(text) {
  const src = String(text ?? "").trim();
  if (!src) return null;
  if (hasJapanese(src)) return src;
  const whole = lexicon.get(romajiKey(src));
  if (whole) return whole;

  let out = "";
  const tokens = expandNumbers(src).match(/[A-Za-z'-]+|[.,?!]+/g) || [];
  const words = tokens.filter((t) => /[a-z]/i.test(t));
  if (!words.length) return null;
  for (const t of tokens) {
    if (!/[a-z]/i.test(t)) { out += t[0] === "?" ? "？" : t[0] === "," ? "、" : "。"; continue; }
    const w = t.replace(/^['-]+|'+$/g, "").toLowerCase();
    // A lone particle is read out as it sounds; inside a sentence it is spelled.
    if (words.length > 1 && out && PARTICLES[w]) { out += PARTICLES[w]; continue; }
    const known = lexicon.get(romajiKey(w));
    const kana = known || wordToKana(w);
    if (!kana) return null;
    out += !known && w.includes("-") ? toKatakana(kana) : kana;
  }
  return out;
}

// ── Scoring ─────────────────────────────────────────────────

// Cheapest alignment of the expected key inside what was heard. A kanji we
// couldn't read stands for up to four unknown letters at a small cost, so an
// unusual spelling doesn't fail an otherwise good answer.
function align(expected, heard) {
  const n = expected.length, m = heard.length;
  const cost = Array.from({ length: n + 1 }, () => new Array(m + 1).fill(Infinity));
  const from = Array.from({ length: n + 1 }, () => new Array(m + 1).fill(null));
  cost[0][0] = 0;
  const relax = (i, j, c, step) => { if (c < cost[i][j]) { cost[i][j] = c; from[i][j] = step; } };
  for (let i = 0; i <= n; i++) {
    for (let j = 0; j <= m; j++) {
      const c = cost[i][j];
      if (i < n) relax(i + 1, j, c + 1, [i, j, false]);
      if (j < m) relax(i, j + 1, c + 1, [i, j, false]);
      if (i < n && j < m) {
        const same = expected[i] === heard[j];
        relax(i + 1, j + 1, c + (same ? 0 : 1), [i, j, same]);
        if (heard[j] > "\u4dff") {
          for (let k = 1; k <= 4 && i + k <= n; k++) relax(i + k, j + 1, c + 0.35 * k, [i, j, true]);
        }
      }
    }
  }
  const matched = new Array(n).fill(false);
  for (let i = n, j = m; i || j; ) {
    const [pi, pj, ok] = from[i][j];
    if (ok) for (let k = pi; k < i; k++) matched[k] = true;
    i = pi; j = pj;
  }
  return { distance: cost[n][m], matched };
}

// expected: romaji sentence. alternatives: transcripts, best first.
// japanese: the same sentence in kana; the course romaji sometimes drops a
// letter ("roboto" for ロボット), and saying it right must still pass.
// → { score 0..1, level: "great"|"close"|"retry", heard, words: [{text, ok}] }
export function scoreSpeech(expected, alternatives, japanese = "") {
  const words = String(expected).split(/\s+/).filter((w) => /[a-z0-9]/i.test(w));
  const target = romajiKey(expected);
  let best = null;
  const spelled = japanese && (alternatives || []).find((h) => romajiKey(h) === romajiKey(japanese));
  if (spelled) return { score: 1, level: "great", heard: spelled, words: words.map((text) => ({ text, ok: true })) };
  for (const heard of alternatives || []) {
    const key = romajiKey(heard);
    if (!key || !target) continue;
    const { distance, matched } = align(target, key);
    const score = Math.max(0, 1 - distance / Math.max(target.length, 1));
    if (!best || score > best.score) best = { score, heard, matched };
  }
  if (!best) return { score: 0, level: "retry", heard: "", words: words.map((text) => ({ text, ok: false })) };

  // Map letters back to words. Long vowels can merge across a word boundary,
  // so scale positions by key length instead of assuming the keys add up.
  const lens = words.map((w) => Math.max(romajiKey(w).length, 1));
  const scale = target.length / lens.reduce((a, b) => a + b, 0);
  let pos = 0;
  const marked = words.map((text, i) => {
    const a = Math.round(pos * scale);
    pos += lens[i];
    const part = best.matched.slice(a, Math.max(a + 1, Math.round(pos * scale)));
    return { text, ok: part.filter(Boolean).length / part.length >= 0.7 };
  });
  const level = best.score >= 0.85 ? "great" : best.score >= 0.6 ? "close" : "retry";
  return { score: best.score, level, heard: best.heard, words: marked };
}

// Typed answers. "close" = one letter off in a word-length answer; it is shown
// as "almost", never as correct.
export function checkTyped(input, answer) {
  if (hasHebrew(answer)) {
    const plain = (s) => String(s).trim().replace(/[.?!]+$/, "").replace(/\s+/g, " ");
    return plain(input) === plain(answer) ? "correct" : "wrong";
  }
  const a = romajiKey(input), b = romajiKey(answer);
  if (!a) return "wrong";
  if (a === b) return "correct";
  return b.length >= 6 && align(b, a).distance <= 1 ? "close" : "wrong";
}
