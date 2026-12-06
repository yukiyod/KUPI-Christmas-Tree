/* KUPI Christmas Tree
   Firebase connection
   2026-12-06
*/

import { initializeApp } from
  "https://www.gstatic.com/firebasejs/13.4.0/firebase-app.js";

import { getAuth, signInAnonymously } from
  "https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js";

import {
  getDatabase,
  ref,
  push,
  serverTimestamp,
  onValue
} from
  "https://www.gstatic.com/firebasejs/13.4.0/firebase-database.js";


// Firebase設定

const firebaseConfig = {
  apiKey: "AIzaSyDQsEeffSj1RjMpFjQpoppF8TPiV7DUWnw",
  authDomain: "kupi-christmas-tree.firebaseapp.com",
  databaseURL: "https://kupi-christmas-tree-default-rtdb.asia-southeast1.firebasedatabase.app",
  projectId: "kupi-christmas-tree",
  storageBucket: "kupi-christmas-tree.firebasestorage.app",
  messagingSenderId: "33974413489",
  appId: "1:33974413489:web:2b7922c87c18041b6dda90"
};


// Firebase初期化

const app = initializeApp(firebaseConfig);

export const auth = getAuth(app);

export const db = getDatabase(app);

export let connected = false;


// 通信状態の確認

const status = document.getElementById("connectionStatus");

function showStatus(message) {

  if (status) {
    status.textContent = message;
  }

}

showStatus("ツリーに せつぞくしています…");

onValue(ref(db, ".info/connected"), snapshot => {

  connected = snapshot.val() === true;

  if (!connected) {

    showStatus("ツリーに せつぞくしていません");

  } else if (auth.currentUser) {

    showStatus("● ツリーに つながっています");

  }

});


// 匿名認証

async function login() {

  await auth.authStateReady();

  if (!auth.currentUser) {

    await signInAnonymously(auth);

  }

  if (connected) {

    showStatus("● ツリーに つながっています");

  }

  return auth.currentUser;

}

export const ready = login();

ready.catch(error => {

  console.error("Firebase login error:", error);

  showStatus("ツリーに つながりませんでした");

});


// 和音の演奏情報を送信

export async function sendChord(chord) {

  if (!["T", "S", "D"].includes(chord)) {
    return;
  }

  if (!connected || !auth.currentUser) {
    return;
  }

  try {

    await push(ref(db, "events"), {

      uid: auth.currentUser.uid,

      chord: chord,

      timestamp: serverTimestamp()

    });

  } catch (error) {

    console.error("Send chord error:", error);

    showStatus("ツリーへの つうしんエラー");

  }

}


// 和音アプリからの発音通知を受信

window.addEventListener("kupi-chord", event => {

  sendChord(event.detail.chord);

});