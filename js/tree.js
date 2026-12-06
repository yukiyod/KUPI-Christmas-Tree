/* ========================================
   KUPI Christmas Tree
   2026-12-06

   ・Firebaseから和音情報を受信
   ・装飾の点灯
   ・光の蓄積
   ・雪の演出
   ・全点灯
   ・リセット
   ・全画面表示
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
// 1. 基本設定
// ========================================

const SVG_NS =
  "http://www.w3.org/2000/svg";

const ornamentsGroup =
  document.getElementById("ornaments");

const topStar =
  document.getElementById("topStar");

const stage =
  document.getElementById("stage");

const status =
  document.getElementById("connectionStatus");


// 和音に対応する色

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


const receivedEvents = new Set();

const shineTimers = new Map();

let serverOffset = 0;

let sessionStart = Date.now();

let unsubscribe = null;


// ========================================
// 2. サーバー時刻の補正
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
// 3. 装飾の生成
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
// 4. 装飾を光らせる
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
// 5. 和音に応じて点灯
// ========================================

function illuminateChord(chord) {

  const group = ornaments[chord];

  if (!group) {
    return;
  }


  // まだ点灯していない装飾を探す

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


  // 全装飾の点灯状態を確認

  const all = Object.values(ornaments).flat();


  const litCount = all.filter(

    item => item.classList.contains("lit")

  ).length;


  // 全装飾が光ったら星も点灯

  if (litCount === all.length) {

    topStar.classList.add("lit");

  }

}


// ========================================
// 6. Firebaseから演奏情報を受信
// ========================================

async function startListening() {

  try {

    await ready;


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
// 7. 雪の生成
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
// 8. リセット
// ========================================

function resetTree() {

  sessionStart = serverNow();


  receivedEvents.clear();


  shineTimers.forEach(timer => {

    clearTimeout(timer);

  });


  shineTimers.clear();


  Object.values(ornaments).flat().forEach(item => {

    item.classList.remove("lit", "shine");

  });


  topStar.classList.remove("lit");


  startListening();

}


// ========================================
// 9. 全点灯
// ========================================

function lightAll() {

  Object.values(ornaments).flat().forEach(item => {

    item.classList.add("lit");

  });


  topStar.classList.add("lit");

}


// ========================================
// 10. 全画面表示
// ========================================

async function toggleFullscreen() {

  try {

    if (!document.fullscreenElement) {

      await stage.requestFullscreen();

    } else {

      await document.exitFullscreen();

    }

  } catch (error) {

    console.error("Fullscreen error:", error);

  }

}


// ========================================
// 11. ボタン操作
// ========================================

document.getElementById("resetTree")

  .addEventListener("click", resetTree);


document.getElementById("lightAll")

  .addEventListener("click", lightAll);


document.getElementById("fullscreen")

  .addEventListener("click", toggleFullscreen);


// ========================================
// 12. 初期化
// ========================================

createOrnaments();

createSnow();

startListening();