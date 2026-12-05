"use strict";
// Jino – logica pura (date, importi, totali, backup, CSV).
// Nessun accesso al DOM o al database: così si può verificare con tests/tests.html.
// Importi SEMPRE in centesimi interi. Date come stringhe locali "YYYY-MM-DD".

const Core = (() => {
  const TZ = "Europe/Rome";
  const DATA_VERSION = 1;
  const pad = (n) => String(n).padStart(2, "0");

  /* ---------------- Date ---------------- */
  const isoFromDate = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

  // "Oggi" nel fuso Europe/Rome, indipendente dal fuso del telefono.
  function todayISO(now = new Date()) {
    try {
      const parts = new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(now);
      const get = (type) => parts.find((p) => p.type === type).value;
      return `${get("year")}-${get("month")}-${get("day")}`;
    } catch (e) {
      return isoFromDate(now);
    }
  }
  // Mezzogiorno: nessun problema con il cambio dell'ora legale.
  const parseISO = (s) => { const [y, m, d] = s.split("-").map(Number); return new Date(y, m - 1, d, 12); };
  const addDays = (s, n) => { const d = parseISO(s); d.setDate(d.getDate() + n); return isoFromDate(d); };
  const diffDays = (a, b) => Math.round((parseISO(a) - parseISO(b)) / 864e5); // a − b in giorni
  const isValidISO = (s) => typeof s === "string" && /^\d{4}-\d{2}-\d{2}$/.test(s) && isoFromDate(parseISO(s)) === s;

  /* ---------------- Importi ---------------- */
  const group = (intStr) => intStr.replace(/\B(?=(\d{3})+(?!\d))/g, ".");

  // 185000 → "1.850,00 €" (separatore delle migliaia sempre presente, formato it-IT).
  function formatEUR(cents) {
    const c = Math.round(Number(cents) || 0);
    const abs = Math.abs(c);
    return `${c < 0 ? "−" : ""}${group(String(Math.floor(abs / 100)))},${pad(abs % 100)} €`;
  }
  // Con segno esplicito: "+250,00 €" / "−12,50 €"
  const formatSigned = (cents, positive) => (positive ? "+" : "−") + formatEUR(Math.abs(cents));
  // Saldo: segno in base al valore
  const formatBalance = (cents) => formatSigned(cents, cents >= 0);

  // Tastierino: max 7 cifre intere e 2 decimali. Restituisce { value, error }.
  const MAX_INT = 7, MAX_DEC = 2;
  function keypadPress(value, key) {
    const v = value || "";
    if (key === "del") return { value: v.slice(0, -1), error: null };
    if (key === ",") return { value: v.includes(",") ? v : (v || "0") + ",", error: null };
    if (!/^\d$/.test(key)) return { value: v, error: null };
    if (v.includes(",")) {
      if (v.split(",")[1].length >= MAX_DEC) return { value: v, error: "maxDec" };
      return { value: v + key, error: null };
    }
    const intPart = v === "0" ? "" : v;
    if (intPart.length >= MAX_INT) return { value: v, error: "maxInt" };
    return { value: intPart + key, error: null };
  }
  function inputToCents(v) {
    if (!v) return 0;
    const [i, d = ""] = v.split(",");
    return parseInt(i || "0", 10) * 100 + parseInt((d + "00").slice(0, 2), 10);
  }
  function centsToInput(c) {
    const i = Math.floor(c / 100), d = c % 100;
    return d ? `${i},${pad(d)}` : String(i);
  }
  // Come appare mentre si digita: "1234,5" → "1.234,5"
  function displayInput(v) {
    if (!v) return "0";
    const [i, d] = v.split(",");
    const g = group(i || "0");
    return d === undefined ? g : `${g},${d}`;
  }

  /* ---------------- Totali ---------------- */
  // uscite = somma operazioni di categorie "out"; entrate = "in"; saldo = entrate − uscite
  function sums(operations, categories, pred) {
    const types = new Map(categories.map((c) => [c.id, c.type]));
    let out = 0, inc = 0, n = 0;
    for (const o of operations) {
      if (!pred(o)) continue;
      n++;
      if (types.get(o.categoryId) === "in") inc += o.amount; else out += o.amount;
    }
    return { out, inc, n, balance: inc - out };
  }
  const daySums = (ops, cats, iso) => sums(ops, cats, (o) => o.date === iso);
  const monthSums = (ops, cats, ym) => sums(ops, cats, (o) => o.date.slice(0, 7) === ym);
  const yearSums = (ops, cats, y) => sums(ops, cats, (o) => o.date.slice(0, 4) === String(y));

  // Categorie del mese ordinate per importo: [{ id, amount, n }]
  function byCategory(ops, ym) {
    const per = new Map();
    for (const o of ops) {
      if (o.date.slice(0, 7) !== ym) continue;
      const r = per.get(o.categoryId) || { id: o.categoryId, amount: 0, n: 0 };
      r.amount += o.amount; r.n++;
      per.set(o.categoryId, r);
    }
    return [...per.values()].sort((a, b) => b.amount - a.amount);
  }

  /* ---------------- Categorie predefinite ---------------- */
  const DEFAULT_CATEGORIES = [
    ["benzina", "BENZINA", "⛽", "out"], ["mutuo", "MUTUO CASA", "🏠", "out"], ["gas", "GAS", "🔥", "out"],
    ["luce", "LUCE", "💡", "out"], ["internet", "INTERNET/TELEFONIA", "📶", "out"], ["condominio", "SPESE CONDOMINIALI", "🏢", "out"],
    ["colazione", "COLAZIONE", "☕", "out"], ["pranzo", "PRANZO", "🍝", "out"], ["cena", "CENA", "🍽️", "out"],
    ["svago", "SVAGO", "🎉", "out"], ["spesa", "SPESA", "🛒", "out"], ["affitto", "AFFITTO", "🔑", "out"],
    ["stipendio", "STIPENDIO", "💶", "in"], ["jianzhi", "兼职", "💼", "in"],
  ];
  const defaultCategories = () => DEFAULT_CATEGORIES.map(([id, name, emoji, type], i) => ({ id, name, emoji, type, builtin: true, hidden: false, order: i }));
  const defaultSettings = () => ({ lang: "it", lastBackup: null });

  const CAT_NAME_MAX = 22;
  const normalizeCatName = (s) => String(s || "").trim().replace(/\s+/g, " ").toUpperCase().slice(0, CAT_NAME_MAX);

  function uuid() {
    if (typeof crypto !== "undefined" && crypto.randomUUID) return crypto.randomUUID();
    return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (ch) => {
      const r = (Math.random() * 16) | 0;
      return (ch === "x" ? r : (r & 0x3) | 0x8).toString(16);
    });
  }

  /* ---------------- Backup ---------------- */
  function makeBackup(state, now = Date.now()) {
    return {
      version: DATA_VERSION,
      app: "JIN·O",
      exportedAt: new Date(now).toISOString(),
      categories: state.categories.map((c) => ({ ...c })),
      operations: state.operations.map((o) => ({ ...o })),
      settings: { ...state.settings },
    };
  }

  // Controlla un backup importato e lo normalizza. Lancia un Error se non è valido.
  function validateBackup(obj) {
    const fail = (why) => { throw new Error(why); };
    if (!obj || typeof obj !== "object") fail("not an object");
    if (typeof obj.version !== "number" || obj.version > DATA_VERSION) fail("version");
    if (!Array.isArray(obj.categories) || !Array.isArray(obj.operations)) fail("arrays");
    const ids = new Set();
    const categories = obj.categories.map((c, i) => {
      if (!c || typeof c.id !== "string" || !c.id) fail("category id");
      if (ids.has(c.id)) fail("duplicate category " + c.id);
      ids.add(c.id);
      if (c.type !== "in" && c.type !== "out") fail("category type");
      return {
        id: c.id, name: String(c.name ?? "").slice(0, 40) || "?", emoji: String(c.emoji || "❔"), type: c.type,
        builtin: !!c.builtin, hidden: !!c.hidden, order: Number.isFinite(c.order) ? c.order : i,
      };
    });
    const opIds = new Set();
    const operations = obj.operations.map((o) => {
      if (!o || typeof o.id !== "string" || !o.id || opIds.has(o.id)) fail("operation id");
      opIds.add(o.id);
      if (!isValidISO(o.date)) fail("operation date");
      if (!ids.has(o.categoryId)) fail("operation category " + o.categoryId);
      if (!Number.isInteger(o.amount) || o.amount < 0) fail("operation amount");
      const createdAt = Number.isFinite(o.createdAt) ? o.createdAt : 0;
      return { id: o.id, date: o.date, categoryId: o.categoryId, amount: o.amount, note: String(o.note ?? ""), createdAt, updatedAt: Number.isFinite(o.updatedAt) ? o.updatedAt : createdAt };
    });
    const s = obj.settings && typeof obj.settings === "object" ? obj.settings : {};
    const settings = { ...defaultSettings(), lang: s.lang === "zh" ? "zh" : "it", lastBackup: Number.isFinite(s.lastBackup) ? s.lastBackup : null };
    return { version: DATA_VERSION, categories, operations, settings };
  }

  /* ---------------- CSV per Excel ---------------- */
  const csvCell = (s) => { s = String(s ?? ""); return /[;"\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
  const csvAmount = (c) => `${Math.floor(c / 100)},${pad(c % 100)}`;
  function toCSV(state) {
    const cats = new Map(state.categories.map((c) => [c.id, c]));
    const rows = [...state.operations].sort((a, b) => a.date.localeCompare(b.date) || a.createdAt - b.createdAt);
    const lines = ["data;tipo;categoria;importo;nota"];
    for (const o of rows) {
      const c = cats.get(o.categoryId);
      lines.push([o.date, c && c.type === "in" ? "entrata" : "spesa", c ? c.name : o.categoryId, csvAmount(o.amount), o.note].map(csvCell).join(";"));
    }
    // BOM: Excel riconosce l'UTF-8 (accenti, emoji, cinese)
    return "﻿" + lines.join("\r\n") + "\r\n";
  }

  // Promemoria backup: più di 30 giorni dall'ultimo (o dalla prima operazione se mai fatto)
  const BACKUP_DAYS = 30;
  function needsBackup(state, now = Date.now()) {
    const limit = BACKUP_DAYS * 864e5;
    if (state.settings.lastBackup) return now - state.settings.lastBackup > limit;
    if (!state.operations.length) return false;
    const first = Math.min(...state.operations.map((o) => o.createdAt || now));
    return now - first > limit;
  }

  return {
    TZ, DATA_VERSION, pad, isoFromDate, todayISO, parseISO, addDays, diffDays, isValidISO,
    formatEUR, formatSigned, formatBalance, keypadPress, inputToCents, centsToInput, displayInput,
    sums, daySums, monthSums, yearSums, byCategory,
    defaultCategories, defaultSettings, CAT_NAME_MAX, normalizeCatName, uuid,
    makeBackup, validateBackup, toCSV, needsBackup, BACKUP_DAYS,
  };
})();
