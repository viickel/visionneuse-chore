// Rendu Markdown du champ « Information » (même syntaxe que l'éditeur), construit en éléments DOM :
// tout le texte passe par textContent, aucun HTML du fichier n'est interprété.
"use strict";

const INLINE = /(`[^`]+`)|(\*\*|__)(?=\S)(.+?)(?<=\S)\2|(?<![*\w])([*_])(?=\S)(.+?)(?<=\S)\4(?![*\w])|~~(?=\S)(.+?)(?<=\S)~~|\[([^\]]+)\]\(([^)\s]+)\)/;

function inline(text) {
  const frag = document.createDocumentFragment();
  while (text) {
    const m = INLINE.exec(text);
    if (!m) { frag.append(text); break; }
    if (m.index) frag.append(text.slice(0, m.index));
    let el;
    if (m[1]) { el = document.createElement("code"); el.textContent = m[1].slice(1, -1); }
    else if (m[2]) { el = document.createElement("strong"); el.append(inline(m[3])); }
    else if (m[4]) { el = document.createElement("em"); el.append(inline(m[5])); }
    else if (m[6]) { el = document.createElement("s"); el.append(inline(m[6])); }
    else {
      const url = m[8];
      if (/^(https?:|mailto:)/i.test(url)) {
        el = document.createElement("a"); el.href = url; el.target = "_blank"; el.rel = "noopener noreferrer";
      } else el = document.createElement("span");
      el.append(inline(m[7]));
    }
    frag.append(el);
    text = text.slice(m.index + m[0].length);
  }
  return frag;
}

const LIST = /^(\s*)([-*+]|\d+[.)])\s+(?:\[([ xX])\]\s+)?(.*)$/;
const TABLE_SEP = /^\s*\|?\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)*\|?\s*$/;

export function renderMarkdown(text) {
  const root = document.createElement("div");
  root.className = "md";
  const lines = text.replace(/\r\n?/g, "\n").split("\n");
  let para = [], list = null;
  const flush = () => {
    if (para.length) {
      const p = document.createElement("p");
      para.forEach((l, i) => { if (i) p.append(document.createElement("br")); p.append(inline(l.trim())); });
      root.append(p); para = [];
    }
  };
  const endList = () => { list = null; };
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i], s = line.trim();
    if (s.startsWith("```")) {
      flush(); endList();
      const pre = document.createElement("pre"), code = [];
      for (i++; i < lines.length && !lines[i].trim().startsWith("```"); i++) code.push(lines[i]);
      pre.textContent = code.join("\n"); root.append(pre); continue;
    }
    if (!s) { flush(); endList(); continue; }
    let m = /^(#{1,6})\s+(.*?)\s*#*$/.exec(s);
    if (m) { flush(); endList(); const h = document.createElement("h" + Math.min(6, m[1].length + 2)); h.append(inline(m[2])); root.append(h); continue; }
    if (/^(-{3,}|\*{3,}|_{3,})$/.test(s)) { flush(); endList(); root.append(document.createElement("hr")); continue; }
    if (s.startsWith("|") && i + 1 < lines.length && TABLE_SEP.test(lines[i + 1])) {
      flush(); endList();
      const wrap = document.createElement("div"); wrap.className = "md-table";
      const table = document.createElement("table"); let first = true;
      for (; i < lines.length && lines[i].trim().startsWith("|"); i++) {
        if (TABLE_SEP.test(lines[i])) continue;
        const tr = document.createElement("tr");
        lines[i].trim().replace(/^\||\|$/g, "").split("|").forEach(c => {
          const td = document.createElement(first ? "th" : "td"); td.append(inline(c.trim())); tr.append(td);
        });
        table.append(tr); first = false;
      }
      i--; wrap.append(table); root.append(wrap); continue;
    }
    m = LIST.exec(line);
    if (m) {
      flush();
      const ordered = /\d/.test(m[2][0]), level = Math.floor(m[1].replace(/\t/g, "    ").length / 2);
      if (!list || list.ordered !== ordered) {
        list = { ordered, el: document.createElement(ordered ? "ol" : "ul") }; root.append(list.el);
      }
      const li = document.createElement("li");
      if (level) li.style.marginLeft = `${level * 1.2}rem`;
      if (m[3] !== undefined) {
        li.className = "task";
        const box = document.createElement("span"); box.className = "box" + (m[3].toLowerCase() === "x" ? " done" : "");
        box.setAttribute("aria-label", m[3].toLowerCase() === "x" ? "fait" : "à faire");
        li.append(box);
      }
      li.append(inline(m[4])); list.el.append(li); continue;
    }
    if (s.startsWith(">")) {
      flush(); endList();
      const q = document.createElement("blockquote"), parts = [];
      for (; i < lines.length && lines[i].trim().startsWith(">"); i++) parts.push(lines[i].trim().slice(1).trim());
      i--; parts.forEach((l, k) => { if (k) q.append(document.createElement("br")); q.append(inline(l)); });
      root.append(q); continue;
    }
    endList(); para.push(line);
  }
  flush();
  return root;
}
