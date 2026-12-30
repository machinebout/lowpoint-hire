"use strict";
// Lowpoint Hire: what a new hire really costs, the revenue needed to cover it and when it pays back, from a ```hire code block.
const obsidian = require("obsidian");

const SVGNS = "http://www.w3.org/2000/svg";
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const PCT_KEYS = ["employer tax", "gross margin", "raise"];
const AMT_KEYS = ["salary", "revenue", "ramp"];
const ALIASES = { "payroll tax": "employer tax", "taxes": "employer tax", "tax": "employer tax", "margin": "gross margin", "gm": "gross margin",
  "yearly salary": "salary", "pay": "salary", "revenue per month": "revenue", "monthly revenue": "revenue", "ramp months": "ramp", "ramp up": "ramp", "yearly raise": "raise" };

function num(v) { if (typeof v === "number") return isFinite(v) ? v : NaN; const x = parseFloat(String(v == null ? "" : v).replace(/[,\s%$]/g, "")); return isFinite(x) ? x : NaN; }
function key(k) { k = String(k).toLowerCase().trim().replace(/\s+/g, " "); return ALIASES[k] || k; }
function thisMonth() { const d = new Date(); return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0"); }
function monthLabel(start, i) { const m = /^(\d{4})-(\d{2})$/.exec(start); if (!m) return "M" + i; const t = (+m[2] - 1) + i - 1; return MONTHS[((t % 12) + 12) % 12] + " " + (+m[1] + Math.floor(t / 12)); }

// "salary 85000" sets, "salary +10%" scales, "ramp -2" adds; "gross margin 60%" sets, "gross margin -5%" adds points.
function parseChanges(txt) {
  const out = [], errs = [];
  String(txt).split(",").map((x) => x.trim()).filter(Boolean).forEach((part) => {
    const m = /^([a-z ]+?)\s+([+-]?)\s*([\d.,]+)\s*(%?)$/i.exec(part);
    if (!m) { errs.push(part); return; }
    const k = key(m[1]);
    if (PCT_KEYS.indexOf(k) < 0 && AMT_KEYS.indexOf(k) < 0) { errs.push(part); return; }
    out.push({ k: k, sign: m[2], v: num(m[3]), pct: m[4] === "%" });
  });
  return { changes: out, errs: errs };
}

function apply(s, changes) {
  const q = Object.assign({}, s);
  (changes || []).forEach((c) => {
    if (PCT_KEYS.indexOf(c.k) >= 0) { const v = c.v / 100; q[c.k] = c.sign === "+" ? q[c.k] + v : c.sign === "-" ? q[c.k] - v : v; }
    else if (c.sign && c.pct) q[c.k] = q[c.k] * (1 + (c.sign === "-" ? -c.v : c.v) / 100);
    else q[c.k] = c.sign === "+" ? q[c.k] + c.v : c.sign === "-" ? q[c.k] - c.v : c.v;
  });
  q["employer tax"] = Math.max(0, q["employer tax"]); q["gross margin"] = Math.min(1, Math.max(0, q["gross margin"])); q.raise = Math.max(0, q.raise);
  q.salary = Math.max(0, q.salary); q.revenue = Math.max(0, q.revenue); q.ramp = Math.max(0, Math.round(q.ramp));
  return q;
}

function parseBlock(src) {
  const s = { currency: "", start: thisMonth(), months: 24, salary: NaN, "employer tax": 0, revenue: 0, "gross margin": 1, ramp: 0, raise: 0, monthly: 0, yearly: 0, once: 0, costs: [], scen: [] }, errors = [];
  String(src).split(/\r?\n/).forEach((raw, i) => {
    const line = raw.replace(/\s+#.*$/, "").trim();
    if (!line || line.charAt(0) === "#" || line.indexOf("//") === 0) return;
    const parts = line.split("|").map((x) => x.trim());
    if (/^scenario$/i.test(parts[0])) {
      if (parts.length < 3) { errors.push((i + 1) + ": expected scenario | name | salary 85000, ramp 2"); return; }
      const p = parseChanges(parts.slice(2).join(","));
      if (p.errs.length) errors.push((i + 1) + ": not understood in scenario: " + p.errs.join(", ").slice(0, 60));
      s.scen.push({ name: parts[1] || "Scenario", changes: p.changes });
      return;
    }
    if (/^cost$/i.test(parts[0])) {
      const m = /^([\d.,]+)\s*(monthly|a month|per month|\/month|yearly|a year|per year|\/year|once|one off)?$/i.exec(parts[1] || "");
      if (!m) { errors.push((i + 1) + ": expected cost | 400 monthly | name  (monthly, yearly or once)"); return; }
      const a = num(m[1]), kind = !m[2] || /mo/i.test(m[2]) ? "monthly" : /year/i.test(m[2]) ? "yearly" : "once";
      s[kind] += a; s.costs.push({ name: parts[2] || "Cost", amount: a, kind: kind });
      return;
    }
    const m = /^([a-z ]+?)\s*:\s*(.+)$/i.exec(line);
    if (!m) { errors.push((i + 1) + ": not understood: " + line.slice(0, 60)); return; }
    const k = key(m[1]), v = m[2].trim();
    if (k === "currency") { s.currency = v.slice(0, 6); return; }
    if (k === "start") { if (/^\d{4}-\d{2}$/.test(v)) s.start = v; else errors.push((i + 1) + ": start must look like 2027-02"); return; }
    const n = num(v);
    if (isNaN(n)) { errors.push((i + 1) + ": expected a number for " + k); return; }
    if (k === "months") { s.months = Math.max(1, Math.min(120, Math.round(n))); return; }
    if (PCT_KEYS.indexOf(k) >= 0) { s[k] = /%/.test(v) || n > 1 ? n / 100 : n; return; }
    if (AMT_KEYS.indexOf(k) >= 0) { s[k] = Math.max(0, n); return; }
    errors.push((i + 1) + ": unknown setting: " + m[1].slice(0, 30));
  });
  if (isNaN(s.salary)) { errors.push("add salary: the yearly salary"); s.salary = 0; }
  return { state: apply(s, []), errors: errors };
}

function calc(s0, changes) {
  const s = apply(s0, changes), rows = [];
  let cum = 0, low = 0, lowMonth = 0, payback = null, wasNeg = false;
  for (let i = 1; i <= s.months; i++) {
    const sal = s.salary * Math.pow(1 + s.raise, Math.floor((i - 1) / 12));
    const cost = sal * (1 + s["employer tax"]) / 12 + s.monthly + s.yearly / 12 + (i === 1 ? s.once : 0);
    const speed = s.ramp > 0 ? Math.min(1, i / s.ramp) : 1;
    const contrib = s.revenue * speed * s["gross margin"];
    cum += contrib - cost;
    if (cum < low) { low = cum; lowMonth = i; }
    if (cum < 0) wasNeg = true;
    if (payback === null && cum >= 0) payback = i;
    rows.push({ i: i, label: monthLabel(s.start, i), cost: cost, speed: speed, revenue: s.revenue * speed, contrib: contrib, net: contrib - cost, cum: cum });
  }
  const run = s.salary * (1 + s["employer tax"]) / 12 + s.monthly + s.yearly / 12;
  const year1 = s.salary * (1 + s["employer tax"]) + s.monthly * 12 + s.yearly + s.once;
  return { s: s, rows: rows, run: run, year1: year1, mult: s.salary > 0 ? year1 / s.salary : null,
    cover: s["gross margin"] > 0 ? run / s["gross margin"] : null, payback: payback, cash: -low, lowMonth: lowMonth, end: rows[rows.length - 1] };
}

function fmt(n, d) { if (n === null || n === undefined || !isFinite(n)) return "n/a"; d = d || 0; const p = Math.pow(10, d), v = Math.round(Math.abs(n) * p) / p;
  const t = v.toFixed(d).split("."); return (n < 0 && v !== 0 ? "-" : "") + t[0].replace(/\B(?=(\d{3})+(?!\d))/g, ",") + (t[1] ? "." + t[1] : ""); }
function pc(x) { return x === null || x === undefined || !isFinite(x) ? "n/a" : fmt(x * 100, 0) + "%"; }
function payText(r) { return r.payback !== null ? "month " + r.payback + " (" + r.rows[r.payback - 1].label + ")" : r.s.revenue > 0 ? "not within " + r.s.months + " months" : "no revenue set"; }

function svg(tag, attrs, parent) { const e = document.createElementNS(SVGNS, tag); Object.keys(attrs).forEach((k) => e.setAttribute(k, String(attrs[k]))); if (parent) parent.appendChild(e); return e; }

function drawChart(el, cases) {
  const w = 1000, h = 240, pad = 12, n = cases[0][1].rows.length;
  let max = 0, min = 0; cases.forEach((c) => c[1].rows.forEach((r) => { max = Math.max(max, r.cum); min = Math.min(min, r.cum); }));
  const span = (max - min) || 1, x = (i) => pad + (w - 2 * pad) * (n > 1 ? i / (n - 1) : 0), y = (v) => pad + (h - 2 * pad) * (1 - (v - min) / span);
  const g = svg("svg", { viewBox: "0 0 " + w + " " + h, class: "lh-chart", role: "img", "aria-label": "Cumulative profit or loss from the hire" }, el);
  svg("rect", { x: pad, y: y(0), width: w - 2 * pad, height: Math.max(0, y(min) - y(0)), class: "lh-loss" }, g);
  svg("line", { x1: pad, x2: w - pad, y1: y(0), y2: y(0), class: "lh-zero" }, g);
  cases.forEach((c, k) => svg("polyline", { points: c[1].rows.map((r, i) => x(i).toFixed(1) + "," + y(r.cum).toFixed(1)).join(" "), class: "lh-line lh-c" + (k % 5), fill: "none" }, g));
}

function render(src, el, ctx, plugin) {
  const p = parseBlock(src), s = p.state, cur = s.currency ? s.currency + " " : "";
  const base = calc(s), cases = [["Base", base]].concat(s.scen.map((x) => [x.name, calc(s, x.changes)]));
  const box = el.createDiv({ cls: "lh-box" });
  const head = box.createDiv({ cls: "lh-head" });
  head.createDiv({ cls: "lh-big", text: "True cost: " + cur + fmt(base.year1) + " in year one (" + fmt(base.mult, 2) + "x salary), " + cur + fmt(base.run) + " a month" });
  const bits = ["To cover the monthly cost the hire must bring " + cur + fmt(base.cover) + " of revenue a month at " + pc(s["gross margin"]) + " gross margin."];
  if (s.revenue > 0) bits.push("With " + cur + fmt(s.revenue) + " a month at full speed" + (s.ramp ? " after a " + s.ramp + " month ramp" : "") + ", the hire pays back in " + payText(base) +
    ". You need " + cur + fmt(base.cash) + " of cash to carry it until then. After " + s.months + " months: " + cur + fmt(base.end.cum) + ".");
  head.createDiv({ cls: "lh-lines", text: bits.join(" ") });
  drawChart(box, cases);
  if (cases.length > 1) { const lg = box.createDiv({ cls: "lh-legend" }); cases.forEach((c, k) => lg.createSpan({ cls: "lh-key lh-k" + (k % 5), text: c[0] })); }
  const tblHead = ["Case", "Year one cost", "Per month", "Revenue to cover", "Pays back", "Cash needed", "After " + s.months + " months"];
  const tblRows = cases.map((c) => [c[0], fmt(c[1].year1), fmt(c[1].run), fmt(c[1].cover), c[1].payback !== null ? c[1].rows[c[1].payback - 1].label : "no", fmt(c[1].cash), fmt(c[1].end.cum)]);
  const t = box.createEl("table", { cls: "lh-table" });
  const hr = t.createEl("thead").createEl("tr"); tblHead.forEach((x) => hr.createEl("th", { text: x }));
  const tb = t.createEl("tbody"); tblRows.forEach((row, k) => { const tr = tb.createEl("tr", { cls: k === 0 ? "lh-base" : "" }); row.forEach((x) => tr.createEl("td", { text: x })); });
  const det = box.createEl("details"); det.createEl("summary", { text: "Month by month (base case)" });
  const mt = det.createEl("table", { cls: "lh-table" }); const mh = mt.createEl("thead").createEl("tr");
  ["Month", "Cost", "Speed", "Revenue", "Gross profit", "Net", "Cumulative"].forEach((x) => mh.createEl("th", { text: x }));
  const mb = mt.createEl("tbody");
  base.rows.forEach((r) => { const tr = mb.createEl("tr", { cls: r.cum < 0 ? "lh-neg" : "" }); [r.label, fmt(r.cost), pc(r.speed), fmt(r.revenue), fmt(r.contrib), fmt(r.net), fmt(r.cum)].forEach((x) => tr.createEl("td", { text: x })); });
  proBar(plugin, box, ctx, "hire", () => "**" + head.firstChild.textContent + "**\n\n" + bits.join(" ") + "\n\n" + mdTable(tblHead, tblRows) + "\n",
    () => csvText(["Month", "Cost", "Speed", "Revenue", "Gross profit", "Net", "Cumulative"], base.rows.map((r) => [r.label, Math.round(r.cost), Math.round(r.speed * 100) + "%", Math.round(r.revenue), Math.round(r.contrib), Math.round(r.net), Math.round(r.cum)])));
  box.createDiv({ cls: "lh-note", text: "Monthly cost = salary x (1 + employer tax) / 12 + monthly costs + yearly costs / 12, plus one off costs in month 1. Revenue ramps up in a straight line over the ramp months. Check employer tax rates for your country." });
  if (p.errors.length) { const er = box.createDiv({ cls: "lh-errors" }); er.createEl("strong", { text: "Lines skipped" }); p.errors.forEach((x) => er.createDiv({ text: "Line " + x })); }
}

// ---- Lowpoint Pro (optional, paid): license check + Copy as Markdown + Export CSV ----
const PRO_PRODUCT_ID = "SwUTTnDUFGDDcmzZxdZ3Jw==";
const PRO_URL = "https://machinebout.gumroad.com/l/lowpoint-pro-obsidian";
const PRO_DEFAULTS = { licenseKey: "", pro: false };

async function verifyLicense(key) {
  const k = String(key || "").trim();
  if (!k) return { ok: false, msg: "Paste the license key from your receipt first." };
  try {
    const r = await obsidian.requestUrl({
      url: "https://api.gumroad.com/v2/licenses/verify",
      method: "POST",
      contentType: "application/x-www-form-urlencoded",
      body: "product_id=" + encodeURIComponent(PRO_PRODUCT_ID) + "&license_key=" + encodeURIComponent(k) + "&increment_uses_count=false",
      throw: false
    });
    let j = null;
    try { j = r.json; } catch (e) { j = null; }
    const p = j && j.purchase;
    if (j && j.success && p && !p.refunded && !p.chargebacked && !p.disputed) return { ok: true, msg: "Pro is on. Thank you!" };
    return { ok: false, msg: "This key was not accepted. Check it against your receipt email." };
  } catch (e) {
    return { ok: false, msg: "Could not reach the license check. Are you online?" };
  }
}

function mdTable(head, rows) {
  const esc = (v) => String(v).replace(/\|/g, "\\|");
  return ["| " + head.map(esc).join(" | ") + " |", "|" + head.map(() => " --- |").join(""), ...rows.map((r) => "| " + r.map(esc).join(" | ") + " |")].join("\n");
}

function csvText(head, rows) {
  const q = (v) => { const s = String(v); return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
  return [head, ...rows].map((r) => r.map(q).join(",")).join("\n") + "\n";
}

class ProModal extends obsidian.Modal {
  constructor(app, plugin) { super(app); this.plugin = plugin; }
  onOpen() {
    const c = this.contentEl;
    c.createEl("h3", { text: "Lowpoint Pro" });
    c.createEl("p", { text: "Pro adds Copy as Markdown (summary and tables ready to paste into an update, email or review note) and Export CSV (opens in Excel or Google Sheets) under every Lowpoint block, plus 6 ready money notes. One license key, paid once, works in every Lowpoint plugin (Hire, Rate, MRR, Runway, Break Even, Cash Flow)." });
    const a = c.createEl("a", { text: "Get a license key (paid, US$12)", href: PRO_URL });
    a.setAttr("target", "_blank");
    c.createEl("p", { text: "Already have a key? Paste it here. It is checked once with Gumroad's license service; nothing else is sent." });
    const inp = c.createEl("input", { type: "text", placeholder: "License key" });
    inp.style.width = "100%";
    const msg = c.createDiv();
    const b = c.createEl("button", { text: "Verify", cls: "mod-cta" });
    b.onclick = async () => {
      msg.setText("Checking...");
      const r = await this.plugin.setLicense(inp.value);
      msg.setText(r.msg);
      if (r.ok) setTimeout(() => this.close(), 900);
    };
  }
  onClose() { this.contentEl.empty(); }
}

class ProSettingTab extends obsidian.PluginSettingTab {
  constructor(app, plugin) { super(app, plugin); this.plugin = plugin; }
  display() {
    const c = this.containerEl;
    c.empty();
    c.createEl("p", { text: "The calculator is free and complete. Lowpoint Pro (optional, paid once) adds Copy as Markdown and Export CSV buttons under each block. Verifying a key sends it once to Gumroad's license service (api.gumroad.com); nothing else leaves your vault." });
    let val = this.plugin.settings.licenseKey;
    const st = new obsidian.Setting(c).setName("License key").setDesc(this.plugin.settings.pro ? "Pro is on." : "Not verified yet.")
      .addText((t) => t.setPlaceholder("License key").setValue(val).onChange((v) => { val = v; }))
      .addButton((b) => b.setButtonText("Verify").setCta().onClick(async () => {
        st.setDesc("Checking...");
        const r = await this.plugin.setLicense(val);
        st.setDesc(r.msg);
      }));
    new obsidian.Setting(c).setName("Get Lowpoint Pro").setDesc("US$12, one time, includes 6 ready money notes.")
      .addButton((b) => b.setButtonText("Open the page").onClick(() => window.open(PRO_URL)));
  }
}

function proBar(plugin, box, ctx, kind, getMd, getCsv) {
  if (!plugin) return;
  const bar = box.createDiv({ cls: "lp-pro-bar" });
  const tag = plugin.settings.pro ? "" : " (Pro)";
  const b1 = bar.createEl("button", { text: "Copy as Markdown" + tag });
  const b2 = bar.createEl("button", { text: "Export CSV" + tag });
  b1.onclick = async () => {
    if (!plugin.settings.pro) return new ProModal(plugin.app, plugin).open();
    await navigator.clipboard.writeText(getMd());
    new obsidian.Notice("Copied as Markdown.");
  };
  b2.onclick = async () => {
    if (!plugin.settings.pro) return new ProModal(plugin.app, plugin).open();
    const src = (ctx && ctx.sourcePath) || "Lowpoint.md";
    const base = src.replace(/\.md$/i, "");
    const d = new Date(), day = d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
    const path = obsidian.normalizePath(base + " " + kind + " " + day + ".csv");
    const ex = plugin.app.vault.getAbstractFileByPath(path);
    if (ex instanceof obsidian.TFile) await plugin.app.vault.modify(ex, getCsv()); else await plugin.app.vault.create(path, getCsv());
    new obsidian.Notice("Saved " + path);
  };
}
// ---- end Lowpoint Pro ----

const TEMPLATE = [
  "```hire",
  "currency: USD",
  "start: START",
  "months: 24",
  "salary: 60000          # yearly",
  "employer tax: 10%      # payroll taxes you pay on top",
  "cost | 450 monthly | Health insurance",
  "cost | 90 monthly | Software seats",
  "cost | 2500 once | Laptop and setup",
  "cost | 4000 once | Recruiting",
  "revenue: 11000         # monthly revenue the hire brings at full speed",
  "gross margin: 70%",
  "ramp: 4                # months to reach full speed",
  "raise: 3%              # yearly raise",
  "scenario | Senior hire | salary 85000, revenue 14000, ramp 2",
  "scenario | Slower ramp | ramp 8",
  "```",
  ""
].join("\n");

function template() { return TEMPLATE.replace("START", thisMonth()); }

class LowpointHire extends obsidian.Plugin {
  async onload() {
    this.settings = Object.assign({}, PRO_DEFAULTS, await this.loadData());
    this.addSettingTab(new ProSettingTab(this.app, this));
    this.registerMarkdownCodeBlockProcessor("hire", (src, el, ctx) => render(src, el, ctx, this));
    this.addCommand({ id: "insert-hire-calculator", name: "Insert a hiring cost calculator", editorCallback: (editor) => editor.replaceSelection(template()) });
  }
  async setLicense(key) {
    const r = await verifyLicense(key);
    this.settings.licenseKey = String(key || "").trim();
    this.settings.pro = r.ok;
    await this.saveData(this.settings);
    return r;
  }
}

module.exports = LowpointHire;
module.exports._test = { mdTable: mdTable, csvText: csvText, verifyLicense: verifyLicense, parseBlock: parseBlock, calc: calc, template: template, parseChanges: parseChanges };
