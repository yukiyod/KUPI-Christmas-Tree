/* ========================================
   KUPI Christmas Tree
   2026-12-06
   Ver.02

   ・Firebaseによるツリーの点灯
   ・きよしこの夜の23段階の進行
   ・現在と次の和音の表示
   ・歌詞の色付きハイライト
   ・スペースキーによる進行
   ・ガイドの表示切り替え
======================================== */

import { db, ready } from "./connect.js";

import {
  ref,
  query,
  orderByChild,
  startAt,
  onChildAdded,
  onValue
} from
  "https://www.gstatic.com/firebasejs/13.4.0/firebase-database.js";


// ========================================
// 1. 和音進行と歌詞
// ========================================

// parts  : 歌詞の発音位置
// chords : 対応する和音
// spaceAfter : 単語間に空白を入れる位置
// 位置は0から数える

const PHRASES = [

  // 1〜4

  {
    parts: [
      "き〜よ",
      "し〜",
      "こ〜のよ",
      "る"
    ],

    chords: [
      "T", "T", "T", "T"
    ],

    spaceAfter: [1]
  },


  // 5〜8

  {
    parts: [
      "ほ〜し",
      "は〜",
      "ひ〜か",
      "り〜"
    ],

    chords: [
      "D", "D", "T", "T"
    ],

    spaceAfter: [1]
  },


  // 9〜12

  {
    parts: [
      "す〜く",
      "い〜の",
      "み〜こ",
      "は〜"
    ],

    chords: [
      "S", "S", "T", "T"
    ],

    spaceAfter: [1]
  },


  // 13〜16

  {
    parts: [
      "ま〜ぶ",
      "ね〜の",
      "な〜か",
      "に"
    ],

    chords: [
      "S", "S", "T", "T"
    ],

    spaceAfter: [1]
  },


  // 17〜20

  {
    parts: [
      "ね〜む",
      "り〜た",
      "も",
      "う"
    ],

    chords: [
      "D", "D", "T", "T"
    ],

    spaceAfter: []
  },


  // 21〜23

  {
    parts: [
      "い〜と",
      "や〜す",
      "く〜"
    ],

    chords: [
      "T", "D", "T"
    ],

    spaceAfter: [0]
  }

];


// 6フレーズを23段階の進行に変換

const STEPS = PHRASES.flatMap(

  (phrase, phraseIndex) =>

    phrase.parts.map(

      (part, partIndex) => ({

        lyric: part,

        chord: phrase.chords[partIndex],

        phraseIndex,

        partIndex

      })

    )

);


// ========================================
// 2. HTMLの要素
// ========================================

const SVG_NS =
  "http://www.w3.org/2000/svg";

const stage =
  document.getElementById("stage");

const ornamentsGroup =
  document.getElementById("ornaments");

const topStar =
  document.getElementById("topStar");

const status =
  document.getElementById("connectionStatus");

const currentLabel =
  document.getElementById("currentLabel");

const currentChord =
  document.getElementById("currentChord");

const nextLabel =
  document.getElementById("nextLabel");

const nextChord =
  document.getElementById("nextChord");

const currentLyric =
  document.getElementById("currentLyric");

const nextLyric =
  document.getElementById("nextLyric");

const stepCounter =
  document.getElementById("stepCounter");

const prevButton =
  document.getElementById("prevStep");

const nextButton =
  document.getElementById("nextStep");

const toggleGuideButton =
  document.getElementById("toggleGuide");


// ========================================
// 3. ツリーの色
// ========================================

const COLORS = {

  T: [
    "#b9dcff",
    "#d8edff",
    "#f1f8ff"
  ],

  S: [
    "#b4e7b7",
    "#daf2b0",
    "#e9f6d0"
  ],

  D: [
    "#ffc17a",
    "#ffe19b",
    "#ffab86"
  ]

};

const ornaments = {

  T: [],
  S: [],
  D: []

};


// ========================================
// 4. 状態管理
// ========================================

// -1：スタート前
// 0〜22：演奏中
// 23：演奏終了

let currentStep = -1;

let guideVisible = true;

let renderedPhrase = -1;


const receivedEvents = new Set();

const shineTimers = new Map();

let serverOffset = 0;

let sessionStart = Date.now();

let unsubscribe = null;

let listenerVersion = 0;


// ========================================
// 5. サーバー時刻の補正
// ========================================

onValue(

  ref(db, ".info/serverTimeOffset"),

  snapshot => {

    serverOffset = snapshot.val() || 0;

  }

);

function serverNow() {

  return Date.now() + serverOffset;

}


// ========================================
// 6. ツリーの装飾を生成
// ========================================

function createOrnaments() {

  const rows = [

    { y: 210, halfWidth: 35, count: 3 },

    { y: 280, halfWidth: 85, count: 6 },

    { y: 355, halfWidth: 105, count: 6 },

    { y: 430, halfWidth: 145, count: 9 },

    { y: 505, halfWidth: 175, count: 9 },

    { y: 575, halfWidth: 205, count: 12 },

    { y: 645, halfWidth: 235, count: 12 },

    { y: 715, halfWidth: 260, count: 15 }

  ];

  const chordNames = ["T", "S", "D"];

  let index = 0;


  rows.forEach(row => {

    for (let i = 0; i < row.count; i++) {

      const ratio =

        (i + 1) / (row.count + 1);

      const x =

        400 - row.halfWidth

        + ratio * row.halfWidth * 2;

      const y =

        row.y + Math.sin(i * 1.8) * 12;

      const chord =

        chordNames[index % 3];

      const colorList = COLORS[chord];

      const color =

        colorList[Math.floor(index / 3) % 3];

      const radius =

        7 + (index % 3) * 1.5;

      const circle =

        document.createElementNS(

          SVG_NS,

          "circle"

        );

      circle.setAttribute("cx", x);

      circle.setAttribute("cy", y);

      circle.setAttribute("r", radius);

      circle.setAttribute("fill", color);

      circle.setAttribute("class", "ornament");

      circle.style.color = color;

      ornamentsGroup.appendChild(circle);

      ornaments[chord].push(circle);

      index++;

    }

  });

}


// ========================================
// 7. 装飾を光らせる
// ========================================

function shine(ornament) {

  ornament.classList.add("lit");

  ornament.classList.add("shine");


  if (shineTimers.has(ornament)) {

    clearTimeout(

      shineTimers.get(ornament)

    );

  }


  const timer = setTimeout(() => {

    ornament.classList.remove("shine");

    shineTimers.delete(ornament);

  }, 850);


  shineTimers.set(ornament, timer);

}


// ========================================
// 8. 和音に応じて点灯
// ========================================

function illuminateChord(chord) {

  const group = ornaments[chord];

  if (!group || !group.length) {

    return;

  }


  const unlit = group.filter(

    item => !item.classList.contains("lit")

  );


  let selected;


  if (unlit.length > 0) {

    selected = unlit[

      Math.floor(Math.random() * unlit.length)

    ];

  } else {

    selected = group[

      Math.floor(Math.random() * group.length)

    ];

  }


  shine(selected);


  const all = Object.values(ornaments).flat();


  const litCount = all.filter(

    item => item.classList.contains("lit")

  ).length;


  if (litCount === all.length) {

    topStar.classList.add("lit");

  }

}


// ========================================
// 9. Firebaseから演奏情報を受信
// ========================================

async function startListening() {

  const version = ++listenerVersion;

  try {

    await ready;


    // 古いリスナーの登録を防ぐ

    if (version !== listenerVersion) {

      return;

    }


    if (unsubscribe) {

      unsubscribe();

    }


    const eventsQuery = query(

      ref(db, "events"),

      orderByChild("timestamp"),

      startAt(sessionStart)

    );


    unsubscribe = onChildAdded(

      eventsQuery,

      snapshot => {

        if (version !== listenerVersion) {

          return;

        }

        if (receivedEvents.has(snapshot.key)) {

          return;

        }

        const data = snapshot.val();

        if (!data || !ornaments[data.chord]) {

          return;

        }

        if (data.timestamp < sessionStart) {

          return;

        }

        receivedEvents.add(snapshot.key);

        illuminateChord(data.chord);

      },

      error => {

        console.error("Receive error:", error);

        status.textContent =

          "ツリーの つうしんエラー";

      }

    );


  } catch (error) {

    console.error(error);

    status.textContent =

      "ツリーに つながりませんでした";

  }

}


// ========================================
// 10. 歌詞の文字列を生成
// ========================================

function phraseToText(phrase) {

  return phrase.parts.map(

    (part, index) => {

      if (phrase.spaceAfter.includes(index)) {

        return part + " ";

      }

      return part;

    }

  ).join("");

}


// ========================================
// 11. フレーズを画面に配置
// ========================================

function renderPhrase(phraseIndex) {

  const phrase = PHRASES[phraseIndex];

  currentLyric.replaceChildren();


  phrase.parts.forEach((part, index) => {

    const span = document.createElement("span");

    span.className = "lyric-part";

    span.dataset.part = index;

    span.textContent = part;

    currentLyric.appendChild(span);


    // 単語のまとまりに空白を入れる

    if (phrase.spaceAfter.includes(index)) {

      const space = document.createElement("span");

      space.className = "lyric-space";

      space.setAttribute("aria-hidden", "true");

      currentLyric.appendChild(space);

    }

  });


  renderedPhrase = phraseIndex;

}


// ========================================
// 12. 和音カードの色を設定
// ========================================

function setChordCard(element, chord) {

  element.classList.remove(

    "chord-T",

    "chord-S",

    "chord-D",

    "waiting",

    "end"

  );


  if (["T", "S", "D"].includes(chord)) {

    element.textContent = chord;

    element.classList.add("chord-" + chord);

  } else {

    element.textContent = "おしまい";

    element.classList.add("end");

  }

}


// ========================================
// 13. 和音カードの発音合図
// ========================================

function cueCurrentChord() {

  currentChord.classList.remove("cue");


  // 同じ和音が続く場合にも
  // アニメーションを再実行する

  void currentChord.offsetWidth;


  currentChord.classList.add("cue");

}


// ========================================
// 14. ガイドの表示を更新
// ========================================

function updateGuide(animate = false) {


  // ======================================
  // スタート前
  // ======================================

  if (currentStep === -1) {

    currentLabel.textContent =

      "もうすぐ はじまります";


    currentChord.className =

      "chord-card waiting";

    currentChord.textContent = "♪";


    nextLabel.textContent = "さいしょは";

    setChordCard(

      nextChord,

      STEPS[0].chord

    );


    currentLyric.textContent =

      "きよし このよる";


    nextLyric.textContent =

      "じゅんびを しよう";


    stepCounter.textContent =

      "スタートまえ";


    renderedPhrase = -1;


    prevButton.disabled = true;

    nextButton.disabled = false;

    nextButton.textContent = "スタート →";


    return;

  }


  // ======================================
  // 演奏終了
  // ======================================

  if (currentStep >= STEPS.length) {

    currentLabel.textContent =

      "おしまい";


    currentChord.className =

      "chord-card waiting";

    currentChord.textContent = "☆";


    nextLabel.textContent = "";

    setChordCard(nextChord, null);


    currentLyric.textContent =

      "Merry Christmas";


    nextLyric.textContent =

      "みんなで ひかりを ともしました";


    stepCounter.textContent =

      "演奏終了";


    renderedPhrase = -1;


    prevButton.disabled = false;

    nextButton.disabled = true;

    nextButton.textContent = "演奏終了";


    return;

  }


  // ======================================
  // 演奏中
  // ======================================

  const step = STEPS[currentStep];


  currentLabel.textContent =

    "いま おす ボタン";


  // 現在の和音

  setChordCard(

    currentChord,

    step.chord

  );


  if (animate) {

    cueCurrentChord();

  }


  // 次の和音

  const upcoming = STEPS[currentStep + 1];

  nextLabel.textContent = "つぎは";


  if (upcoming) {

    setChordCard(

      nextChord,

      upcoming.chord

    );

  } else {

    setChordCard(

      nextChord,

      null

    );

  }


  // ======================================
  // 歌詞
  // ======================================

  // フレーズが変わったときだけ
  // 歌詞を作り直す

  if (renderedPhrase !== step.phraseIndex) {

    renderPhrase(step.phraseIndex);

  }


  // 同じフレーズ内では
  // ハイライトだけ移動する

  currentLyric

    .querySelectorAll(".lyric-part")

    .forEach(span => {

      span.classList.remove(

        "highlight-T",

        "highlight-S",

        "highlight-D"

      );


      if (

        Number(span.dataset.part)

        === step.partIndex

      ) {

        span.classList.add(

          "highlight-" + step.chord

        );

      }

    });


  // 次のフレーズ

  const followingPhrase =

    PHRASES[step.phraseIndex + 1];


  nextLyric.textContent =

    followingPhrase

      ? phraseToText(followingPhrase)

      : "";


  // 現在の進行位置

  stepCounter.textContent =

    (currentStep + 1) + " / " + STEPS.length;


  prevButton.disabled = false;

  nextButton.disabled = false;


  if (currentStep === STEPS.length - 1) {

    nextButton.textContent = "演奏終了 →";

  } else {

    nextButton.textContent = "次へ →";

  }

}


// ========================================
// 15. 次の和音へ進む
// ========================================

function goNext() {

  if (currentStep >= STEPS.length) {

    return;

  }


  currentStep++;


  updateGuide(true);


  // 23番目の次で演奏終了

  if (currentStep === STEPS.length) {

    lightAll();

    setGuideVisible(false);

  }

}


// ========================================
// 16. 前の和音へ戻る
// ========================================

function goPrevious() {

  if (currentStep <= -1) {

    return;

  }


  currentStep--;


  setGuideVisible(true);

  updateGuide(false);

}


// ========================================
// 17. ガイドの表示・非表示
// ========================================

function setGuideVisible(visible) {

  guideVisible = visible;


  stage.classList.toggle(

    "guide-hidden",

    !visible

  );


  toggleGuideButton.textContent =

    visible

      ? "ガイドを隠す"

      : "ガイドを表示";

}

function toggleGuide() {

  setGuideVisible(!guideVisible);

}


// ========================================
// 18. 雪の生成
// ========================================

function createSnow() {

  const snow = document.getElementById("snow");


  for (let i = 0; i < 35; i++) {

    const flake = document.createElement("div");

    flake.className = "snowflake";


    const size = 2 + Math.random() * 4;

    const duration = 15 + Math.random() * 15;


    flake.style.width = size + "px";

    flake.style.height = size + "px";

    flake.style.left = Math.random() * 100 + "%";

    flake.style.top = "-10vh";

    flake.style.opacity =

      0.15 + Math.random() * 0.3;

    flake.style.animationDuration =

      duration + "s";

    flake.style.animationDelay =

      -Math.random() * duration + "s";


    snow.appendChild(flake);

  }

}


// ========================================
// 19. 全点灯
// ========================================

function lightAll() {

  Object.values(ornaments)

    .flat()

    .forEach(item => {

      item.classList.add("lit");

    });


  topStar.classList.add("lit");

}


// ========================================
// 20. リセット
// ========================================

function resetTree() {


  // 点灯状態を初期化

  sessionStart = serverNow();

  receivedEvents.clear();


  shineTimers.forEach(timer => {

    clearTimeout(timer);

  });

  shineTimers.clear();


  Object.values(ornaments)

    .flat()

    .forEach(item => {

      item.classList.remove("lit", "shine");

    });


  topStar.classList.remove("lit");


  // 和音進行を初期化

  currentStep = -1;

  renderedPhrase = -1;


  setGuideVisible(true);

  updateGuide(false);


  // リセット後の演奏情報を受信

  startListening();

}


// ========================================
// 21. 全画面表示
// ========================================

async function toggleFullscreen() {

  try {

    if (!document.fullscreenElement) {

      if (stage.requestFullscreen) {

        await stage.requestFullscreen();

      }

    } else {

      await document.exitFullscreen();

    }

  } catch (error) {

    console.error("Fullscreen error:", error);

  }

}


// ========================================
// 22. ボタン操作
// ========================================

prevButton.addEventListener(

  "click",

  goPrevious

);

nextButton.addEventListener(

  "click",

  goNext

);

toggleGuideButton.addEventListener(

  "click",

  toggleGuide

);

document.getElementById("resetTree")

  .addEventListener(

    "click",

    resetTree

  );

document.getElementById("lightAll")

  .addEventListener(

    "click",

    lightAll

  );

document.getElementById("fullscreen")

  .addEventListener(

    "click",

    toggleFullscreen

  );


// ========================================
// 23. キーボード操作
// ========================================

document.addEventListener("keydown", event => {


  // キーの長押しによる
  // 連続進行を防ぐ

  if (event.repeat) {

    return;

  }


  // ブラウザのショートカットは
  // 妨げない

  if (

    event.metaKey ||

    event.ctrlKey ||

    event.altKey

  ) {

    return;

  }


  // スペースキー・右矢印

  if (

    event.code === "Space" ||

    event.key === "ArrowRight"

  ) {

    event.preventDefault();

    goNext();

    return;

  }


  // 左矢印

  if (event.key === "ArrowLeft") {

    event.preventDefault();

    goPrevious();

    return;

  }


  // G：ガイドの表示切り替え

  if (event.key.toLowerCase() === "g") {

    toggleGuide();

    return;

  }


  // F：全画面

  if (event.key.toLowerCase() === "f") {

    toggleFullscreen();

    return;

  }


});


// ========================================
// 24. 初期化
// ========================================

createOrnaments();

createSnow();

updateGuide(false);

startListening();