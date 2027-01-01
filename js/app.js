// Visionneuse Chorégraphie : lecture seule d'un fichier .chore (ou archive .zip) sur téléphone / tablette.
// Le fichier est lu sur l'appareil : rien n'est envoyé sur internet.
"use strict";

import { parseChore, isEmptyMove, textOn, fullName } from "./chore.js";
import { readZip, sortArchive, baseName } from "./zip.js";
import * as store from "./store.js";
import { renderMarkdown } from "./markdown.js";

const $ = sel => document.querySelector(sel);
const view = $("#view");
const state = { projet: null, name: "", pdf: null, lexique: "", pdfUrl: null };

// ------------------------------------------------------------------ outils DOM
function h(tag, attrs = {}, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v == null || v === false) continue;
    if (k === "class") el.className = v;
    else if (k === "style") el.setAttribute("style", v);
    else if (k.startsWith("on")) el.addEventListener(k.slice(2), v);
    else el.setAttribute(k, v === true ? "" : v);
  }
  for (const k of kids.flat()) if (k != null && k !== false) el.append(k instanceof Node ? k : String(k));
  return el;
}
let toastTimer, toastAt = 0;
function toast(msg) {
  const t = $("#toast");
  toastAt = Date.now();
  t.textContent = msg; t.classList.add("show");
  clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove("show"), 2500);
}
function setBar(title, back) {
  $("#bar-title").textContent = title;
  const b = $("#btn-back");
  b.hidden = !back;
  b.onclick = () => { location.hash = back; };
}
function render(...nodes) {
  view.replaceChildren(...nodes.filter(n => n != null && n !== false));
  window.scrollTo(0, 0);
}

// ------------------------------------------------------------------ réglages
const prefs = {
  get(k, d) { try { const v = localStorage.getItem("vc." + k); return v == null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { try { localStorage.setItem("vc." + k, JSON.stringify(v)); } catch { /* stockage indisponible */ } },
};
function applyPrefs() {
  const theme = prefs.get("theme", "auto");
  if (theme === "auto") delete document.documentElement.dataset.theme;
  else document.documentElement.dataset.theme = theme;
  document.documentElement.style.setProperty("--scale", prefs.get("scale", 1));
  const dark = theme === "dark" || (theme === "auto" && matchMedia("(prefers-color-scheme: dark)").matches);
  document.querySelector('meta[name="theme-color"]').content = dark ? "#242527" : "#1f4e79";
}
$("#btn-theme").onclick = () => {
  const dark = document.documentElement.dataset.theme === "dark" ||
    (!document.documentElement.dataset.theme && matchMedia("(prefers-color-scheme: dark)").matches);
  prefs.set("theme", dark ? "light" : "dark"); applyPrefs();
};
const SCALES = [0.85, 1, 1.15, 1.3, 1.5];
function zoom(step) {
  const i = Math.max(0, Math.min(SCALES.length - 1, SCALES.indexOf(prefs.get("scale", 1)) + step));
  prefs.set("scale", SCALES[i === -1 ? 1 : i]); applyPrefs();
}
$("#btn-smaller").onclick = () => zoom(-1);
$("#btn-bigger").onclick = () => zoom(+1);

// ------------------------------------------------------------------ ouverture des fichiers
$("#file-input").addEventListener("change", async e => {
  const f = e.target.files[0];
  e.target.value = "";
  if (f) await openFile(f.name, await f.arrayBuffer());
});
function pickFile() { $("#file-input").click(); }

async function openFile(name, buffer, { silent = false } = {}) {
  try {
    const bytes = new Uint8Array(buffer);
    const isZip = bytes[0] === 0x50 && bytes[1] === 0x4b;
    let xml, pdf = null, lexique = "", choreName = name;
    if (isZip) {
      const parts = sortArchive(await readZip(buffer));
      if (!parts.chore) throw new Error("L'archive ne contient pas de fichier .chore.");
      xml = new TextDecoder("utf-8").decode(parts.chore.bytes);
      choreName = baseName(parts.chore.name);
      if (parts.pdf) pdf = new Blob([parts.pdf.bytes], { type: "application/pdf" });
      if (parts.csv) lexique = baseName(parts.csv.name).replace(/\.csv$/i, "");
    } else {
      xml = new TextDecoder("utf-8").decode(bytes);
    }
    const projet = parseChore(xml);
    setProject(projet, choreName, pdf, lexique);
    await store.saveCurrent({ name: choreName, source: name, xml, pdf, lexique, titre: projet.titre });
    if (!silent) toast(isZip ? `Archive ouverte : ${name}` : `Fichier ouvert : ${name}`);
    location.hash = "#projet";
    route();
  } catch (err) {
    toast(err.message || "Impossible de lire ce fichier.");
  }
}
function setProject(projet, name, pdf, lexique) {
  if (state.pdfUrl) URL.revokeObjectURL(state.pdfUrl);
  Object.assign(state, { projet, name, pdf, lexique, pdfUrl: pdf ? URL.createObjectURL(pdf) : null });
}

// ------------------------------------------------------------------ éléments communs
const byId = id => state.projet.combattants.find(c => c.id === id);
function badge(c) {
  return h("span", { class: "badge", style: `background:${c.color};color:${textOn(c.color)}` }, `ID ${c.id}`);
}
function who(c, extra) {
  return h("div", { class: "who" }, badge(c), h("span", { class: "name" }, fullName(c)), extra || null);
}
function targetLabel(id, meId) {
  if (!id) return null;
  const c = byId(id);
  if (!c) return null;
  return h("span", { class: "target", style: `color:${c.color}` },
    " \u2192 ", id === meId ? "vous" : (c.prenom || fullName(c)));
}
/** Lignes d'un mouvement : Main D, Main G, Déplacement, Force, Commentaire. */
function moveLines(m, meId) {
  const lines = [];
  const hand = (lab, main, zone, cible) => {
    if (!main && !zone && !cible) return;
    lines.push(h("li", {}, h("span", { class: "lab" }, lab),
      [main, zone].filter(Boolean).join(" \u00b7 "), targetLabel(cible, meId)));
  };
  hand("Main D", m.mainDroite, m.zoneMainDroite, m.cibleMainDroite);
  hand("Main G", m.mainGauche, m.zoneMainGauche, m.cibleMainGauche);
  if (m.deplacement) lines.push(h("li", {}, h("span", { class: "lab" }, "Déplacement"), m.deplacement));
  if (m.pouvoirForce) lines.push(h("li", {}, h("span", { class: "lab" }, "Force"), m.pouvoirForce));
  if (m.commentaire) lines.push(h("li", { class: "comment" }, m.commentaire));
  return h("ul", { class: "lines" }, lines);
}
const moveOf = (action, id) => action.mouvements.find(m => m.combattant === id);
const phraseTitle = (p, i) => `Phrase ${p.numero || i + 1}`;

// ------------------------------------------------------------------ écrans
async function viewHome() {
  setBar("Visionneuse Chorégraphie", state.projet ? "#projet" : null);
  const recents = await store.recents();
  render(
    h("div", { class: "hero" },
      h("img", { src: "icons/icon-192.png", alt: "" }),
      h("h2", {}, "Lire une chorégraphie"),
      h("p", {}, "Ouvrez un fichier .chore ou une archive .zip créés avec l'Éditeur Chorégraphique ASL-FFE. ",
        "Le fichier est lu sur votre appareil : rien n'est envoyé sur internet.")),
    h("div", { class: "stack" },
      h("button", { class: "btn primary", onclick: pickFile }, "Ouvrir un fichier (.chore ou .zip)"),
      state.projet ? h("button", { class: "btn", onclick: () => { location.hash = "#projet"; } },
        `Revenir à « ${state.projet.titre || state.name} »`) : null,
      h("button", { class: "btn", onclick: loadExample }, "Essayer avec un exemple")),
    recents.length ? h("h2", { class: "section-title" }, "Fichiers récents") : null,
    recents.length ? h("div", { class: "card" }, h("ul", { class: "list recents" }, recents.map(r =>
      h("li", {}, h("button", { class: "grow", onclick: () => reopen(r.key) },
        h("span", { class: "grow" }, h("span", { class: "title" }, r.titre || r.name),
          h("span", { class: "muted small" }, r.source + (r.pdf ? " \u00b7 avec PDF" : ""))),
        h("span", { class: "chev" }, "\u203a")),
        h("button", { class: "remove", "aria-label": `Retirer « ${r.titre || r.name} » de l'appareil`,
          onclick: () => removeRecent(r) }, "Retirer"))))) : null,
    recents.length ? h("button", { class: "btn danger", style: "margin-top:.6rem", onclick: clearRecents },
      "Tout effacer de cet appareil") : null,
    h("p", { class: "muted small pad" },
      "Astuce : ajoutez cette page à l'écran d'accueil (menu du navigateur, « Ajouter à l'écran d'accueil ») ",
      "pour l'utiliser comme une application, même sans connexion."),
  );
}
async function loadExample() {
  try {
    const r = await fetch("exemple/Demonstration.chore");
    if (!r.ok) throw new Error();
    await openFile("Demonstration.chore", await r.arrayBuffer());
  } catch { toast("Exemple indisponible hors connexion."); }
}
function forgetCurrent() {
  setProject(null, "", null, "");
  prefs.set("rolePos", null);
}
async function removeRecent(r) {
  if (!confirm(`Retirer « ${r.titre || r.name} » de cet appareil ?\n\nLe fichier d'origine (e-mail, dossier...) n'est pas touché.`)) return;
  const wasCurrent = store.currentKey() === r.key;
  await store.remove(r.key);
  if (wasCurrent) forgetCurrent();
  toast("Fichier retiré de l'appareil.");
  viewHome();
}
async function clearRecents() {
  if (!confirm("Effacer de cet appareil toutes les chorégraphies mémorisées (et leurs PDF) ?\n\nLes fichiers d'origine ne sont pas touchés.")) return;
  await store.clearAll();
  forgetCurrent();
  toast("Toutes les copies ont été effacées de l'appareil.");
  viewHome();
}
async function reopen(key) {
  const rec = await store.get(key);
  if (!rec) return toast("Fichier introuvable.");
  try {
    setProject(parseChore(rec.xml), rec.name, rec.pdf || null, rec.lexique || "");
    await store.saveCurrent(rec);
    location.hash = "#projet"; route();
  } catch (e) { toast(e.message); }
}

function viewProjet() {
  const p = state.projet;
  setBar(p.titre || state.name, "#accueil");
  const meta = [["Club", p.club], ["Catégorie", p.categorie], ["Durée", p.duree], ["Durée opposition", p.dureeOpposition],
                ["Phrases", String(p.phrases.length)],
                ["Actions", String(p.phrases.reduce((n, ph) => n + ph.actions.length, 0))]].filter(([, v]) => v);
  render(
    h("div", { class: "card" },
      h("h2", {}, p.titre || "(sans titre)"),
      h("dl", { class: "meta" }, meta.map(([k, v]) => h("div", {}, h("dt", {}, k), h("dd", {}, v)))),
      p.intrigue ? h("div", {}, h("h3", { style: "margin-top:.8rem" }, "Information"), renderMarkdown(p.intrigue)) : null,
      state.lexique ? h("p", { class: "muted small" }, `Lexique joint à l'archive : ${state.lexique}`) : null),
    h("div", { class: "stack", style: "margin-top:.75rem" },
      h("button", { class: "btn primary", onclick: () => { location.hash = "#role"; } }, "Mode « Mon rôle » (répétition)"),
      state.pdfUrl ? h("a", { class: "btn", href: state.pdfUrl, target: "_blank", rel: "noopener" },
        "Ouvrir le PDF de l'archive") : null),
    h("h2", { class: "section-title" }, "Phrases d'armes"),
    h("div", { class: "card" }, p.phrases.length ? h("ul", { class: "list" }, p.phrases.map((ph, i) =>
      h("li", {}, h("a", { href: `#phrase/${i}` },
        h("span", { class: "grow" }, h("span", { class: "title" }, phraseTitle(ph, i)),
          h("span", { class: "muted small" }, [ph.description, `${ph.actions.length} action${ph.actions.length > 1 ? "s" : ""}`].filter(Boolean).join(" \u00b7 "))),
        h("span", { class: "chev" }, "\u203a"))))) : h("p", { class: "muted" }, "Aucune phrase d'armes.")),
    h("h2", { class: "section-title" }, "Combattants"),
    h("div", { class: "card" }, h("ul", { class: "list" }, p.combattants.map(c =>
      h("li", { style: "padding:.55rem 0" }, who(c, c.capitaine ? h("span", { class: "muted small" }, "Capitaine") : null))))),
    p.assistants.length ? h("h2", { class: "section-title" }, "Assistants") : null,
    p.assistants.length ? h("div", { class: "card" }, h("ul", { class: "list" }, p.assistants.map(a =>
      h("li", { style: "padding:.55rem 0" }, h("span", { class: "name" }, [a.prenom, a.nom].filter(Boolean).join(" ")),
        a.role ? h("span", { class: "muted small" }, ` \u00b7 ${a.role}`) : null)))) : null,
    h("div", { style: "margin-top:1rem" }, h("button", { class: "btn", onclick: () => { location.hash = "#accueil"; } }, "Ouvrir un autre fichier")),
  );
}

function viewPhrase(i) {
  const p = state.projet, ph = p.phrases[i];
  if (!ph) { location.hash = "#projet"; return; }
  setBar(phraseTitle(ph, i), "#projet");
  // Filtre : ensemble des combattants affichés (vide = tous)
  const shown = new Set(prefs.get("filtre", []).filter(id => byId(id)));
  const isShown = c => !shown.size || shown.has(c.id);
  const chips = h("div", { class: "chips" }, p.combattants.map(c => h("button", {
    class: "chip " + (shown.size ? (shown.has(c.id) ? "on" : "off") : ""),
    style: `--chip:${c.color};--chip-text:${textOn(c.color)}`,
    "aria-pressed": String(shown.has(c.id)),
    onclick: () => {
      if (shown.has(c.id)) shown.delete(c.id); else shown.add(c.id);
      if (shown.size === p.combattants.length) shown.clear();
      prefs.set("filtre", [...shown]); viewPhrase(i);
    },
  }, c.prenom || fullName(c))));
  const cards = ph.actions.map((a, k) => h("div", { class: "card action" },
    h("div", { class: "action-num" }, `Action ${a.numero || k + 1}`),
    p.combattants.filter(isShown).map(c => {
      const m = moveOf(a, c.id);
      const empty = isEmptyMove(m);
      return h("div", { class: "move" + (empty ? " empty" : ""), style: `--c:${c.color}` },
        who(c), empty ? h("div", { class: "muted small" }, "\u2014") : moveLines(m, null));
    })));
  render(
    h("div", { class: "card phrase-head" }, h("h2", {}, phraseTitle(ph, i)), ph.description ? h("p", {}, ph.description) : null),
    h("h2", { class: "section-title" }, "Afficher"),
    chips,
    cards.length ? h("div", { class: "actions-grid" }, cards) : h("p", { class: "muted" }, "Aucune action dans cette phrase."),
    h("div", { class: "nav2" },
      i > 0 ? h("a", { class: "btn", href: `#phrase/${i - 1}` }, "\u2039 Phrase précédente") : h("span"),
      i < p.phrases.length - 1 ? h("a", { class: "btn", href: `#phrase/${i + 1}` }, "Phrase suivante \u203a") : h("span")),
  );
}

// ------------------------------------------------------------------ mode « mon rôle »
let wakeLock = null;
async function keepAwake(on) {
  try {
    if (on && !wakeLock && "wakeLock" in navigator) {
      wakeLock = await navigator.wakeLock.request("screen");
      wakeLock.addEventListener("release", () => { wakeLock = null; });
    } else if (!on && wakeLock) { await wakeLock.release(); wakeLock = null; }
  } catch { /* non disponible : l'écran peut se mettre en veille */ }
}
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "visible" && location.hash.startsWith("#role/")) keepAwake(true);
});

function viewRolePick() {
  const p = state.projet;
  setBar("Mon rôle", "#projet");
  render(
    h("p", { class: "muted" }, "Choisissez votre combattant : ses mouvements s'affichent action par action, ",
      "en grand, pour répéter. L'écran reste allumé pendant la répétition."),
    h("div", { class: "stack role-pick" }, p.combattants.map(c => h("button", {
      class: "btn", style: `--c:${c.color}`, onclick: () => { prefs.set("role", c.id); location.hash = `#role/${c.id}/0`; },
    }, badge(c), h("span", { class: "grow", style: "text-align:left" }, fullName(c))))),
  );
}

function roleSteps() {
  const steps = [];
  state.projet.phrases.forEach((ph, pi) => ph.actions.forEach((a, ai) => steps.push({ ph, pi, a, ai })));
  return steps;
}

function viewRole(id, n) {
  const p = state.projet, me = byId(id);
  if (!me) { location.hash = "#role"; return; }
  const steps = roleSteps();
  if (!steps.length) { setBar("Mon rôle", "#projet"); render(h("p", { class: "muted" }, "Aucune action dans ce projet.")); return; }
  n = Math.max(0, Math.min(steps.length - 1, n || 0));
  prefs.set("rolePos", { id, n });
  const { ph, pi, a, ai } = steps[n];
  setBar(fullName(me), "#role");
  keepAwake(true);

  const m = moveOf(a, id);
  const empty = isEmptyMove(m);
  const mine = h("div", { class: "card me" + (empty ? " empty" : ""), style: `--c:${me.color}` }, who(me),
    empty ? h("p", { class: "big" }, "Pas de mouvement pour vous sur cette action")
          : Object.assign(moveLines(m, id), { className: "lines big" }));
  // Les autres combattants sur la même action (repliable, mémorisé)
  const others = p.combattants.filter(c => c.id !== id);
  const othersOpen = prefs.get("othersOpen", true);
  const othersBox = others.length ? h("details", { class: "card others", open: othersOpen,
    ontoggle: e => prefs.set("othersOpen", e.target.open) },
    h("summary", {}, "Les autres sur cette action"),
    others.map(c => {
      const om = moveOf(a, c.id);
      const oe = isEmptyMove(om);
      const vise = !oe && (om.cibleMainDroite === id || om.cibleMainGauche === id);
      return h("div", { class: "move" + (oe ? " empty" : ""), style: `--c:${c.color}` },
        who(c, vise ? h("span", { class: "at-me" }, "vous vise") : null),
        oe ? h("div", { class: "muted small" }, "\u2014") : moveLines(om, id));
    })) : null;

  const go = k => { location.hash = `#role/${id}/${k}`; };
  render(h("div", { class: "role-wrap" },
    h("div", { class: "role-pos" }, h("span", {}, `${phraseTitle(ph, pi)} \u00b7 Action ${ai + 1} / ${ph.actions.length}`),
      h("span", {}, `${n + 1} / ${steps.length}`)),
    h("div", { class: "progress" }, h("div", { style: `width:${((n + 1) / steps.length) * 100}%` })),
    ai === 0 || n === 0 ? h("div", { class: "role-phrase" }, phraseTitle(ph, pi),
      ph.description ? h("span", { class: "desc" }, ph.description) : null) : null,
    mine,
    h("div", { style: "height:.75rem" }),
    othersBox,
    h("div", { class: "role-spacer" }),
    h("div", { class: "role-nav" },
      h("button", { class: "btn", disabled: n === 0, onclick: () => go(n - 1) }, "\u2039 Préc."),
      h("button", { class: "btn primary", disabled: n === steps.length - 1, onclick: () => go(n + 1) },
        n === steps.length - 1 ? "Fin" : "Suivant \u203a")),
  ));
  view.dataset.role = JSON.stringify({ id, n, max: steps.length - 1 });
}

// Glisser le doigt / flèches du clavier en mode « mon rôle »
let touch = null;
view.addEventListener("touchstart", e => { touch = e.touches.length === 1 ? { x: e.touches[0].clientX, y: e.touches[0].clientY } : null; }, { passive: true });
view.addEventListener("touchend", e => {
  if (!touch || !location.hash.startsWith("#role/")) return;
  const dx = e.changedTouches[0].clientX - touch.x, dy = e.changedTouches[0].clientY - touch.y;
  touch = null;
  if (Math.abs(dx) > 60 && Math.abs(dx) > 1.5 * Math.abs(dy)) stepRole(dx < 0 ? 1 : -1);
});
document.addEventListener("keydown", e => {
  if (!location.hash.startsWith("#role/") || e.target.closest("summary")) return;
  if (["ArrowRight", "PageDown", " "].includes(e.key)) { e.preventDefault(); stepRole(1); }
  if (["ArrowLeft", "PageUp"].includes(e.key)) { e.preventDefault(); stepRole(-1); }
});
function stepRole(d) {
  const r = JSON.parse(view.dataset.role || "null");
  if (!r) return;
  const k = r.n + d;
  if (k >= 0 && k <= r.max) location.hash = `#role/${r.id}/${k}`;
}

// ------------------------------------------------------------------ navigation
function route() {
  if (Date.now() - toastAt > 1000) $("#toast").classList.remove("show");   // message d'un écran précédent
  const hash = location.hash.replace(/^#/, "");
  const [page, a, b] = hash.split("/");
  delete view.dataset.role;
  if (!page.startsWith("role")) keepAwake(false);
  if (!state.projet || page === "accueil" || page === "") return viewHome();
  if (page === "projet") return viewProjet();
  if (page === "phrase") return viewPhrase(parseInt(a, 10) || 0);
  if (page === "role" && a) return viewRole(parseInt(a, 10), parseInt(b, 10) || 0);
  if (page === "role") return viewRolePick();
  return viewProjet();
}
window.addEventListener("hashchange", route);

// ------------------------------------------------------------------ démarrage
applyPrefs();
matchMedia("(prefers-color-scheme: dark)").addEventListener?.("change", applyPrefs);
(async () => {
  const rec = await store.current();
  if (rec) {
    try { setProject(parseChore(rec.xml), rec.name, rec.pdf || null, rec.lexique || ""); }
    catch { /* fichier mémorisé illisible : on repart de l'accueil */ }
  }
  route();
})();
if ("serviceWorker" in navigator && location.protocol !== "file:") {
  navigator.serviceWorker.register("sw.js").catch(() => {});
}
