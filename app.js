// The page: three devices drawn from one shared state (S).
// Every change goes through render(), so the customer's phone, the business app
// and the owner's phone can never disagree. The conversation itself is in engine.js.

import { TRADES } from "./trades.js";
import { PATTERNS, newConversation, nextReply, summarise } from "./engine.js";

const $ = (id) => document.getElementById(id);
const esc = (s) =>
  String(s ?? "").replace(
    /[&<>"']/g,
    (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c],
  );
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const RM = matchMedia("(prefers-reduced-motion: reduce)");
const CUST_NUM = "(555) 014-2290";
let cfg = { biz: TRADES.handyman.biz, owner: "Mike", trade: "handyman", city: "Dallas, TX" };
try {
  const s = JSON.parse(localStorage.getItem("catchline-setup") || "null");
  if (s && TRADES[s.trade]) cfg = Object.assign(cfg, s);
} catch (e) {}
const tcfg = () =>
  Object.assign({}, TRADES[cfg.trade], { biz: cfg.biz, owner: cfg.owner, trade: cfg.trade, city: cfg.city });
let S,
  run = 0,
  seq = 0,
  busy = false,
  prev = {},
  lastDlv = null,
  curScene = -1,
  userFocus = null;
function fresh() {
  S = Object.assign(newConversation(), {
    phase: "idle",
    mode: null,
    msgs: [],
    missedAt: 0,
    firstAt: 0,
    step: 0,
    done: false,
  });
  prev = {};
}
fresh();

const initials = (n) =>
  n
    .split(/\s+/)
    .filter((w) => /^[A-Za-z]/.test(w))
    .slice(0, 2)
    .map((w) => w[0].toUpperCase())
    .join("") || "C";
const clockStr = () => {
  const d = new Date();
  return (d.getHours() % 12 || 12) + ":" + String(d.getMinutes()).padStart(2, "0");
};
const timeStr = (d = new Date()) => {
  let h = d.getHours(),
    ap = h < 12 ? "AM" : "PM";
  return (h % 12 || 12) + ":" + String(d.getMinutes()).padStart(2, "0") + " " + ap;
};
const WD = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"],
  MN = [
    "January",
    "February",
    "March",
    "April",
    "May",
    "June",
    "July",
    "August",
    "September",
    "October",
    "November",
    "December",
  ];

function setMode(txt, on) {
  $("mtxt").textContent = txt;
  $("mdot").classList.toggle("on", !!on);
}
function renderBiz() {
  const ini = initials(cfg.biz);
  for (const id of ["cav", "hav"]) $(id).textContent = ini;
  for (const id of ["cname", "hname", "obiz", "banName"]) $(id).textContent = cfg.biz;
  document
    .querySelectorAll("#tg button")
    .forEach((b) => b.setAttribute("aria-pressed", b.dataset.t === cfg.trade));
}
/* ---- messages ---- */
function scrollEnd() {
  const b = $("ms");
  b.scrollTop = b.scrollHeight;
}
let pinT = 0;
function pinBottom(ms) {
  const b = $("ms"),
    end = performance.now() + ms;
  cancelAnimationFrame(pinT);
  (function f() {
    b.scrollTop = b.scrollHeight;
    if (performance.now() < end) pinT = requestAnimationFrame(f);
  })();
}
function bubbleClasses(i) {
  const m = S.msgs[i],
    nx = S.msgs[i + 1],
    pv = S.msgs[i - 1];
  const side = m.k === "typing" ? "in" : m.k;
  const nside = nx ? (nx.k === "typing" ? "in" : nx.k) : null,
    pside = pv ? (pv.k === "typing" ? "in" : pv.k) : null;
  let c = "bb " + side;
  if (m.k === "typing") c += " typ";
  if (m.img) c += " img";
  if (nside !== side) c += " tail";
  if (pside && pside !== side && pside !== "sys") c += " gap";
  return c;
}
function renderMsgs() {
  const box = $("ms");
  const before = new Map();
  for (const el of box.children) before.set(el, el.getBoundingClientRect().top);
  const added = new Set();
  const want = new Set(S.msgs.map((m) => String(m.id)));
  for (const el of [...box.children]) {
    if (el.classList.contains("leave") || el.classList.contains("dl")) continue;
    if (!want.has(el.dataset.id)) el.remove();
  }
  const have = new Map(
    [...box.children]
      .filter((e) => e.dataset.id && !e.classList.contains("leave"))
      .map((e) => [e.dataset.id, e]),
  );
  S.msgs.forEach((m, i) => {
    let el = have.get(String(m.id));
    if (!el) {
      el = document.createElement("div");
      el.dataset.id = m.id;
      if (m.k === "sys") {
        el.className = "ts";
        el.innerHTML = "<b>Text Message</b><br><span></span>";
        el.querySelector("span").textContent = m.t;
      } else if (m.k === "typing") {
        el.innerHTML = "<i></i><i></i><i></i>";
        el.setAttribute("aria-label", "typing");
      } else if (m.img) {
        const im = document.createElement("img");
        im.alt = "Photo sent by the homeowner";
        im.src = m.img;
        el.appendChild(im);
      } else el.textContent = m.t;
      if (m.k !== "sys") el.classList.add("new");
      box.appendChild(el);
      added.add(el);
    }
    if (m.k !== "sys") {
      const keep = el.classList.contains("new");
      el.className = bubbleClasses(i) + (keep ? " new" : "");
    }
  });
  const outs = S.msgs.filter((m) => m.k === "out"),
    last = outs[outs.length - 1],
    old = box.querySelector(".dl");
  if (!last) {
    old && old.remove();
    lastDlv = null;
  } else {
    const le = box.querySelector('[data-id="' + last.id + '"]');
    if (le) {
      if (!old || lastDlv !== last.id) {
        old && old.remove();
        const d = document.createElement("div");
        d.className = "dl fresh";
        d.textContent = "Delivered";
        le.after(d);
        added.add(d);
        lastDlv = last.id;
      } else if (le.nextSibling !== old) le.after(old);
    }
  }
  flip(box, before, added);
}
function flip(box, before, added) {
  const kids = [...box.children];
  for (const el of kids)
    if (before.has(el)) {
      el.style.transition = "none";
      el.style.translate = "";
    }
  box.scrollTop = box.scrollHeight;
  if (RM.matches || !before.size) return;
  let lastShift = 0;
  const shifts = new Map();
  for (const el of kids) {
    let d;
    if (before.has(el)) {
      d = before.get(el) - el.getBoundingClientRect().top;
      lastShift = d;
    } else {
      d = lastShift;
      if (el.classList.contains("out")) d = Math.max(d, 26);
      lastShift = d;
    }
    shifts.set(el, d);
  }
  let any = false;
  for (const [el, d] of shifts)
    if (Math.abs(d) > 0.5) {
      el.style.translate = "0 " + d.toFixed(1) + "px";
      any = true;
    }
  if (!any) return;
  box.offsetHeight;
  for (const [el, d] of shifts)
    if (Math.abs(d) > 0.5) {
      el.style.transition = "translate .42s cubic-bezier(.22,.9,.28,1)";
      el.style.translate = "";
    }
}
function nextScriptLine() {
  const sc = TRADES[cfg.trade].script;
  while (S.step < sc.length) {
    const l = sc[S.step];
    if (l.photo && S.lead.photos.length) {
      S.step++;
      continue;
    }
    if (typeof l === "string" && PATTERNS.address.test(l) && S.lead.address) {
      S.step++;
      continue;
    }
    return typeof l === "string" ? l.replace("{DAY}", S.slots[0].day) : l;
  }
  return null;
}
let chipKey = "";
function renderChips() {
  const tb = $("tabs"),
    y0 = tb.getBoundingClientRect().top;
  renderChips0();
  if (mq960.matches && y0 < 140) {
    const dy = tb.getBoundingClientRect().top - y0;
    if (Math.abs(dy) > 0.5) scrollBy(0, dy);
  }
}
function renderChips0() {
  const on = S.phase === "chat" && S.mode !== "play" && S.lead.status !== "booked";
  $("qr").hidden = !on;
  const items = [];
  if (on && !busy) {
    const n = nextScriptLine();
    if (n && typeof n === "string") items.push(["say", n]);
    if (!S.lead.photos.length && S.lead.job) items.push(["photo", "Send a sample photo"]);
  }
  const key = JSON.stringify([items, busy]);
  if (key === chipKey) return;
  chipKey = key;
  const c = $("chips");
  c.innerHTML = items.length
    ? items.map((it) => '<button type="button">' + esc(it[1]) + "</button>").join("")
    : '<p style="margin:0;font-size:13.5px;color:var(--mut)">' +
      (busy ? "Waiting for the reply\u2026" : "Type anything on the phone.") +
      "</p>";
  c.querySelectorAll("button").forEach(
    (b, i) =>
      (b.onclick = () => {
        const it = items[i];
        if (it[0] === "photo") sendPhoto(samplePhoto());
        else send(it[1]);
      }),
  );
}
/* ---- contractor app ---- */
const STATUS = {
  idle: ["No calls yet", ""],
  ringing: ["Incoming call", ""],
  missed: ["Missed call", "miss"],
  texting: ["Texting", "go"],
  qualified: ["Qualified", "go"],
  booked: ["Booked", "ok"],
};
function renderLead() {
  const L = S.lead,
    T = tcfg(),
    el = $("lead");
  const vals = {
    name: L.name,
    phone: L.status === "idle" ? "" : CUST_NUM,
    address: L.address,
    reply: S.firstAt ? ((S.firstAt - S.missedAt) / 1000).toFixed(1) + " seconds after the call" : "",
    urg: L.urgency === "high" ? "Wants it fast" : L.job ? "Normal" : "",
    slot: L.slot ? L.slot.label : "",
  };
  const st = STATUS[L.status] || STATUS.idle;
  if (L.status === "idle") {
    el.innerHTML =
      '<p class="empty">When a call is missed, the lead appears here and fills in while Catchline texts the homeowner.</p>';
    prev = {};
    return;
  }
  const row = (k, label) =>
    '<dt data-r="' +
    k +
    '">' +
    label +
    '</dt><dd data-r="' +
    k +
    '" data-k="' +
    k +
    '"' +
    (vals[k] ? "" : ' class="no"') +
    ">" +
    (vals[k] ? esc(vals[k]) : "Not yet") +
    "</dd>";
  let h =
    '<div class="lt"><span class="st ' +
    st[1] +
    '">' +
    st[0] +
    '</span></div><div class="job"></div><dl class="kv">' +
    row("name", "Customer") +
    row("phone", "Phone") +
    row("address", "Address") +
    row("reply", "First text") +
    row("urg", "Urgency") +
    row("slot", "Visit") +
    "</dl>";
  if (L.photos.length)
    h += '<div class="ph">' + L.photos.map(() => '<img alt="Homeowner photo">').join("") + "</div>";
  h += '<div class="sum"></div>';
  el.innerHTML = h;
  el.querySelector(".job").textContent =
    L.job || (L.status === "ringing" ? "Incoming call from " : "Missed call from ") + CUST_NUM;
  el.querySelectorAll(".ph img").forEach((im, i) => {
    im.src = L.photos[i].src;
    if (prev.status && i >= (prev.photos || 0)) im.classList.add("fresh");
  });
  el.querySelector(".sum").textContent = L.summary || summarise(L);
  if (prev.status)
    for (const k in vals)
      if (vals[k] && prev[k] !== vals[k]) {
        const d = el.querySelector('[data-k="' + k + '"]');
        d && d.classList.add("fresh");
      }
  prev = Object.assign({}, vals, { status: L.status, photos: L.photos.length });
}
let calKey = "",
  calBooked = null;
function renderCal() {
  const T = tcfg(),
    L = S.lead,
    names = [T.earlier[0][0], "Estimate", "Repair visit", T.earlier[1][0]];
  const key = JSON.stringify([cfg.trade, L.slot && L.slot.id, L.name, S.slots.map((s) => s.label)]);
  if (key === calKey) return;
  calKey = key;
  const fr = L.slot && calBooked !== L.slot.id;
  calBooked = L.slot ? L.slot.id : null;
  const top = (h) => ((h - 8) / 8) * 100 + "%",
    ht = (n) => (n / 8) * 100 + "%";
  let h =
    "<div></div>" +
    S.slots
      .map((s) => {
        const p = s.label.split(", ");
        return '<div class="dh">' + esc(p[0]) + "<b>" + esc(p[1].split(" ")[1]) + "</b></div>";
      })
      .join("");
  h +=
    '<div class="hrs">' +
    ["9 am", "11 am", "1 pm", "3 pm"]
      .map((x, i) => '<span style="top:' + top([9, 11, 13, 15][i]) + '">' + x + "</span>")
      .join("") +
    "</div>";
  h += S.slots
    .map((s) => {
      const mine = s.part === "morning" ? 9 : 13,
        other = s.part === "morning" ? 13 : 9,
        bk = L.slot && L.slot.id === s.id;
      return (
        '<div class="col"><div class="ev busy" style="top:' +
        top(other) +
        ";height:" +
        ht(2) +
        '"><b></b><span>' +
        (other < 12 ? "9\u201311" : "1\u20133") +
        "</span></div>" +
        (bk
          ? '<div class="ev bk' +
            (fr ? " fresh" : "") +
            '" style="top:' +
            top(mine) +
            ";height:" +
            ht(2) +
            '"><b></b><span>' +
            (s.part === "morning" ? "9\u201311" : "1\u20133") +
            "</span></div>"
          : '<div class="ev open" style="top:' + top(mine) + ";height:" + ht(2) + '"><b>Open</b></div>') +
        "</div>"
      );
    })
    .join("");
  const cal = $("cal");
  cal.innerHTML = h;
  cal.querySelectorAll(".ev.busy b").forEach((b, i) => (b.textContent = names[i]));
  const bb = cal.querySelector(".ev.bk b");
  if (bb) bb.textContent = L.name || "Booked";
}
/* ---- owner's phone ---- */
function renderLock() {
  const d = new Date();
  $("ldate").textContent = WD[d.getDay()] + ", " + MN[d.getMonth()] + " " + d.getDate();
  $("ltime").textContent = clockStr();
  const L = S.lead,
    want = [];
  if (L.status === "booked")
    want.push([
      "book",
      "c",
      "New job booked",
      L.slot.label +
        ". " +
        (L.job || "") +
        ", " +
        L.address +
        ". " +
        (L.name || "") +
        ", " +
        CUST_NUM +
        "." +
        (L.photos.length ? " Photos in the app." : ""),
    ]);
  if (S.firstAt)
    want.push([
      "sent",
      "c",
      "Catchline",
      "Texted " +
        CUST_NUM +
        " back " +
        ((S.firstAt - S.missedAt) / 1000).toFixed(1) +
        " seconds after your missed call.",
    ]);
  if (S.missedAt) want.push(["miss", "p", "Missed call", CUST_NUM]);
  const box = $("nots"),
    keys = want.map((w) => w[0]);
  [...box.children].forEach((e) => {
    if (!keys.includes(e.dataset.k)) e.remove();
  });
  let added = false;
  want.forEach((w, i) => {
    let el = box.querySelector('[data-k="' + w[0] + '"]');
    if (!el) {
      el = document.createElement("div");
      el.className = "nt";
      el.dataset.k = w[0];
      el.innerHTML =
        '<div class="ni ' +
        w[1] +
        '">' +
        (w[1] === "c"
          ? '<svg viewBox="0 0 16 16" fill="none" stroke="#1a0b04" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 4.5h10v6H8l-3 2.5v-2.5H3z"/></svg>'
          : '<svg viewBox="0 0 24 24" fill="#fff"><path d="M6.6 10.8a15.1 15.1 0 0 0 6.6 6.6l2.2-2.2c.3-.3.7-.4 1-.2 1.1.4 2.3.6 3.6.6.6 0 1 .4 1 1V20c0 .6-.4 1-1 1A17 17 0 0 1 3 4c0-.6.4-1 1-1h3.5c.6 0 1 .4 1 1 0 1.3.2 2.5.6 3.6.1.3 0 .7-.2 1z"/></svg>') +
        "</div><div><b><span></span><em>now</em></b><p></p></div>";
      el.querySelector("b span").textContent = w[2];
      el.querySelector("p").textContent = w[3];
      box.insertBefore(el, box.children[i] || null);
      added = w[0] === "book" || added;
    }
  });
  if (added) {
    const o = $("oph"),
      oi = $("oisl");
    $("oxT").textContent = L.slot ? L.slot.label : "";
    const my = run;
    o.classList.remove("buzz");
    void o.offsetWidth;
    setTimeout(() => {
      if (my !== run) return;
      if (!RM.matches) o.classList.add("buzz");
      oi.classList.add("exp");
    }, 450);
    setTimeout(() => {
      if (my !== run) return;
      oi.classList.remove("exp");
      oi.classList.add("wide");
    }, 3400);
  }
}
/* ---- scenes ---- */
function sceneOf() {
  if (S.phase === "idle") return 0;
  if (S.phase === "calling") return 1;
  if (S.phase === "ended") return S.firstAt ? 3 : 2;
  const L = S.lead;
  if (L.status === "booked") return S.done ? 7 : 6;
  if (L.slot) return 5;
  return S.msgs.some((m) => m.k === "out") ? 4 : 3;
}
const autoFocus = (s) => (s === 5 || s === 7 ? "d" : s === 6 ? "o" : "p");
function applyScene() {
  const s = sceneOf(),
    st = $("stage");
  if (s !== curScene) {
    st.dataset.s = s;
    curScene = s;
    userFocus = null;
    document.querySelectorAll("#rail li").forEach((li) => {
      const n = +li.dataset.s;
      li.classList.toggle("on", n === s || (s === 7 && false));
      li.classList.toggle("done", n < s);
    });
    if (s === 6 && S.mode !== "play" && !S.done) {
      const my = run;
      setTimeout(() => {
        if (my === run && S.lead.status === "booked") {
          S.done = true;
          render();
        }
      }, 4200);
    }
  }
  setFocus(userFocus || autoFocus(s), false);
}
function setFocus(f, byUser) {
  if (byUser) userFocus = f;
  $("stage").dataset.f = f;
  $("tabs").dataset.f = f;
  [
    ["tP", "p"],
    ["tD", "d"],
    ["tO", "o"],
  ].forEach(([id, k]) => $(id).setAttribute("aria-selected", k === f));
  if (f === "d") $("bD").hidden = true;
  if (f === "o") $("bO").hidden = true;
}
/* ---- counter ---- */
let raf = 0;
function counter() {
  const c = $("ctr"),
    n = $("ctrN"),
    l = $("ctrL");
  if (S.firstAt) {
    n.textContent = ((S.firstAt - S.missedAt) / 1000).toFixed(1);
    l.textContent = "seconds from missed call to text back";
    c.classList.add("on");
    raf = 0;
    return;
  }
  if (S.missedAt) {
    n.textContent = ((Date.now() - S.missedAt) / 1000).toFixed(1);
    l.textContent = "seconds since the missed call";
    c.classList.add("on");
    raf = requestAnimationFrame(counter);
    return;
  }
  n.textContent = "0.0";
  l.textContent = "seconds since the missed call";
  c.classList.remove("on");
  raf = 0;
}
function kick() {
  if (!raf) raf = requestAnimationFrame(counter);
}
/* ---- phone ---- */
function renderPhone() {
  const inCall = S.phase === "idle" || S.phase === "calling" || S.phase === "ended";
  const cv = $("call");
  if (inCall) {
    cv.hidden = false;
    cv.classList.remove("gone");
    $("msg").hidden = true;
  } else if (!cv.hidden && !cv.classList.contains("gone")) {
    cv.classList.add("gone");
    $("msg").hidden = false;
    setTimeout(() => {
      if (S.phase === "chat") cv.hidden = true;
    }, 500);
  } else {
    cv.hidden = true;
    $("msg").hidden = false;
  }
  $("sb").classList.toggle("dk", inCall);
  $("scr").dataset.ui = inCall ? "call" : "chat";
  const isl = $("isl"),
    ist = S.phase === "calling" ? "c" : S.phase === "ended" && !S.firstAt && !S.islDone ? "f" : "";
  if (ist !== islState) {
    islState = ist;
    isl.classList.toggle("wide", !!ist);
    if (ist === "c") {
      $("iL").innerHTML = '<span class="ok">' + PH_ICON + '</span><span id="iT" class="ok">0:00</span>';
      $("iR").innerHTML = '<span class="wv"><i></i><i></i><i></i><i></i></span>';
    } else if (ist === "f") {
      $("iL").innerHTML = '<span class="bad">' + PH_ICON + "</span>";
      $("iR").innerHTML =
        '<span class="bad">0:0' + Math.min(9, Math.round((S.missedAt - callAt) / 1000)) + "</span>";
    }
  }
  $("cgrid").classList.toggle("hid", S.phase === "idle");
  const b = $("callbtn");
  b.classList.toggle("end", S.phase === "calling");
  b.classList.toggle("off", S.phase === "ended");
  b.disabled = S.phase !== "idle";
  $("ccap").textContent = S.phase === "calling" ? "end" : S.phase === "ended" ? "call ended" : "Call";
  const cst = $("cst");
  cst.classList.toggle("miss", S.phase === "ended");
  cst.textContent =
    S.phase === "idle"
      ? "mobile (555) 010-4477"
      : S.phase === "calling"
        ? "calling mobile\u2026"
        : "No answer";
  const lock = busy || S.mode === "play";
  $("txt").readOnly = lock;
  $("pbtn").disabled = lock;
  $("send").classList.toggle("on", !!$("txt").value.trim());
  renderMsgs();
  renderChips();
}
function renderOwner() {
  renderLead();
  renderCal();
  renderLock();
  const f = $("stage").dataset.f;
  if (S.lead.status !== "idle" && f !== "d" && JSON.stringify(prev) !== prevSeen) {
    $("bD").hidden = false;
  }
  prevSeen = JSON.stringify(prev);
  if (S.missedAt && f !== "o") $("bO").hidden = $("nots").children.length === seenNots;
  if (f === "o") seenNots = $("nots").children.length;
}
let prevSeen = "",
  seenNots = 0;
function render() {
  renderBiz();
  renderPhone();
  renderOwner();
  applyScene();
  kick();
}
function push(m) {
  m.id = ++seq;
  S.msgs.push(m);
  renderPhone();
}

$("tP").onclick = () => setFocus("p", true);
$("tD").onclick = () => setFocus("d", true);
$("tO").onclick = () => {
  setFocus("o", true);
  seenNots = $("nots").children.length;
};

/* ---------- replies ---------- */
async function respond(userText, photo) {
  const T = tcfg();
  busy = true;
  renderPhone();
  const t0 = Date.now();
  await sleep(420);
  push({ k: "typing" });
  const reply = nextReply(S, T, { text: userText, photo });
  await sleep(Math.max(0, Math.min(1900, 520 + reply.length * 10) - (Date.now() - t0)));
  S.msgs = S.msgs.filter((m) => m.k !== "typing");
  push({ k: "in", t: reply });
  busy = false;
  render();
}
function samplePhoto() {
  const p = TRADES[cfg.trade].photo;
  return { src: p.src, desc: p.desc };
}
async function send(text) {
  text = (text || "").trim();
  if (!text || busy || S.phase !== "chat") return;
  push({ k: "out", t: text });
  S.step++;
  render();
  await respond(text, null);
}
async function sendPhoto(p) {
  if (busy || S.phase !== "chat") return;
  push({ k: "out", img: p.src, desc: p.desc });
  if (S.step < TRADES[cfg.trade].script.length && TRADES[cfg.trade].script[S.step].photo) S.step++;
  await respond("", p);
}

/* ---------- call flow ---------- */
let tick = null,
  callAt = 0,
  islState = null;
const mq960 = matchMedia("(max-width:960px)");
const PH_ICON =
  '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M6.6 10.8a15.1 15.1 0 0 0 6.6 6.6l2.2-2.2c.3-.3.7-.4 1-.2 1.1.4 2.3.6 3.6.6.6 0 1 .4 1 1V20c0 .6-.4 1-1 1A17 17 0 0 1 3 4c0-.6.4-1 1-1h3.5c.6 0 1 .4 1 1 0 1.3.2 2.5.6 3.6.1.3 0 .7-.2 1z"/></svg>';
function stopTick() {
  if (tick) {
    clearInterval(tick);
    tick = null;
  }
}
async function startCall(mode) {
  if (S.phase !== "idle") return;
  const my = ++run;
  S.mode = mode;
  S.phase = "calling";
  S.lead.status = "ringing";
  render();
  setMode(mode === "play" ? "Playing the demo." : "Your turn. Text the way a homeowner would.", true);
  callAt = Date.now();
  tick = setInterval(() => {
    const s = Math.floor((Date.now() - callAt) / 1000),
      t = $("iT");
    if (t && S.phase === "calling") t.textContent = "0:" + String(s).padStart(2, "0");
  }, 250);
  await sleep(3600);
  stopTick();
  if (my !== run) return;
  S.phase = "ended";
  S.lead.status = "missed";
  S.missedAt = Date.now();
  render();
  await sleep(1500);
  if (my !== run) return;
  S.islDone = true;
  render();
  await sleep(1700);
  if (my !== run) return;
  const first =
    "Hi, this is " +
    cfg.biz +
    ". Sorry we missed your call! " +
    cfg.owner +
    " is out on a job, but I can help you right now. What do you need a hand with?";
  S.firstAt = Date.now();
  S.lead.status = "texting";
  $("banTxt").textContent = first;
  $("ban").classList.add("show");
  render();
  pingIsl($("isl"));
  await sleep(2300);
  if (my !== run) return;
  $("ban").classList.remove("show");
  S.phase = "chat";
  S.msgs = [];
  push({ k: "sys", t: "Today " + timeStr() });
  push({ k: "in", t: first });
  render();
  if (mode === "play") autoplay(my);
  else {
    if (mq960.matches) {
      const tb = $("tabs").getBoundingClientRect().top;
      if (tb > 8 || tb < -40) scrollTo({ top: tb + scrollY - 8, behavior: "smooth" });
    }
    setTimeout(() => $("txt").focus({ preventScroll: true }), 60);
  }
}
async function typeInto(text, my) {
  const fld = $("fld"),
    g = $("ghost");
  g.textContent = "";
  g.style.transform = "";
  fld.classList.add("auto");
  kbShow(true);
  await sleep(RM.matches ? 0 : 520);
  let cur = "",
    fh = fld.offsetHeight;
  for (const ch of text) {
    if (my !== run) {
      fld.classList.remove("auto");
      kbShow(false);
      return false;
    }
    cur += ch;
    g.textContent = cur;
    const h = fld.offsetHeight;
    if (h !== fh) {
      fh = h;
      scrollEnd();
    }
    hitKey(ch);
    $("send").classList.add("on");
    await sleep(RM.matches ? 0 : ch === " " ? 70 : 52);
  }
  await sleep(RM.matches ? 0 : 240);
  if (my !== run) {
    fld.classList.remove("auto");
    kbShow(false);
    return false;
  }
  $("send").classList.add("tap");
  await sleep(RM.matches ? 0 : 110);
  $("send").classList.remove("tap");
  return my === run;
}
function clearField() {
  const g = $("ghost");
  g.textContent = "";
  $("fld").classList.remove("auto");
  $("txt").value = "";
  $("txt").style.height = "";
  $("send").classList.remove("on");
}
function growTxt() {
  const t = $("txt"),
    fh = $("fld").offsetHeight;
  t.style.height = "";
  t.style.height = Math.min(t.scrollHeight, 113) + "px";
  if ($("fld").offsetHeight !== fh) scrollEnd();
}
let kbT = 0;
function kbShow(on) {
  on = !!on;
  if ($("msg").classList.contains("kbup") === on) return;
  $("msg").classList.toggle("kbup", on);
  const kb = document.querySelector(".kb");
  clearTimeout(kbT);
  kb.classList.remove("open");
  if (on) kbT = setTimeout(() => kb.classList.add("open"), 440);
  pinBottom(520);
}
let kpop = null,
  kpopT = 0,
  kdn = null,
  kdnT = 0;
function hitKey(ch) {
  const low = ch === "Backspace" ? "del" : ch === "Enter" ? "ret" : ch.toLowerCase();
  let k = [...document.querySelectorAll("#kbin .k")].find((e) => e.dataset.c === low);
  if (!k) k = document.querySelector('#kbin .k[data-c="123"]');
  clearTimeout(kpopT);
  clearTimeout(kdnT);
  document.querySelectorAll("#kbin .kpop").forEach((e) => e.remove());
  if (kdn) kdn.classList.remove("dn");
  if (!k) return;
  if (/^[a-z]$/.test(low)) {
    const row = k.parentNode,
      i = [...row.children].indexOf(k),
      p = document.createElement("div");
    p.className = "kpop" + (i === 0 ? " l" : i === row.children.length - 1 ? " r" : "");
    p.innerHTML = "<i></i><b></b>";
    p.firstChild.textContent = ch;
    k.appendChild(p);
    kpopT = setTimeout(() => p.remove(), 95);
  } else {
    k.classList.add("dn");
    kdn = k;
    kdnT = setTimeout(() => k.classList.remove("dn"), 110);
  }
}
function buildKb() {
  const keys = (cs) => [...cs].map((c) => '<div class="k" data-c="' + c + '">' + c + "</div>").join("");
  const ic = {
    shift:
      '<svg viewBox="0 0 20 20" fill="none" stroke="#000" stroke-width="1.6" stroke-linejoin="round"><path d="M10 3 3 10.5h3.8V17h6.4v-6.5H17z"/></svg>',
    del: '<svg viewBox="0 0 24 20" fill="none" stroke="#000" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round"><path d="M8 3h13v14H8l-6-7z"/><path d="M11.5 7l5.5 6M17 7l-5.5 6"/></svg>',
    emo: '<svg viewBox="0 0 20 20" fill="none" stroke="#000" stroke-width="1.5" stroke-linecap="round"><circle cx="10" cy="10" r="8"/><path d="M6.5 11.8a4.2 4.2 0 0 0 7 0"/><circle cx="7.3" cy="8" r=".9" fill="#000"/><circle cx="12.7" cy="8" r=".9" fill="#000"/></svg>',
    globe:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.5 2.6 3.6 5.6 3.6 9s-1.1 6.4-3.6 9c-2.5-2.6-3.6-5.6-3.6-9S9.5 5.6 12 3z"/></svg>',
    mic: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21"/></svg>',
  };
  $("kbin").innerHTML =
    '<div class="kr">' +
    keys("qwertyuiop") +
    '</div><div class="kr">' +
    keys("asdfghjkl") +
    '</div><div class="kr"><div class="k g" data-c="shift" style="margin-right:8px">' +
    ic.shift +
    "</div>" +
    keys("zxcvbnm") +
    '<div class="k g" data-c="del" style="margin-left:8px">' +
    ic.del +
    '</div></div><div class="kr"><div class="k g n" data-c="123">123</div><div class="k g n" data-c="emo">' +
    ic.emo +
    '</div><div class="k sp" data-c=" ">space</div><div class="k g rt" data-c="ret">return</div></div><div class="kx">' +
    ic.globe +
    ic.mic +
    "</div>";
}
function pingIsl(el) {
  if (RM.matches) return;
  el.classList.remove("ping");
  void el.offsetWidth;
  el.classList.add("ping");
}
async function autoplay(my) {
  const sc = TRADES[cfg.trade].script;
  while (my === run && S.step < sc.length) {
    await sleep(900);
    if (my !== run) return;
    const l = sc[S.step];
    if (l.photo) {
      S.step++;
      busy = true;
      renderPhone();
      await sleep(350);
      if (my !== run) return;
      const p = samplePhoto();
      push({ k: "out", img: p.src, desc: p.desc });
      render();
      await respond("", p);
      continue;
    }
    const line = l.replace("{DAY}", S.slots[0].day);
    const ok = await typeInto(line, my);
    if (!ok) return;
    clearField();
    $("fld").classList.add("auto");
    S.step++;
    push({ k: "out", t: line });
    render();
    await respond(line, null);
  }
  if (my !== run) return;
  await sleep(1400);
  if (my !== run) return;
  clearField();
  kbShow(false);
  await sleep(2800);
  if (my !== run) return;
  S.done = true;
  render();
  setMode("That\u2019s the whole flow. Watch it again, or try it yourself.", false);
}
function restart() {
  run++;
  busy = false;
  stopTick();
  $("ban").classList.remove("show");
  $("oisl").classList.remove("wide", "exp");
  fresh();
  calKey = "";
  calBooked = null;
  chipKey = "x";
  seenNots = 0;
  clearField();
  kbShow(false);
  $("bD").hidden = true;
  $("bO").hidden = true;
  setMode("Watch the demo, or tap the green button to call.", false);
  render();
}

$("callbtn").onclick = () => startCall("try");
function go(mode) {
  restart();
  const t = $("stage").getBoundingClientRect().top;
  if (mq960.matches)
    scrollTo({
      top: $("tabs").getBoundingClientRect().top + scrollY - 8,
      behavior: RM.matches ? "auto" : "smooth",
    });
  else if (t < 0 || t > innerHeight * 0.6)
    $("stage").scrollIntoView({ behavior: RM.matches ? "auto" : "smooth", block: "start" });
  startCall(mode);
}
$("play").onclick = () => go("play");
$("try").onclick = () => go("try");
$("restart").onclick = restart;
buildKb();
if (matchMedia("(pointer:fine)").matches) {
  $("txt").addEventListener("focus", () => kbShow(true));
  $("txt").addEventListener("blur", () =>
    setTimeout(() => {
      if (document.activeElement !== $("txt")) kbShow(false);
    }, 150),
  );
  $("txt").addEventListener("keydown", (e) => {
    if (e.key.length === 1 || e.key === "Backspace" || e.key === "Enter") hitKey(e.key);
  });
}
$("txt").addEventListener("input", () => {
  $("send").classList.toggle("on", !!$("txt").value.trim());
  growTxt();
});
$("txt").addEventListener("keydown", (e) => {
  if (e.key === "Enter" && !e.shiftKey && !e.isComposing) {
    e.preventDefault();
    $("comp").requestSubmit();
  }
});
$("comp").addEventListener("submit", (e) => {
  e.preventDefault();
  if (busy || S.phase !== "chat" || !$("txt").value.trim()) return;
  const v = $("txt").value;
  clearField();
  send(v);
});
for (const id of ["send", "pbtn"]) $(id).addEventListener("mousedown", (e) => e.preventDefault());
$("pbtn").onclick = () => $("pfile").click();
$("pfile").onchange = (e) => {
  const f = e.target.files && e.target.files[0];
  e.target.value = "";
  if (!f || !/^image\//.test(f.type)) return;
  if (f.size > 8e6) {
    sendPhoto(samplePhoto());
    return;
  }
  sendPhoto({ src: URL.createObjectURL(f), desc: "" });
};
function saveCfg() {
  try {
    localStorage.setItem("catchline-setup", JSON.stringify(cfg));
  } catch (err) {}
}
document.querySelectorAll("#tg button").forEach(
  (b) =>
    (b.onclick = () => {
      const t = b.dataset.t;
      if (t === cfg.trade) return;
      if (Object.values(TRADES).some((x) => x.biz === cfg.biz)) cfg.biz = TRADES[t].biz;
      cfg.trade = t;
      saveCfg();
      restart();
    }),
);
$("setupBtn").onclick = () => {
  $("sBiz").value = cfg.biz;
  $("sOwner").value = cfg.owner;
  $("sTrade").value = cfg.trade;
  $("sCity").value = cfg.city;
  try {
    $("setup").showModal();
  } catch (e) {
    $("setup").setAttribute("open", "");
  }
};
$("sTrade").onchange = () => {
  const cur = $("sBiz").value.trim();
  if (!cur || Object.values(TRADES).some((t) => t.biz === cur))
    $("sBiz").value = TRADES[$("sTrade").value].biz;
};
$("sform").addEventListener("submit", (e) => {
  const btn = e.submitter;
  if (btn && btn.value === "save") {
    cfg = {
      biz: $("sBiz").value.trim() || TRADES[$("sTrade").value].biz,
      owner: $("sOwner").value.trim() || "Mike",
      trade: $("sTrade").value,
      city: $("sCity").value.trim(),
    };
    saveCfg();
    restart();
  }
});
setInterval(() => {
  $("clock").textContent = clockStr();
  $("ltime").textContent = clockStr();
}, 15000);
$("clock").textContent = clockStr();
setTimeout(() => $("stage").classList.remove("intro"), 2200);

/* ---------- start ---------- */
render();
