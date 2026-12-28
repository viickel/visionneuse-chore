// Lecture d'une archive .zip (projet + lexique + PDF), sans bibliothèque externe.
// Méthodes gérées : stockée (0) et deflate (8, via DecompressionStream).
"use strict";

async function inflateRaw(bytes) {
  const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream("deflate-raw"));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

/** Retourne [{name, bytes}] pour chaque fichier de l'archive. */
export async function readZip(buffer) {
  const data = new Uint8Array(buffer);
  const view = new DataView(buffer);
  // Fin du répertoire central (signature 0x06054b50), cherchée depuis la fin
  let eocd = -1;
  for (let i = data.length - 22; i >= Math.max(0, data.length - 65557); i--) {
    if (view.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
  }
  if (eocd < 0) throw new Error("Ce fichier n'est pas une archive zip valide.");
  const count = view.getUint16(eocd + 10, true);
  let p = view.getUint32(eocd + 16, true);
  const files = [];
  for (let n = 0; n < count; n++) {
    if (view.getUint32(p, true) !== 0x02014b50) throw new Error("Archive zip endommagée.");
    const flags = view.getUint16(p + 8, true);
    const method = view.getUint16(p + 10, true);
    const compSize = view.getUint32(p + 20, true);
    const nameLen = view.getUint16(p + 28, true);
    const extraLen = view.getUint16(p + 30, true);
    const commentLen = view.getUint16(p + 32, true);
    const local = view.getUint32(p + 42, true);
    const rawName = data.subarray(p + 46, p + 46 + nameLen);
    const name = new TextDecoder((flags & 0x800) ? "utf-8" : "utf-8").decode(rawName);
    p += 46 + nameLen + extraLen + commentLen;
    if (name.endsWith("/")) continue;
    const lNameLen = view.getUint16(local + 26, true);
    const lExtraLen = view.getUint16(local + 28, true);
    const start = local + 30 + lNameLen + lExtraLen;
    const raw = data.subarray(start, start + compSize);
    let bytes;
    if (method === 0) bytes = raw.slice();
    else if (method === 8) bytes = await inflateRaw(raw);
    else continue;                                    // méthode non gérée : fichier ignoré
    files.push({ name, bytes });
  }
  return files;
}

/** Sépare le contenu d'une archive : projet (.chore), lexique (.csv), PDF. */
export function sortArchive(files) {
  const useful = files.filter(f => {
    const base = f.name.split("/").pop();
    return !f.name.startsWith("__MACOSX/") && !base.startsWith(".");
  });
  const pick = ext => useful.filter(f => f.name.toLowerCase().endsWith(ext));
  return { chore: pick(".chore")[0] || null, csv: pick(".csv")[0] || null, pdf: pick(".pdf")[0] || null };
}

export const baseName = path => path.split("/").pop();
