"use strict";
// Jino – interfaccia. Logica pura in core.js, dati in db.js, testi in i18n.js.

const APP_VERSION = "1.0.2"; // tenere uguale a VERSION in sw.js

/* ---------------- Stato ---------------- */
let S = { version: Core.DATA_VERSION, categories: Core.defaultCategories(), operations: [], settings: Core.defaultSettings() };
let viewDay = Core.todayISO();
let lastToday = viewDay;
let statsY = Number(viewDay.slice(0, 4)), statsM = Number(viewDay.slice(5, 7)) - 1;
let current = "home", prevScreen = "home";
let persisted = null;

const $ = (id) => document.getElementById(id);
const today = () => Core.todayISO();
const curYear = () => Number(today().slice(0, 4));
const fmt = Core.formatEUR;
const esc = (s) => String(s).replace(/[&<>"']/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch]));
const catById = (id) => S.categories.find((c) => c.id === id) || { id, name: "?", emoji: "❔", type: "out", builtin: false, hidden: false, order: 999 };
const sortedCats = () => [...S.categories].sort((a, b) => a.order - b.order);
const opSigned = (op) => Core.formatSigned(op.amount, catById(op.categoryId).type === "in");
const countOps = (n) => (n === 1 ? t("ops1") : t("ops", { n }));
const usage = () => { const m = new Map(); for (const o of S.operations) m.set(o.categoryId, (m.get(o.categoryId) || 0) + 1); return m; };

// Scrittura su IndexedDB: l'interfaccia si aggiorna subito, l'eventuale errore viene segnalato.
function dbWrite(promise) {
  promise.catch((err) => { console.error(err); toast(t("dbError")); });
  return promise;
}

/* ---------------- Testo che si adatta alla larghezza (niente cifre tagliate a 320 pt) ---------------- */
function fitText(el, min = 12) {
  el.style.fontSize = "";
  if (!el.clientWidth) return;
  let size = parseFloat(getComputedStyle(el).fontSize);
  let guard = 40;
  while (el.scrollWidth > el.clientWidth + 0.5 && size > min && guard--) {
    size -= 1;
    el.style.fontSize = size + "px";
  }
}
// Etichette su più righe: rimpicciolisce finché nessuna parola viene spezzata a metà
function fitWords(el, min = 9) {
  el.style.fontSize = "";
  el.classList.remove("brk");
  let size = parseFloat(getComputedStyle(el).fontSize);
  while (el.scrollWidth > el.clientWidth + 0.5 && size > min) { size -= 0.5; el.style.fontSize = size + "px"; }
  if (el.scrollWidth > el.clientWidth + 0.5) el.classList.add("brk");
}
const fitAll = (root = document) => root.querySelectorAll(".fit").forEach((el) => fitText(el, el.classList.contains("k-sub") ? 9 : 12));

/* ---------------- HOME ---------------- */
const EMPTY_SVG = `<svg width="84" height="84" viewBox="0 0 84 84" aria-hidden="true"><defs><linearGradient id="eg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#7c5cff"/><stop offset=".55" stop-color="#4f7dff"/><stop offset="1" stop-color="#22c1ee"/></linearGradient></defs><circle cx="42" cy="42" r="40" fill="#efebff"/><path d="M27 18h30a3 3 0 0 1 3 3v45l-6-4-6 4-6-4-6 4-6-4-6 4V21a3 3 0 0 1 3-3z" fill="#fff" stroke="url(#eg)" stroke-width="2.5" stroke-linejoin="round"/><path d="M32 30h20M32 38h20M32 46h12" stroke="#dedcec" stroke-width="3" stroke-linecap="round"/></svg>`;

function renderHome() {
  const td = today(), cy = curYear();
  const d = Core.parseISO(viewDay), y = d.getFullYear(), m = d.getMonth();
  const ms = Core.monthSums(S.operations, S.categories, viewDay.slice(0, 7));
  const ys = Core.yearSums(S.operations, S.categories, y);

  $("kMonthLbl").textContent = t("month", { m: monthName(y, m) });
  $("kMonth").textContent = fmt(ms.out);
  $("kMonthSub").innerHTML = `${esc(t("inShort"))} <b>+${fmt(ms.inc)}</b>`;
  $("kYearLbl").textContent = t("year", { y });
  $("kYear").textContent = fmt(ys.out);
  $("kYearSub").innerHTML = `${esc(t("balance"))} <b class="${ys.balance >= 0 ? "c-pos" : "c-neg"}">${Core.formatBalance(ys.balance)}</b>`;

  const diff = Core.diffDays(td, viewDay);
  $("dayTitle").textContent = diff === 0 ? t("today") : diff === 1 ? t("yesterday") : shortDate(viewDay, cy);
  $("daySub").textContent = longDate(viewDay, cy);
  $("dayNext").disabled = viewDay >= td;

  const ds = Core.daySums(S.operations, S.categories, viewDay);
  $("dayTot").innerHTML = (ds.out || !ds.inc ? fmt(ds.out) : "") + (ds.inc ? `${ds.out ? " " : ""}<small>${ds.out ? "· " : ""}+${fmt(ds.inc)}</small>` : "");

  const list = S.operations.filter((o) => o.date === viewDay).sort((a, b) => b.createdAt - a.createdAt);
  $("ops").innerHTML = list.length
    ? list.map((o) => {
      const c = catById(o.categoryId);
      return `<button class="op ${c.type}" data-op="${esc(o.id)}"><span class="ic">${esc(c.emoji)}</span><span class="tx"><div class="c">${esc(c.name)}</div>${o.note ? `<div class="n">${esc(o.note)}</div>` : ""}</span><span class="a num">${opSigned(o)}</span></button>`;
    }).join("")
    : `<div class="empty">${EMPTY_SVG}${esc(t("empty"))}<br><small>${esc(t("emptyHint"))}</small></div>`;

  const nb = Core.needsBackup(S);
  $("backupBanner").hidden = !nb;
  if (nb) $("backupBannerTx").textContent = S.settings.lastBackup ? t("backupReminder") : t("backupReminderNever");

  if (current === "home") fitAll($("scr-home"));
}

/* ---------------- RIEPILOGO ---------------- */
function renderStats() {
  const td = today(), curYM = td.slice(0, 7);
  const ym = `${statsY}-${Core.pad(statsM + 1)}`;
  const s = Core.monthSums(S.operations, S.categories, ym);
  $("mTitle").textContent = monthYear(statsY, statsM);
  $("mNext").disabled = ym >= curYM;
  $("sOut").textContent = fmt(s.out);
  $("sIn").textContent = t("inLine", { v: "+" + fmt(s.inc) });
  $("sBal").textContent = Core.formatBalance(s.balance);
  $("sBal").className = "k-value num fit " + (s.balance >= 0 ? "c-pos" : "c-neg");
  $("sCnt").textContent = countOps(s.n);

  const rows = Core.byCategory(S.operations, ym);
  const max = Math.max(1, ...rows.filter((r) => catById(r.id).type === "out").map((r) => r.amount));
  $("sCats").innerHTML = rows.length
    ? rows.map((r) => {
      const c = catById(r.id), isIn = c.type === "in";
      return `<div class="li"><span class="e">${esc(c.emoji)}</span><div class="t">${esc(c.name)}<small>${countOps(r.n)}</small>${isIn ? "" : `<div class="bar"><i style="width:${Math.max(2, Math.round((r.amount / max) * 100))}%"></i></div>`}</div><span class="v num${isIn ? " c-pos" : ""}">${isIn ? "+" : ""}${fmt(r.amount)}</span></div>`;
    }).join("")
    : `<div class="li"><span class="t" style="color:var(--faint);font-weight:500">${esc(t("noData"))}</span></div>`;

  $("sYearLbl").textContent = t("yearMonths", { y: statsY });
  let html = "";
  for (let m = 0; m < 12; m++) {
    const k = `${statsY}-${Core.pad(m + 1)}`;
    if (k > curYM) break;
    const ss = Core.monthSums(S.operations, S.categories, k);
    html = `<button class="li li-btn${m === statsM ? " cur" : ""}" data-month="${m}"><div class="t">${esc(monthName(statsY, m))}<small>${esc(t("inShort"))} +${fmt(ss.inc)}</small></div><span class="v num">${fmt(ss.out)}</span><span class="chev">›</span></button>` + html;
  }
  $("sMonths").innerHTML = html || `<div class="li"><span class="t">${esc(t("noData"))}</span></div>`;
  if (current === "stats") fitAll($("scr-stats"));
}

/* ---------------- CATEGORIE ---------------- */
function renderCats() {
  const used = usage();
  const row = (c) => {
    const n = used.get(c.id) || 0;
    const meta = [c.builtin ? t("builtin") : "", c.hidden ? t("hidden") : "", n ? (n === 1 ? t("used1") : t("used", { n })) : t("unused")].filter(Boolean).join(" · ");
    const action = !c.builtin && n === 0
      ? `<button class="act del" data-del="${esc(c.id)}" aria-label="${esc(t("delete"))}">✕</button>`
      : `<button class="act" data-hide="${esc(c.id)}">${esc(c.hidden ? t("show") : t("hide"))}</button>`;
    return `<div class="li cat-row${c.hidden ? " off" : ""}" data-cid="${esc(c.id)}"><span class="handle" data-handle aria-hidden="true">☰</span><button class="main" data-editcat="${esc(c.id)}"><span class="e">${esc(c.emoji)}</span><span class="t">${esc(c.name)}<small>${esc(meta)}</small></span></button>${action}</div>`;
  };
  const cats = sortedCats();
  $("cOut").innerHTML = cats.filter((c) => c.type === "out").map(row).join("");
  $("cIn").innerHTML = cats.filter((c) => c.type === "in").map(row).join("");
}

/* ---------------- IMPOSTAZIONI ---------------- */
function renderSettings() {
  const lb = S.settings.lastBackup;
  if (lb) {
    const d = new Date(lb);
    $("lastBackupTx").textContent = t("lastBackup", { d: `${longDate(Core.isoFromDate(d), curYear())}, ${d.getHours()}:${Core.pad(d.getMinutes())}` });
  } else $("lastBackupTx").textContent = t("neverBackup");
  $("persistTx").textContent = persisted === null ? "" : persisted ? "✓ " + t("persistOk") : t("persistNo");
  $("versionTx").textContent = t("version", { v: APP_VERSION });
}

function renderAll() { renderHome(); renderStats(); renderCats(); renderSettings(); }

/* ---------------- Navigazione ---------------- */
function go(name) {
  if (name === "settings" && current !== "settings") prevScreen = current;
  current = name;
  ["home", "stats", "cats", "settings"].forEach((n) => { $("scr-" + n).hidden = n !== name; });
  if (name === "stats") { const d = Core.parseISO(viewDay); statsY = d.getFullYear(); statsM = d.getMonth(); renderStats(); }
  if (name === "cats") renderCats();
  if (name === "settings") renderSettings();
  if (name === "home") renderHome();
  const scr = $("scr-" + name).querySelector(".scroll");
  if (scr && name !== "home") scr.scrollTop = 0;
}

document.addEventListener("click", (e) => {
  const g = e.target.closest("[data-go]");
  if (g) go(g.dataset.go);
  const l = e.target.closest("[data-lang]");
  if (l) changeLang(l.dataset.lang);
  if (e.target.closest("[data-close]")) closeSheets();
});
$("setBack").onclick = () => go(prevScreen === "settings" ? "home" : prevScreen);

function changeLang(l) {
  if (!I18N[l]) return;
  setLang(l);
  S.settings.lang = l;
  dbWrite(DB.saveSettings(S.settings));
  applyStaticI18n();
  renderAll();
  if (isOpen("addSheet")) setStep(W.step);
}

function shiftDay(n) {
  const nd = Core.addDays(viewDay, n);
  if (n > 0 && viewDay >= today()) return;
  viewDay = nd;
  renderHome();
}
$("dayPrev").onclick = () => shiftDay(-1);
$("dayNext").onclick = () => shiftDay(1);
$("mPrev").onclick = () => { if (--statsM < 0) { statsM = 11; statsY--; } renderStats(); };
$("mNext").onclick = () => {
  if (`${statsY}-${Core.pad(statsM + 1)}` >= today().slice(0, 7)) return;
  if (++statsM > 11) { statsM = 0; statsY++; }
  renderStats();
};
$("sMonths").onclick = (e) => {
  const b = e.target.closest("[data-month]");
  if (!b) return;
  statsM = Number(b.dataset.month);
  renderStats();
  $("scr-stats").querySelector(".scroll").scrollTo({ top: 0, behavior: "smooth" });
};

// Scorrimento orizzontale sulla home = cambio giorno
let swipe = null;
$("scr-home").addEventListener("touchstart", (e) => {
  if (e.touches.length !== 1 || e.target.closest(".bottombar")) { swipe = null; return; }
  swipe = { x: e.touches[0].clientX, y: e.touches[0].clientY };
}, { passive: true });
$("scr-home").addEventListener("touchend", (e) => {
  if (!swipe) return;
  const dx = e.changedTouches[0].clientX - swipe.x, dy = e.changedTouches[0].clientY - swipe.y;
  swipe = null;
  if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.5) shiftDay(dx > 0 ? -1 : 1);
}, { passive: true });

/* ---------------- Pannelli ---------------- */
const isOpen = (id) => $(id).classList.contains("show");
function openSheet(id) { $("overlay").classList.add("show"); $(id).classList.add("show"); }
function closeSheets() {
  if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
  $("overlay").classList.remove("show");
  document.querySelectorAll(".sheet").forEach((s) => s.classList.remove("show"));
}
$("overlay").onclick = closeSheets;
document.addEventListener("keydown", (e) => { if (e.key === "Escape") closeSheets(); });

/* ---- Procedura guidata: importo → categoria → giorno ---- */
const W = { step: 1, amt: "", type: "out", cat: null, editId: null, origDate: null };

function openWizard(op) {
  W.editId = op ? op.id : null;
  W.origDate = op ? op.date : null;
  W.amt = op ? Core.centsToInput(op.amount) : "";
  W.cat = op ? op.categoryId : null;
  W.type = op ? catById(op.categoryId).type : "out";
  $("noteIn").value = op ? op.note : "";
  $("amtHint").classList.remove("err");
  setStep(1);
  openSheet("addSheet");
  renderAmount();
}
function setStep(n) {
  W.step = n;
  [1, 2, 3].forEach((i) => { $("step" + i).hidden = i !== n; });
  document.querySelectorAll(".steps i").forEach((el, i) => el.classList.toggle("on", i < n));
  $("wTitle").textContent = t("step" + n);
  $("wBack").classList.toggle("ghost", n === 1);
  if (n === 1) renderAmount();
  if (n === 2) { renderCatGrid(); $("step2").scrollTop = 0; $("catGrid").querySelectorAll(".l").forEach((el) => fitWords(el)); }
  if (n === 3) renderStep3();
}
const amtCents = () => Core.inputToCents(W.amt);

function renderAmount() {
  const el = $("amount");
  el.querySelector(".val").textContent = Core.displayInput(W.amt);
  el.classList.toggle("zero", !W.amt);
  if (!$("amtHint").classList.contains("err")) $("amtHint").textContent = W.amt ? "" : t("typeAmt");
  $("amtOk").disabled = amtCents() <= 0;
  document.querySelectorAll("#typeSw button").forEach((b) => {
    b.classList.toggle("on", b.dataset.type === W.type);
    b.classList.toggle("in", b.dataset.type === "in");
  });
  fitText(el, 28);
}
function bump(msgKey) {
  const el = $("amount");
  el.classList.remove("shake");
  void el.offsetWidth;
  el.classList.add("shake");
  if (msgKey) { $("amtHint").textContent = t(msgKey); $("amtHint").classList.add("err"); }
}
$("keypad").onclick = (e) => {
  const b = e.target.closest(".key");
  if (!b) return;
  const res = Core.keypadPress(W.amt, b.dataset.k || b.textContent.trim());
  if (res.error) return bump(res.error === "maxInt" ? "tooBig" : "maxDec");
  $("amtHint").classList.remove("err");
  W.amt = res.value;
  renderAmount();
};
$("typeSw").onclick = (e) => { const b = e.target.closest("button"); if (!b) return; W.type = b.dataset.type; renderAmount(); };
$("amtOk").onclick = () => { if (amtCents() > 0) setStep(2); else bump(); };
$("wBack").onclick = () => { if (W.step > 1) setStep(W.step - 1); };
$("wClose").onclick = closeSheets;
$("addBtn").onclick = () => openWizard(null);

function renderCatGrid() {
  $("sum2").className = "pill-sum num" + (W.type === "in" ? " in" : "");
  $("sum2").textContent = Core.formatSigned(amtCents(), W.type === "in");
  const vis = sortedCats().filter((c) => !c.hidden || c.id === W.cat);
  const first = vis.filter((c) => c.type === W.type), second = vis.filter((c) => c.type !== W.type);
  const tile = (c) => `<button class="cat-btn ${c.type}${c.id === W.cat ? " sel" : ""}" data-cat="${esc(c.id)}"><span class="e">${esc(c.emoji)}</span><span class="l">${esc(c.name).replace(/\//g, "/<wbr>")}</span></button>`;
  const lbl = (type) => esc(type === "out" ? t("outs") : t("ins"));
  $("catGrid").innerHTML =
    `<div class="sec">${lbl(W.type)}</div><div class="cats">${first.map(tile).join("")}<button class="cat-btn new" data-newcat><span class="e">＋</span><span class="l">${esc(t("newCat"))}</span></button></div>` +
    (second.length ? `<div class="sec">${lbl(W.type === "out" ? "in" : "out")}</div><div class="cats">${second.map(tile).join("")}</div>` : "");
}
$("catGrid").onclick = (e) => {
  if (e.target.closest("[data-newcat]")) return openCatSheet({ fromWizard: true });
  const b = e.target.closest("[data-cat]");
  if (!b) return;
  W.cat = b.dataset.cat;
  W.type = catById(W.cat).type;
  setStep(3);
};

function renderStep3() {
  const td = today(), cy = curYear(), c = catById(W.cat);
  $("sum3").className = "pill-sum num" + (c.type === "in" ? " in" : "");
  $("sum3").innerHTML = `<span>${esc(c.emoji)}</span><span>${Core.formatSigned(amtCents(), c.type === "in")}</span><span class="cat">${esc(c.name)}</span>`;
  $("dTodaySub").textContent = longDate(td, cy);
  $("dYestSub").textContent = shortDate(Core.addDays(td, -1));
  // Pulsante rapido per il giorno dell'operazione (modifica) o per il giorno che si sta guardando
  const keep = W.editId ? W.origDate : viewDay;
  const showKeep = keep && keep !== td && keep !== Core.addDays(td, -1);
  $("dKeep").hidden = !showKeep;
  if (showKeep) {
    $("dKeep").querySelector("span").textContent = shortDate(keep, cy);
    $("dKeepSub").textContent = W.editId ? t("keepDate") : t("weekdays")[Core.parseISO(keep).getDay()];
  }
  $("dOther").value = "";
  $("dOtherSub").innerHTML = '<svg class="ico sm" aria-hidden="true"><use href="#i-calendar"/></svg>';
}
$("dToday").onclick = () => saveOp(today());
$("dYest").onclick = () => saveOp(Core.addDays(today(), -1));
$("dKeep").onclick = () => saveOp(W.editId ? W.origDate : viewDay);
$("dOther").onchange = (e) => { if (Core.isValidISO(e.target.value)) saveOp(e.target.value); };
$("dOther").onclick = (e) => {
  // Su PC apre il calendario con un clic ovunque sul pulsante
  if (matchMedia("(pointer: fine)").matches && e.target.showPicker) { try { e.target.showPicker(); } catch (err) { /* ignora */ } }
};
$("noteIn").addEventListener("keydown", (e) => { if (e.key === "Enter") e.target.blur(); });

function saveOp(date) {
  if (!W.cat || amtCents() <= 0) return;
  const note = $("noteIn").value.trim().slice(0, 60);
  const now = Date.now(), amount = amtCents();
  let op;
  if (W.editId) {
    op = S.operations.find((o) => o.id === W.editId);
    if (!op) return closeSheets();
    const before = { ...op };
    Object.assign(op, { date, categoryId: W.cat, amount, note, updatedAt: now });
    dbWrite(DB.putOperation(op));
    toast(t("updated"), () => { Object.assign(op, before); dbWrite(DB.putOperation(op)); });
  } else {
    op = { id: Core.uuid(), date, categoryId: W.cat, amount, note, createdAt: now, updatedAt: now };
    S.operations.push(op);
    dbWrite(DB.putOperation(op));
    toast(t("saved", { a: fmt(amount), c: catById(W.cat).name }), () => {
      S.operations = S.operations.filter((o) => o.id !== op.id);
      dbWrite(DB.deleteOperation(op.id));
    });
  }
  closeSheets();
  viewDay = date;
  if (current !== "home") go("home");
  renderAll();
  const el = document.querySelector(`[data-op="${CSS.escape(op.id)}"]`);
  if (el) {
    el.classList.add("flash");
    el.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }
}

/* ---- Dettaglio operazione ---- */
let curOp = null;
$("ops").onclick = (e) => {
  const b = e.target.closest("[data-op]");
  if (!b) return;
  curOp = S.operations.find((o) => o.id === b.dataset.op);
  if (!curOp) return;
  const c = catById(curOp.categoryId), isIn = c.type === "in";
  $("oIc").textContent = c.emoji;
  $("oIc").className = "ic" + (isIn ? " in" : "");
  $("oAmt").textContent = opSigned(curOp);
  $("oAmt").className = "amt num" + (isIn ? " c-pos" : "");
  $("oMeta").innerHTML = `<b>${esc(c.name)}</b><br>${esc(longDate(curOp.date, curYear()))}${curOp.note ? "<br>" + esc(curOp.note) : ""}`;
  openSheet("opSheet");
};
$("oDel").onclick = () => {
  const op = curOp;
  if (!op) return;
  S.operations = S.operations.filter((o) => o.id !== op.id);
  dbWrite(DB.deleteOperation(op.id));
  closeSheets();
  renderAll();
  toast(t("deleted"), () => { S.operations.push(op); dbWrite(DB.putOperation(op)); });
};
$("oEdit").onclick = () => { const op = curOp; closeSheets(); setTimeout(() => openWizard(op), 150); };

/* ---------------- Categorie: nuova / modifica ---------------- */
const EMOJIS = ["🛒", "🍝", "🍽️", "☕", "🍕", "🍺", "🥐", "🍣", "⛽", "🚗", "🚌", "🚆", "✈️", "🅿️", "🏠", "🔑", "🏢", "💡", "🔥", "💧", "📶", "📱", "💊", "🏥", "🦷", "🐶", "👶", "🎁", "👕", "👟", "💇", "🧴", "📚", "🎓", "🎮", "🎬", "🎉", "🏋️", "⚽", "🧾", "🏦", "💳", "🔧", "🧹", "🚬", "💶", "💼", "💰", "📈", "🤝", "❔"];
let nc = { mode: "new", id: null, type: "out", emoji: "🛒", fromWizard: false };

function openCatSheet({ fromWizard = false, cat = null } = {}) {
  nc = cat
    ? { mode: "edit", id: cat.id, type: cat.type, emoji: cat.emoji, fromWizard: false }
    : { mode: "new", id: null, type: fromWizard ? W.type : "out", emoji: "🛒", fromWizard };
  $("ncTitle").textContent = t(cat ? "editCat" : "newCat");
  $("ncName").value = cat ? cat.name : "";
  $("ncName").placeholder = "";
  const list = EMOJIS.includes(nc.emoji) ? EMOJIS : [nc.emoji, ...EMOJIS];
  $("ncEmoji").innerHTML = list.map((e) => `<button data-e="${esc(e)}">${esc(e)}</button>`).join("");
  $("ncExtra").hidden = !cat;
  if (cat) {
    const n = usage().get(cat.id) || 0;
    $("ncHide").textContent = cat.hidden ? t("show") : t("hide");
    $("ncDel").hidden = cat.builtin || n > 0;
  }
  renderNc();
  if (fromWizard) $("addSheet").classList.remove("show");
  openSheet("catSheet");
}
function renderNc() {
  document.querySelectorAll("#ncType button").forEach((b) => b.classList.toggle("on", b.dataset.type === nc.type));
  document.querySelectorAll("#ncEmoji button").forEach((b) => b.classList.toggle("on", b.dataset.e === nc.emoji));
}
function closeCatSheet() {
  $("catSheet").classList.remove("show");
  if (nc.fromWizard) { $("addSheet").classList.add("show"); setStep(2); } else closeSheets();
}
$("ncClose").onclick = closeCatSheet;
$("ncType").onclick = (e) => { const b = e.target.closest("button"); if (b) { nc.type = b.dataset.type; renderNc(); } };
$("ncEmoji").onclick = (e) => { const b = e.target.closest("button"); if (b) { nc.emoji = b.dataset.e; renderNc(); } };
$("ncName").addEventListener("keydown", (e) => { if (e.key === "Enter") e.target.blur(); });
$("ncSave").onclick = () => {
  const name = Core.normalizeCatName($("ncName").value);
  if (!name) { $("ncName").placeholder = t("nameReq"); $("ncName").focus(); return; }
  let c;
  if (nc.mode === "edit") {
    c = catById(nc.id);
    Object.assign(c, { name, emoji: nc.emoji, type: nc.type });
  } else {
    c = { id: "c-" + Core.uuid().slice(0, 8), name, emoji: nc.emoji, type: nc.type, builtin: false, hidden: false, order: Math.max(-1, ...S.categories.map((x) => x.order)) + 1 };
    S.categories.push(c);
  }
  dbWrite(DB.putCategory(c));
  $("catSheet").classList.remove("show");
  if (nc.fromWizard) {
    W.cat = c.id; W.type = c.type;
    $("addSheet").classList.add("show");
    setStep(3);
  } else {
    closeSheets();
    toast(t("catSaved"));
  }
  renderAll();
};
$("ncHide").onclick = () => { toggleHidden(nc.id); closeSheets(); };
$("ncDel").onclick = () => { deleteCategory(nc.id); closeSheets(); };

function toggleHidden(id) {
  const c = catById(id);
  c.hidden = !c.hidden;
  dbWrite(DB.putCategory(c));
  renderCats();
}
function deleteCategory(id) {
  const c = S.categories.find((x) => x.id === id);
  if (!c || c.builtin || usage().get(id)) return; // solo categorie mie mai usate
  S.categories = S.categories.filter((x) => x.id !== id);
  dbWrite(DB.deleteCategory(id));
  renderCats();
  toast(t("catDeleted"), () => { S.categories.push(c); dbWrite(DB.putCategory(c)); });
}
$("catAddWide").onclick = () => openCatSheet();
$("scr-cats").addEventListener("click", (e) => {
  const h = e.target.closest("[data-hide]");
  if (h) return toggleHidden(h.dataset.hide);
  const d = e.target.closest("[data-del]");
  if (d) return deleteCategory(d.dataset.del);
  const ed = e.target.closest("[data-editcat]");
  if (ed) openCatSheet({ cat: catById(ed.dataset.editcat) });
});

/* ---- Riordino trascinando la maniglia ☰ ---- */
let drag = null;
$("scr-cats").addEventListener("pointerdown", (e) => {
  const h = e.target.closest("[data-handle]");
  if (!h || drag) return;
  e.preventDefault();
  const row = h.closest(".cat-row");
  drag = { row, list: row.parentElement, y: e.clientY, pid: e.pointerId, scroller: $("catsScroll"), raf: 0 };
  try { h.setPointerCapture(e.pointerId); } catch (err) { /* ignora */ }
  row.classList.add("dragging");
  drag.list.classList.add("dragging-list");
  const loop = () => {
    if (!drag) return;
    const r = drag.scroller.getBoundingClientRect();
    if (drag.y < r.top + 60) drag.scroller.scrollTop -= 8;
    else if (drag.y > r.bottom - 60) drag.scroller.scrollTop += 8;
    placeDragged();
    drag.raf = requestAnimationFrame(loop);
  };
  drag.raf = requestAnimationFrame(loop);
});
function placeDragged() {
  const others = [...drag.list.children].filter((r) => r !== drag.row);
  const before = others.find((r) => { const b = r.getBoundingClientRect(); return drag.y < b.top + b.height / 2; }) || null;
  if (drag.row.nextElementSibling !== before) drag.list.insertBefore(drag.row, before);
}
document.addEventListener("pointermove", (e) => { if (drag && e.pointerId === drag.pid) drag.y = e.clientY; });
function endDrag(e) {
  if (!drag || e.pointerId !== drag.pid) return;
  cancelAnimationFrame(drag.raf);
  drag.row.classList.remove("dragging");
  drag.list.classList.remove("dragging-list");
  drag = null;
  const ids = [...$("cOut").children, ...$("cIn").children].map((r) => r.dataset.cid);
  const changed = [];
  ids.forEach((id, i) => { const c = catById(id); if (c.order !== i) { c.order = i; changed.push(c); } });
  if (changed.length) dbWrite(DB.putCategories(changed));
}
document.addEventListener("pointerup", endDrag);
document.addEventListener("pointercancel", endDrag);

/* ---------------- Avviso con Annulla ---------------- */
let toastTimer, lastUndo = null;
function toast(msg, undo = null) {
  lastUndo = undo;
  $("toastTx").textContent = msg;
  $("toast").classList.toggle("noundo", !undo);
  $("toast").classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { $("toast").classList.remove("show"); lastUndo = null; }, 4000);
}
$("toastUndo").onclick = () => {
  if (lastUndo) { lastUndo(); lastUndo = null; renderAll(); }
  $("toast").classList.remove("show");
};

/* ---------------- Backup ed export ---------------- */
// Su iPhone apre il foglio di condivisione (Salva su File / iCloud); su PC scarica il file.
// Va chiamata direttamente dal tocco: navigator.share richiede un gesto dell'utente.
function shareOrDownload(blob, filename) {
  const file = new File([blob], filename, { type: blob.type });
  const touch = matchMedia("(pointer: coarse)").matches;
  if (touch && navigator.canShare && navigator.share) {
    let can = false;
    try { can = navigator.canShare({ files: [file] }); } catch (e) { /* ignora */ }
    if (can) {
      return navigator.share({ files: [file], title: filename }).then(() => true, (err) => {
        if (err && err.name === "AbortError") return false;
        download(blob, filename);
        return true;
      });
    }
  }
  download(blob, filename);
  return Promise.resolve(true);
}
function download(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url; a.download = filename;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}
function exportBackup() {
  const json = JSON.stringify(Core.makeBackup(S), null, 1);
  shareOrDownload(new Blob([json], { type: "application/json" }), `jino-backup-${today()}.json`).then((ok) => {
    if (!ok) return;
    S.settings.lastBackup = Date.now();
    dbWrite(DB.saveSettings(S.settings));
    toast(t("exportOk"));
    renderHome(); renderSettings();
  });
}
function exportCsv() {
  shareOrDownload(new Blob([Core.toCSV(S)], { type: "text/csv;charset=utf-8" }), `jino-${today()}.csv`);
}
$("expJson").onclick = exportBackup;
$("backupBanner").onclick = exportBackup;
$("expCsv").onclick = exportCsv;
$("impJson").onclick = () => $("impFile").click();
$("impFile").onchange = async (e) => {
  const file = e.target.files && e.target.files[0];
  e.target.value = "";
  if (!file) return;
  let data;
  try {
    data = Core.validateBackup(JSON.parse(await file.text()));
  } catch (err) {
    console.warn(err);
    return toast(t("importErr"));
  }
  if (!confirm(t("importConfirm", { n: data.operations.length, c: data.categories.length, m: S.operations.length }))) return;
  data.settings.lang = S.settings.lang; // la lingua resta quella in uso
  try {
    await DB.replaceAll(data);
  } catch (err) {
    console.error(err);
    return toast(t("dbError"));
  }
  S = data;
  viewDay = today();
  renderAll();
  toast(t("importOk", { n: data.operations.length }));
};

/* ---------------- Service worker: offline e aggiornamenti ---------------- */
function setupServiceWorker() {
  if (!("serviceWorker" in navigator) || location.protocol === "file:") return;
  let updateRequested = false;
  const showUpdate = (worker) => {
    $("updBar").hidden = false;
    $("updBar").onclick = () => { updateRequested = true; worker.postMessage({ type: "SKIP_WAITING" }); };
  };
  navigator.serviceWorker.addEventListener("controllerchange", () => { if (updateRequested) location.reload(); });
  navigator.serviceWorker.register("sw.js").then((reg) => {
    if (reg.waiting && navigator.serviceWorker.controller) showUpdate(reg.waiting);
    reg.addEventListener("updatefound", () => {
      const w = reg.installing;
      if (!w) return;
      w.addEventListener("statechange", () => { if (w.state === "installed" && navigator.serviceWorker.controller) showUpdate(w); });
    });
    document.addEventListener("visibilitychange", () => { if (!document.hidden) reg.update().catch(() => {}); });
  }).catch((err) => console.warn("SW", err));
}

/* ---------------- Cambio di giorno a mezzanotte (l'app può restare aperta in memoria) ---------------- */
function checkNewDay() {
  const td = today();
  if (td === lastToday) return;
  if (viewDay === lastToday) viewDay = td;
  lastToday = td;
  renderAll();
}
document.addEventListener("visibilitychange", () => { if (!document.hidden) checkNewDay(); });
setInterval(checkNewDay, 60000);
window.addEventListener("resize", () => fitAll($("scr-" + current)));
document.addEventListener("gesturestart", (e) => e.preventDefault()); // niente zoom con due dita su iOS

/* ---------------- Avvio ---------------- */
async function boot() {
  applyStaticI18n();
  renderAll();
  try {
    S = await DB.loadAll();
    if (S.settings.lang !== LANG && I18N[S.settings.lang]) setLang(S.settings.lang);
  } catch (err) {
    console.error(err);
    toast(t("noDb"));
  }
  applyStaticI18n();
  renderAll();
  DB.persist().then((p) => { persisted = p; renderSettings(); });
  setupServiceWorker();
}
boot();
