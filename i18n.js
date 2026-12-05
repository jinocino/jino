"use strict";
// Testi dell'interfaccia in italiano e cinese. Per aggiungere/correggere una traduzione basta modificare qui.
// {x} viene sostituito con i valori passati a t("chiave", { x: ... }).
// I nomi delle categorie NON si traducono: sono etichette scelte dall'utente.
const I18N = {
  it: {
    appName: "JIN·O",
    add: "Aggiungi", navCats: "Categorie", navCatsLong: "Categorie", navStats: "Riepilogo", stats: "Riepilogo",
    month: "Spese {m}", year: "Spese {y}", inShort: "Entrate", balance: "Saldo",
    today: "OGGI", yesterday: "IERI", otherDay: "Altro giorno", keepDate: "Stessa data",
    dayTot: "Totale del giorno", empty: "Nessuna operazione in questo giorno", emptyHint: "Tocca “Aggiungi” per registrarne una",
    out: "Spesa", in: "Entrata", confirm: "Conferma", step1: "Importo", step2: "Categoria", step3: "Quando?",
    typeAmt: "Digita l'importo", tooBig: "Importo troppo alto", maxDec: "Massimo 2 decimali", notePh: "Nota (facoltativa)",
    outs: "Spese", ins: "Entrate", newCat: "Nuova categoria", editCat: "Modifica categoria",
    catName: "Nome", catType: "Tipo", catIcon: "Icona", save: "Salva",
    catHint: "Trascina ☰ per cambiare l'ordine (è lo stesso della griglia in “Aggiungi”). Tocca una categoria per rinominarla o cambiare icona. Le categorie di base si possono solo nascondere; quelle create da te si possono eliminare se non sono mai state usate.",
    hide: "Nascondi", show: "Mostra", hidden: "nascosta", used: "{n} operazioni", used1: "1 operazione", unused: "mai usata",
    builtin: "di base", catDeleted: "Categoria eliminata", catSaved: "Categoria salvata",
    saved: "Salvato: {a} · {c}", deleted: "Operazione eliminata", updated: "Modificato", undo: "Annulla",
    detail: "Operazione", delete: "Elimina", edit: "Modifica",
    outMonth: "Uscite del mese", inLine: "Entrate {v}", ops: "{n} operazioni", ops1: "1 operazione",
    byCat: "Per categoria", yearMonths: "Mesi del {y}", noData: "Nessun dato", nameReq: "Scrivi un nome",
    settings: "Impostazioni", language: "Lingua", backup: "Backup",
    exportBackup: "Esporta backup", exportBackupSub: "File JSON da salvare su File / iCloud",
    importBackup: "Importa backup", importBackupSub: "Sostituisce tutti i dati attuali",
    exportCsv: "Esporta CSV", exportCsvSub: "Per Excel: data;tipo;categoria;importo;nota",
    lastBackup: "Ultimo backup: {d}", neverBackup: "Nessun backup fatto finora",
    importConfirm: "Importare questo backup?\n\n{n} operazioni e {c} categorie sostituiranno i dati attuali ({m} operazioni). L'operazione non si può annullare.",
    importOk: "Backup importato: {n} operazioni", importErr: "File di backup non valido", exportOk: "Backup esportato",
    backupReminder: "Fai un backup: l'ultimo ha più di 30 giorni", backupReminderNever: "Non hai ancora fatto un backup dei tuoi dati",
    backupNow: "Esporta",
    updateAvail: "Nuova versione disponibile, tocca per aggiornare",
    about: "Informazioni", version: "Versione {v}",
    localData: "I dati restano solo su questo dispositivo, senza account né server. Esporta un backup ogni tanto.",
    persistOk: "Archivio permanente attivo", persistNo: "Archivio permanente non confermato dal sistema",
    dbError: "Errore nel salvataggio dei dati", noDb: "Il browser non permette di salvare i dati (IndexedDB non disponibile).",
    back: "Indietro", close: "Chiudi", prev: "Precedente", next: "Successivo",
    weekdays: ["domenica", "lunedì", "martedì", "mercoledì", "giovedì", "venerdì", "sabato"],
    months: ["gennaio", "febbraio", "marzo", "aprile", "maggio", "giugno", "luglio", "agosto", "settembre", "ottobre", "novembre", "dicembre"],
    monthsShort: ["gen", "feb", "mar", "apr", "mag", "giu", "lug", "ago", "set", "ott", "nov", "dic"],
  },
  zh: {
    appName: "JIN·O",
    add: "记一笔", navCats: "分类", navCatsLong: "分类管理", navStats: "统计", stats: "统计",
    month: "{m}支出", year: "{y}年支出", inShort: "收入", balance: "结余",
    today: "今天", yesterday: "昨天", otherDay: "其他日期", keepDate: "原日期",
    dayTot: "当日合计", empty: "这一天还没有记录", emptyHint: "点击“记一笔”添加",
    out: "支出", in: "收入", confirm: "确认", step1: "金额", step2: "分类", step3: "哪一天？",
    typeAmt: "输入金额", tooBig: "金额过大", maxDec: "最多两位小数", notePh: "备注（可选）",
    outs: "支出", ins: "收入", newCat: "新分类", editCat: "修改分类",
    catName: "名称", catType: "类型", catIcon: "图标", save: "保存",
    catHint: "拖动 ☰ 调整顺序（与“记一笔”中的顺序相同）。点击分类可改名或换图标。默认分类只能隐藏；自己创建且从未使用的分类可以删除。",
    hide: "隐藏", show: "显示", hidden: "已隐藏", used: "{n} 笔", used1: "1 笔", unused: "未使用",
    builtin: "默认", catDeleted: "分类已删除", catSaved: "分类已保存",
    saved: "已保存：{a} · {c}", deleted: "已删除", updated: "已修改", undo: "撤销",
    detail: "记录详情", delete: "删除", edit: "修改",
    outMonth: "本月支出", inLine: "收入 {v}", ops: "{n} 笔", ops1: "1 笔",
    byCat: "按分类", yearMonths: "{y}年各月", noData: "暂无数据", nameReq: "请输入名称",
    settings: "设置", language: "语言", backup: "备份",
    exportBackup: "导出备份", exportBackupSub: "JSON 文件，可保存到“文件”/iCloud",
    importBackup: "导入备份", importBackupSub: "将替换当前所有数据",
    exportCsv: "导出 CSV", exportCsvSub: "用于 Excel：日期;类型;分类;金额;备注",
    lastBackup: "上次备份：{d}", neverBackup: "尚未备份",
    importConfirm: "导入此备份？\n\n{n} 笔记录和 {c} 个分类将替换当前数据（{m} 笔记录）。此操作无法撤销。",
    importOk: "已导入备份：{n} 笔", importErr: "备份文件无效", exportOk: "备份已导出",
    backupReminder: "请备份：上次备份已超过 30 天", backupReminderNever: "您还没有备份过数据",
    backupNow: "导出",
    updateAvail: "有新版本，点击更新",
    about: "关于", version: "版本 {v}",
    localData: "数据只保存在此设备上，无需账号，也没有服务器。请定期导出备份。",
    persistOk: "已启用持久存储", persistNo: "系统未确认持久存储",
    dbError: "保存数据时出错", noDb: "此浏览器无法保存数据（IndexedDB 不可用）。",
    back: "返回", close: "关闭", prev: "上一个", next: "下一个",
    weekdays: ["星期日", "星期一", "星期二", "星期三", "星期四", "星期五", "星期六"],
    months: ["1月", "2月", "3月", "4月", "5月", "6月", "7月", "8月", "9月", "10月", "11月", "12月"],
    monthsShort: ["1月", "2月", "3月", "4月", "5月", "6月", "7月", "8月", "9月", "10月", "11月", "12月"],
  },
};

let LANG = "it";
try { const l = localStorage.getItem("contaspese.lang"); if (l && I18N[l]) LANG = l; } catch (e) { /* ignora */ }

function t(key, vars) {
  let s = I18N[LANG][key] ?? I18N.it[key] ?? key;
  if (vars && typeof s === "string") s = s.replace(/\{(\w+)\}/g, (_, k) => (vars[k] ?? ""));
  return s;
}

function applyStaticI18n() {
  document.documentElement.lang = LANG === "zh" ? "zh-CN" : "it";
  document.querySelectorAll("[data-i18n]").forEach((el) => { el.textContent = t(el.dataset.i18n); });
  document.querySelectorAll("[data-i18n-ph]").forEach((el) => { el.placeholder = t(el.dataset.i18nPh); });
  document.querySelectorAll("[data-i18n-aria]").forEach((el) => { el.setAttribute("aria-label", t(el.dataset.i18nAria)); });
  document.querySelectorAll("[data-lang]").forEach((b) => b.classList.toggle("active", b.dataset.lang === LANG));
}

function setLang(l) {
  if (!I18N[l]) return;
  LANG = l;
  try { localStorage.setItem("contaspese.lang", l); } catch (e) { /* ignora */ }
}

/* ---- Date nella lingua scelta (niente toLocaleDateString: risultato identico su ogni dispositivo) ---- */
function monthName(y, m) {
  const s = t("months")[m];
  return LANG === "zh" ? s : s.charAt(0).toUpperCase() + s.slice(1);
}
function monthYear(y, m) { return LANG === "zh" ? `${y}年${m + 1}月` : `${monthName(y, m)} ${y}`; }
function longDate(iso, currentYear) {
  const d = Core.parseISO(iso);
  const y = d.getFullYear(), showYear = y !== currentYear;
  if (LANG === "zh") return `${showYear ? y + "年" : ""}${d.getMonth() + 1}月${d.getDate()}日 ${t("weekdays")[d.getDay()]}`;
  return `${t("weekdays")[d.getDay()]} ${d.getDate()} ${t("months")[d.getMonth()]}${showYear ? " " + y : ""}`;
}
function shortDate(iso, currentYear) {
  const d = Core.parseISO(iso);
  const showYear = currentYear !== undefined && d.getFullYear() !== currentYear;
  if (LANG === "zh") return `${showYear ? d.getFullYear() + "年" : ""}${d.getMonth() + 1}月${d.getDate()}日`;
  return `${d.getDate()} ${t("monthsShort")[d.getMonth()]}${showYear ? " " + d.getFullYear() : ""}`;
}
