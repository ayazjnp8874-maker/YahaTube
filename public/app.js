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
  orderBy
} from "https://www.gstatic.com/firebasejs/11.6.0/firebase-firestore.js";
import { firebaseConfig } from "./firebase-config.js";

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);

const $ = id => document.getElementById(id);
let currentUser = null;
let allVideos = [];
let filter = "all";

onAuthStateChanged(auth, user => {
  currentUser = user;
  $("logout").hidden = !user;
  $("status").textContent = user
    ? `लॉगिन: ${user.email}`
    : "YahaTube में आपका स्वागत है।";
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

$("upload").disabled = true;
$("videoFile").disabled = true;
$("videoTitle").disabled = true;
$("status").textContent =
  "वीडियो अपलोड सुविधा अगले चरण में जोड़ी जाएगी।";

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
    $("videos").textContent =
      "वीडियो लोड नहीं हुए: " + e.message;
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