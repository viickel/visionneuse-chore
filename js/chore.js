// Lecture d'un fichier .chore (XML de l'Éditeur Chorégraphique ASL-FFE, V1 / V2 / V3).
"use strict";

const PALETTE = ["#1F4FA3", "#1E8449", "#CB4335", "#B7950B", "#7D3C98", "#CA6F1E", "#0095B8", "#616A6B"];
// Anciennes teintes prédéfinies de l'éditeur (projets enregistrés avant leur changement)
const LEGACY = { "#2E86C1": "#1F4FA3", "#117A65": "#0095B8" };

const child = (node, tag) => {
  if (!node) return null;
  for (const c of node.children) if (c.tagName === tag) return c;
  return null;
};
const children = (node, tag) => node ? [...node.children].filter(c => c.tagName === tag) : [];
const text = (node, tag, def = "") => {
  const c = child(node, tag);
  return c && c.textContent != null ? c.textContent.trim() : def;
};
const int = (node, tag) => { const v = parseInt(text(node, tag, "0"), 10); return isNaN(v) ? 0 : v; };
const bool = (node, tag) => ["true", "1", "yes", "oui"].includes(text(node, tag).toLowerCase());

export function parseChore(xmlText) {
  const doc = new DOMParser().parseFromString(xmlText.replace(/^\uFEFF/, ""), "application/xml");
  const root = doc.documentElement;
  if (doc.getElementsByTagName("parsererror").length || !root || root.tagName !== "ProjetChoregraphique") {
    throw new Error("Ce fichier n'est pas un projet de chorégraphie (.chore) lisible.");
  }
  const projet = {
    titre: text(root, "Titre"),
    intrigue: text(root, "Intrigue"),
    duree: text(root, "Duree"),
    dureeOpposition: text(root, "DureeOposition"),
    club: text(root, "NomDuClub"),
    categorie: text(root, "Categorie") === "Kata" ? "Solo" : text(root, "Categorie"),   // ancien nom
    mouvementEnsemble: bool(root, "IsMouvementEnsemble"),
    combattants: children(child(root, "ListeCombattants"), "Combattant").map(c => ({
      id: int(c, "ID"), nom: text(c, "Nom"), prenom: text(c, "Prenom"),
      licence: text(c, "NumeroLicence"), capitaine: bool(c, "Capitaine"), couleur: text(c, "Couleur"),
    })),
    assistants: children(child(root, "ListeAssistants"), "Assistant").map(a => ({
      nom: text(a, "Nom"), prenom: text(a, "Prenom"), licence: text(a, "NumeroLicence"), role: text(a, "Role"),
    })),
    phrases: children(child(root, "ChoregraphieSections"), "PhraseDArmes").map(p => ({
      numero: int(p, "Numero"),
      description: text(p, "DescriptionSection"),
      actions: children(child(p, "ListeActions"), "Action").map(a => ({
        numero: int(a, "NumeroAction"),
        mouvements: children(child(a, "Mouvements"), "Mouvement").map(m => ({
          combattant: int(m, "CombattantID"),
          mainDroite: text(m, "MainDroite"), zoneMainDroite: text(m, "ZoneMainDroite"), cibleMainDroite: int(m, "CibleMainDroiteID"),
          mainGauche: text(m, "MainGauche"), zoneMainGauche: text(m, "ZoneMainGauche"), cibleMainGauche: int(m, "CibleMainGaucheID"),
          deplacement: text(m, "Deplacement"), pouvoirForce: text(m, "PouvoirForce"), commentaire: text(m, "Commentaire"),
        })),
      })),
    })),
  };
  // Couleurs : comme l'éditeur (couleur choisie, sinon palette selon l'ordre des ID)
  const ids = projet.combattants.map(c => c.id).sort((a, b) => a - b);
  for (const c of projet.combattants) {
    const custom = /^#[0-9a-fA-F]{6}$/.test(c.couleur) ? c.couleur.toUpperCase() : null;
    c.color = custom ? (LEGACY[custom] || custom) : PALETTE[ids.indexOf(c.id) % PALETTE.length];
  }
  return projet;
}

/** Le mouvement est-il vide (combattant qui ne fait rien sur cette action) ? */
export function isEmptyMove(m) {
  return !m || !(m.mainDroite || m.zoneMainDroite || m.mainGauche || m.zoneMainGauche ||
                 m.deplacement || m.pouvoirForce || m.commentaire || m.cibleMainDroite || m.cibleMainGauche);
}

/** Texte sombre ou clair selon la luminosité du fond (même règle que l'éditeur). */
export function textOn(hex) {
  const [r, g, b] = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255);
  return 0.299 * r + 0.587 * g + 0.114 * b > 0.45 ? "#111" : "#fff";
}

export function fullName(c) { return [c.prenom, c.nom].filter(Boolean).join(" ") || `Combattant ${c.id}`; }
