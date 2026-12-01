#!/usr/bin/env node
/**
 * Génère Base_Budget_Programme.json (base propre à la page « Budget du programme »)
 * à partir du classeur Excel « Pour la visualisation Coûts ».
 *
 * AUCUNE dépendance, AUCUNE installation : uniquement Node.js (≥ 18), déjà présent avec votre projet React.
 *
 *   node scripts/generer-base-budget-programme.mjs "Pour_la_visualisation_Coûts.xlsx" public/data/Base_Budget_Programme.json
 *
 * Sources dans le classeur :
 *   - CL-Dépenses : colonnes vertes G, H, I, J, K, N, O, P = les 8 instruments (une ligne par Année / Mois)
 *                   ligne 5 = BUDGET du programme par instrument
 *   - Budgets     : budget annuel (BUDGET 2026, BUDGET 2027, …) pour les 8 instruments
 *   - CL-Outputs  : tableau « Output / Budget par Output / % sans FG / % avec FG » (à partir de la ligne 63)
 *
 * Important : le classeur doit avoir été enregistré par Excel (les formules ont alors leur valeur en cache).
 */
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { dirname } from "node:path";
import { inflateRawSync } from "node:zlib";

const SRC = process.argv[2] ?? "Pour_la_visualisation_Coûts.xlsx";
const DST = process.argv[3] ?? "Base_Budget_Programme.json";

// [clé, libellé, colonne verte dans CL-Dépenses, ligne dans l'onglet Budgets]
const INSTRUMENTS = [
  ["experts", "EXPERTS", "G", 5],
  ["mission", "FRAIS DE MISSION", "H", 6],
  ["contrats", "CONTRATS", "I", 7],
  ["achats", "ACHATS PAR LE PROJET", "J", 8],
  ["construction", "CONSTRUCTIONS (LP 005)", "K", 9],
  ["financements", "FINANCEMENTS", "N", 10],
  ["charges", "CHARGES DE FONCTIONNEMENT", "O", 11],
  ["fraisgeneraux", "FRAIS GENERAUX + TVA GER", "P", 12],
];
const MOIS = ["Janvier", "Février", "Mars", "Avril", "Mai", "Juin", "Juillet",
  "Août", "Septembre", "Octobre", "Novembre", "Décembre"];

/* ---------- Lecture d'un .xlsx (zip + XML) sans bibliothèque ---------- */

function lireZip(buf) {
  let eocd = -1;
  for (let i = buf.length - 22; i >= 0; i--) {
    if (buf.readUInt32LE(i) === 0x06054b50) { eocd = i; break; }
  }
  if (eocd < 0) throw new Error("Fichier .xlsx invalide (zip introuvable)");
  const total = buf.readUInt16LE(eocd + 10);
  let p = buf.readUInt32LE(eocd + 16);
  const fichiers = new Map();
  for (let k = 0; k < total; k++) {
    const methode = buf.readUInt16LE(p + 10);
    const tailleComp = buf.readUInt32LE(p + 20);
    const nomLen = buf.readUInt16LE(p + 28);
    const extraLen = buf.readUInt16LE(p + 30);
    const comLen = buf.readUInt16LE(p + 32);
    const offset = buf.readUInt32LE(p + 42);
    const nom = buf.toString("utf8", p + 46, p + 46 + nomLen);
    const debut = offset + 30 + buf.readUInt16LE(offset + 26) + buf.readUInt16LE(offset + 28);
    const brut = buf.subarray(debut, debut + tailleComp);
    fichiers.set(nom, () => (methode === 0 ? brut : inflateRawSync(brut)).toString("utf8"));
    p += 46 + nomLen + extraLen + comLen;
  }
  return fichiers;
}

const decoder = (s) =>
  s.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(+d))
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&amp;/g, "&");

function lireClasseur(chemin) {
  const zip = lireZip(readFileSync(chemin));
  const lire = (nom) => { const f = zip.get(nom); if (!f) throw new Error(`Entrée absente : ${nom}`); return f(); };

  // chaînes partagées
  const chaines = [];
  if (zip.has("xl/sharedStrings.xml")) {
    for (const si of lire("xl/sharedStrings.xml").matchAll(/<si\b[^>]*>([\s\S]*?)<\/si>/g)) {
      const morceaux = [...si[1].matchAll(/<t\b[^>]*>([\s\S]*?)<\/t>/g)].map((m) => m[1]);
      chaines.push(decoder(morceaux.join("")));
    }
  }

  // onglets : nom -> fichier xml
  const rels = {};
  for (const m of lire("xl/_rels/workbook.xml.rels").matchAll(/<Relationship\b([^>]*)\/?>/g)) {
    const id = /Id="([^"]*)"/.exec(m[1])?.[1];
    const cible = /Target="([^"]*)"/.exec(m[1])?.[1];
    if (id && cible) rels[id] = cible.startsWith("/") ? cible.slice(1) : `xl/${cible}`;
  }
  const onglets = {};
  for (const m of lire("xl/workbook.xml").matchAll(/<sheet\b([^>]*)\/?>/g)) {
    const nom = /name="([^"]*)"/.exec(m[1])?.[1];
    const rid = /r:id="([^"]*)"/.exec(m[1])?.[1];
    if (nom && rid && rels[rid]) onglets[decoder(nom)] = rels[rid];
  }

  const cache = {};
  return (nomOnglet) => {
    if (cache[nomOnglet]) return cache[nomOnglet];
    const fichier = onglets[nomOnglet];
    if (!fichier) throw new Error(`Onglet introuvable : « ${nomOnglet} »`);
    const cellules = new Map();
    for (const c of lire(fichier).matchAll(/<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
      const ref = /\br="([A-Z]+\d+)"/.exec(c[1])?.[1];
      const type = /\bt="([^"]*)"/.exec(c[1])?.[1];
      const corps = c[2] ?? "";
      if (!ref) continue;
      let valeur = null;
      if (type === "inlineStr") {
        valeur = decoder([...corps.matchAll(/<t\b[^>]*>([\s\S]*?)<\/t>/g)].map((m) => m[1]).join(""));
      } else {
        const v = /<v>([\s\S]*?)<\/v>/.exec(corps)?.[1];
        if (v !== undefined) {
          if (type === "s") valeur = chaines[Number(v)] ?? null;
          else if (type === "str") valeur = decoder(v);
          else if (type === "b") valeur = v === "1";
          else if (type === "e") valeur = null;
          else valeur = Number(v);
        }
      }
      if (valeur !== null && valeur !== "") cellules.set(ref, valeur);
    }
    const onglet = {
      get: (ref) => cellules.get(ref) ?? null,
      lignes: () => Math.max(0, ...[...cellules.keys()].map((r) => Number(r.replace(/\D/g, "")))),
      colonnes: () => Math.max(0, ...[...cellules.keys()].map((r) => colNum(r.replace(/\d/g, "")))),
    };
    return (cache[nomOnglet] = onglet);
  };
}

const colNum = (l) => [...l].reduce((n, ch) => n * 26 + ch.charCodeAt(0) - 64, 0);
const colLettre = (n) => { let s = ""; for (; n > 0; n = Math.floor((n - 1) / 26)) s = String.fromCharCode(65 + ((n - 1) % 26)) + s; return s; };
const num = (v) => (typeof v === "number" ? Math.round(v * 100) / 100 : 0);
const dateMaj = (ws) => /(\d{2}\/\d{2}\/\d{4})/.exec(String(ws.get("A2") ?? ""))?.[1] ?? null;

/* ---------- Construction de la base ---------- */

const onglet = lireClasseur(SRC);
const dep = onglet("CL-Dépenses");
const bud = onglet("Budgets");
const out = onglet("CL-Outputs");

// Dépenses mensuelles (ligne 8 et suivantes)
const depenses = [];
for (let r = 8; r <= dep.lignes(); r++) {
  const annee = dep.get(`B${r}`);
  const mois = dep.get(`C${r}`);
  if (typeof annee !== "number" || !MOIS.includes(mois)) continue;
  const ligne = { annee, mois };
  for (const [cle, , col] of INSTRUMENTS) ligne[cle] = num(dep.get(`${col}${r}`));
  ligne.total = Math.round(INSTRUMENTS.reduce((s, [c]) => s + ligne[c], 0) * 100) / 100;
  depenses.push(ligne);
}

// Budget du programme par instrument (ligne 5)
const instruments = INSTRUMENTS.map(([cle, nom, col]) => ({ cle, nom, budget: num(dep.get(`${col}5`)) }));

// Budgets annuels (onglet Budgets : B4 = « BUDGET 2026 », C4 = « BUDGET 2027 », …)
const budgets_annuels = {};
for (let c = 2; c <= bud.colonnes(); c++) {
  const annee = /(\d{4})/.exec(String(bud.get(`${colLettre(c)}4`) ?? ""))?.[1];
  if (!annee) continue;
  budgets_annuels[annee] = Object.fromEntries(
    INSTRUMENTS.map(([cle, , , ligne]) => [cle, num(bud.get(`${colLettre(c)}${ligne}`))])
  );
}

// Outputs : tableau qui commence à la ligne « Output » (colonne A, ligne 63)
let debut = 1;
while (debut <= out.lignes() && String(out.get(`A${debut}`) ?? "").trim() !== "Output") debut++;
if (debut > out.lignes()) throw new Error("Tableau « Output » introuvable dans CL-Outputs");
const outputs = [];
for (let r = debut + 1; r <= out.lignes(); r++) {
  const m = /^OUTPUT (\d)$/.exec(String(out.get(`A${r}`) ?? "").trim().toUpperCase());
  if (!m) break;
  outputs.push({
    numero: Number(m[1]),
    nom: `Output ${m[1]}`,
    budget: num(out.get(`B${r}`)),
    pct_sans_fg: out.get(`C${r}`) ?? 0, // colonne C : « % sans FG »
    pct_avec_fg: out.get(`D${r}`) ?? 0,
  });
}

const base = {
  meta: {
    source: "Pour la visualisation Coûts.xlsx",
    budget_total: 34_500_000,
    dates_source: { instrument: dateMaj(dep), output: dateMaj(out) },
  },
  instruments,
  depenses,
  budgets_annuels,
  outputs,
};

mkdirSync(dirname(DST), { recursive: true });
writeFileSync(DST, JSON.stringify(base, null, 1), "utf8");
console.log(`OK → ${DST} : ${depenses.length} mois, ${instruments.length} instruments, ` +
  `${outputs.length} outputs, budgets annuels ${Object.keys(budgets_annuels).join(", ")}`);
