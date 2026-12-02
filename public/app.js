
import { initializeApp } from "https://www.gstatic.com/firebasejs/11.6.0/firebase-app.js";

import {
  getAuth,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut,
  onAuthStateChanged
} from "https://www.gstatic.com/firebasejs/11.6.0/firebase-auth.js";

import {
  getFirestore,
  collection,
  getDocs,
  query,
  where,
  orderBy,
  addDoc,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/11.6.0/firebase-firestore.js";

import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { firebaseConfig } from "./firebase-config.js";

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);

const supabase = createClient(
  "https://vyecfnmbcwlahuampgqp.supabase.co",
  "sb_publishable_Tk7uaC7ePRemhI7fg-_hTA_lVZ-074N",
  {
    accessToken: async () => {
      if (!auth.currentUser) {
        throw new Error("पहले Login करें।");
      }
      return await auth.currentUser.getIdToken();
    }
  }
);

const $ = id => document.getElementById(id);

let currentUser = null;
let allVideos = [];
let filter = "all";

onAuthStateChanged(auth, user => {
  currentUser = user;
  $("logout").hidden = !user;
  $("upload").disabled = !user;
  $("videoFile").disabled = !user;
  $("videoTitle").disabled = !user;

  $("status").textContent = user
    ? `लॉगिन: ${user.email}`
    : "वीडियो अपलोड करने के लिए Login करें।";

  render();
});

$("signup").onclick = async () => {
  try {
    await createUserWithEmailAndPassword(
      auth,
      $("email").value.trim(),
      $("password").value
    );
    alert("आपका अकाउंट बन गया!");
  } catch (e) {
    alert(e.message);
  }
};

$("login").onclick = async () => {
  try {
    await signInWithEmailAndPassword(
      auth,
      $("email").value.trim(),
      $("password").value
    );
  } catch (e) {
    alert(e.message);
  }
};

$("logout").onclick = () => signOut(auth);

$("upload").onclick = async () => {
  const file = $("videoFile").files[0];
  const title = $("videoTitle").value.trim();

  if (!currentUser) {
    alert("पहले Login करें।");
    return;
  }

  if (!title || !file) {
    alert("वीडियो का नाम और वीडियो फ़ाइल चुनें।");
    return;
  }

  if (!file.type.startsWith("video/")) {
    alert("कृपया वीडियो फ़ाइल चुनें।");
    return;
  }

  if (file.size > 50 * 1024 * 1024) {
    alert("वीडियो 50 MB से छोटा होना चाहिए।");
    return;
  }

  $("upload").disabled = true;
  $("progress").value = 10;
  $("status").textContent = "वीडियो अपलोड हो रहा है...";

  const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
  const path = `${currentUser.uid}/${Date.now()}-${safeName}`;

  try {
    const { error: uploadError } = await supabase
      .storage
      .from("videos")
      .upload(path, file, {
        contentType: file.type,
        upsert: false
      });

    if (uploadError) throw uploadError;

    $("progress").value = 80;

    const { data } = supabase
      .storage
      .from("videos")
      .getPublicUrl(path);

    await addDoc(collection(db, "videos"), {
      title,
      url: data.publicUrl,
      ownerUid: currentUser.uid,
      ownerEmail: currentUser.email || "",
      published: true,
      createdAt: serverTimestamp()
    });

    $("progress").value = 100;
    $("status").textContent = "वीडियो सफलतापूर्वक अपलोड हो गया!";
    $("videoTitle").value = "";
    $("videoFile").value = "";

    await loadVideos();
    alert("YahaTube पर आपका वीडियो अपलोड हो गया!");

  } catch (e) {
    $("status").textContent = "Upload Error: " + e.message;
    alert("अपलोड नहीं हुआ: " + e.message);
  } finally {
    $("upload").disabled = !currentUser;
  }
};

async function loadVideos() {
  try {
    const q = query(
      collection(db, "videos"),
      where("published", "==", true),
      orderBy("createdAt", "desc")
    );

    const snap = await getDocs(q);
    allVideos = snap.docs.map(d => ({
      id: d.id,
      ...d.data()
    }));

    render();
  } catch (e) {
    $("videos").textContent = "वीडियो लोड नहीं हुए: " + e.message;
  }
}

function render() {
  const term = $("search").value.toLowerCase();

  let items = allVideos.filter(v =>
    (v.title || "").toLowerCase().includes(term)
  );

  if (filter === "mine") {
    items = items.filter(v =>
      currentUser && v.ownerUid === currentUser.uid
    );
  }

  $("sectionTitle").textContent =
    filter === "mine" ? "मेरे वीडियो" :
    filter === "shorts" ? "Shorts (जल्द आएगा)" :
    "नए वीडियो";

  if (filter === "shorts") items = [];

  $("videos").innerHTML = "";

  if (!items.length) {
    $("videos").textContent =
      filter === "shorts"
        ? "Shorts सुविधा अगले चरण में आएगी।"
        : "अभी कोई प्रकाशित वीडियो उपलब्ध नहीं है।";
    return;
  }

  for (const v of items) {
    const card = document.createElement("article");
    card.className = "video";

    const player = document.createElement("video");
    player.controls = true;
    player.preload = "metadata";
    player.src = v.url;

    const h = document.createElement("h3");
    h.textContent = v.title || "YahaTube Video";

    const p = document.createElement("p");
    p.className = "muted";
    p.textContent = v.ownerEmail || "YahaTube Creator";

    card.append(player, h, p);
    $("videos").append(card);
  }
}

$("search").addEventListener("input", render);

document.querySelectorAll("nav button").forEach(button => {
  button.onclick = () => {
    filter = button.dataset.filter;
    render();
  };
});

loadVideos();
