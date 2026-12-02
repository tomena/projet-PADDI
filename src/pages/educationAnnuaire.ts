/**
 * educationAnnuaire.ts — indicateurs d'éducation calculés à partir de l'Annuaire statistique 2025-2026.
 *
 * Principes :
 *  - Les données sont publiées par DREN (région scolaire). Aucune donnée communale n'existe.
 *  - Chaque indicateur est un ratio simple, défini noir sur blanc (voir INDICATEURS).
 *  - Aucune norme n'est inventée : la position d'une DREN est donnée par son rang parmi les autres
 *    DREN (même secteur, même milieu), et par sa comparaison à la valeur nationale.
 */
import { ANNUAIRE, ANNUAIRE_META, type Niv, type Secteur, type Milieu, type Ligne } from "./educationAnnuaireData";

export type { Niv, Secteur, Milieu };
export { ANNUAIRE_META };

export type IndId = "ptr" | "classe" | "places" | "redoublement" | "bac" | "parite" | "handicap" | "taille";
export type Position = "favorable" | "intermediaire" | "defavorable" | "neutre";

export type Indicateur = {
  id: IndId;
  niveaux: Niv[];
  /** Calcul à partir d'une ligne du tableau. Retourne null si le dénominateur est nul. */
  calcul: (l: Ligne) => number | null;
  decimales: number;
  /** true : plus la valeur est haute, mieux c'est ; false : l'inverse ; null : pas de sens favorable (contexte). */
  plusHautMieux: boolean | null;
  pourcent: boolean;
  /** « parite » : l'étiquette suit la convention UNESCO (0,97 à 1,03) au lieu d'un rang. */
  special?: "parite";
  /** Donnée publiée seulement pour le milieu « Ensemble » (rural + urbain). */
  totalSeulement?: boolean;
};

const div = (a: number | undefined, b: number | undefined, k = 1): number | null =>
  a == null || !b ? null : (a / b) * k;

export const INDICATEURS: Indicateur[] = [
  { id: "ptr", niveaux: ["pre", "pri", "col", "lyc"], calcul: (l) => div(l.eff, l.ens), decimales: 1, plusHautMieux: false, pourcent: false },
  { id: "classe", niveaux: ["pre", "pri", "col", "lyc"], calcul: (l) => div(l.eff, l.salles), decimales: 1, plusHautMieux: false, pourcent: false },
  { id: "places", niveaux: ["pre", "pri", "col", "lyc"], calcul: (l) => div(l.places, l.eff, 100), decimales: 0, plusHautMieux: true, pourcent: false },
  { id: "redoublement", niveaux: ["pri", "col", "lyc"], calcul: (l) => div(l.red, l.eff, 100), decimales: 1, plusHautMieux: false, pourcent: true },
  { id: "bac", niveaux: ["lyc"], calcul: (l) => div(l.admis_bac, l.inscrits_bac, 100), decimales: 1, plusHautMieux: true, pourcent: true },
  {
    id: "parite", niveaux: ["pre", "pri", "col", "lyc"], decimales: 2, plusHautMieux: null, pourcent: false, special: "parite",
    calcul: (l) => (l.filles == null || l.eff - l.filles <= 0 ? null : l.filles / (l.eff - l.filles)),
  },
  {
    id: "handicap", niveaux: ["pre", "pri", "col", "lyc"], decimales: 2, plusHautMieux: null, pourcent: true, totalSeulement: true,
    calcul: (l) => div(l.hand, l.eff, 100),
  },
  { id: "taille", niveaux: ["pre", "pri", "col", "lyc"], calcul: (l) => div(l.eff, l.etab), decimales: 0, plusHautMieux: null, pourcent: false },
];

/* ---------- Appariement des noms (régions du fichier géographique ↔ DREN) ---------- */

export const normaliser = (s: string) =>
  s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "");

/** Variantes connues de noms de région. Complétez si le fichier géographique en contient d'autres. */
const ALIAS: Record<string, string> = {
  amoronimania: "AMORON'I MANIA",
  atsimoandrefana: "ATSIMO-ANDREFANA",
  atsimoatsinanana: "ATSIMO-ATSINANANA",
  alaotramangoro: "ALAOTRA-MANGORO",
};

const INDEX_DREN: Record<string, string> = (() => {
  const idx: Record<string, string> = {};
  Object.keys(ANNUAIRE.public_prive).forEach((k) => { idx[normaliser(k)] = k; });
  Object.entries(ALIAS).forEach(([a, k]) => { idx[a] = k; });
  return idx;
})();

/** Retourne la clé de la DREN correspondant au nom d'une région, ou null si aucune ne correspond. */
export function trouverDren(region: string | null | undefined): string | null {
  if (!region) return null;
  const k = INDEX_DREN[normaliser(region)] ?? null;
  if (!k && typeof console !== "undefined") console.warn(`[annuaire] aucune DREN pour la région « ${region} »`);
  return k && k !== ANNUAIRE_META.national ? k : null;
}

/* ---------- Lecture ---------- */

export const lire = (s: Secteur, dren: string, m: Milieu, n: Niv): Ligne | null =>
  ANNUAIRE[s]?.[dren]?.[m]?.[n] ?? null;

export const NATIONAL = ANNUAIRE_META.national;
const TOUTES_DREN = Object.keys(ANNUAIRE.public_prive).filter((k) => k !== NATIONAL);

export type Lecture = {
  valeur: number | null;
  national: number | null;
  min: number | null;
  max: number | null;
  rang: number | null;
  sur: number;
  position: Position;
  /** Écart relatif à la valeur nationale, en % (positif = au-dessus). */
  ecartPct: number | null;
};

/**
 * Valeur d'un indicateur pour une DREN, avec sa position parmi les DREN.
 * Rang 1 = situation la plus favorable (selon le sens de l'indicateur). Terciles : 1er tiers favorable,
 * dernier tiers défavorable.
 */
export function lireIndicateur(ind: Indicateur, s: Secteur, dren: string, m: Milieu, n: Niv): Lecture {
  const val = (d: string) => { const l = lire(s, d, m, n); return l ? ind.calcul(l) : null; };
  const toutes = TOUTES_DREN.map((d) => ({ d, v: val(d) })).filter((x): x is { d: string; v: number } => x.v != null);
  const v = val(dren);
  const nat = val(NATIONAL);
  const vals = toutes.map((x) => x.v);
  let rang: number | null = null;
  let position: Position = "neutre";
  if (v != null && ind.plusHautMieux != null && toutes.length >= 3) {
    const meilleurs = toutes.filter((x) => (ind.plusHautMieux ? x.v > v : x.v < v)).length;
    rang = meilleurs + 1;
    const p = (rang - 1) / (toutes.length - 1);
    position = p <= 1 / 3 ? "favorable" : p >= 2 / 3 ? "defavorable" : "intermediaire";
  }
  return {
    valeur: v,
    national: nat,
    min: vals.length ? Math.min(...vals) : null,
    max: vals.length ? Math.max(...vals) : null,
    rang,
    sur: toutes.length,
    position,
    ecartPct: v != null && nat ? ((v - nat) / nat) * 100 : null,
  };
}

/** Chiffres bruts d'en-tête pour une DREN. `hand` n'existe que pour le milieu « total ». */
export function chiffresCles(s: Secteur, dren: string, m: Milieu, n: Niv) {
  const l = lire(s, dren, m, n);
  return l ? { eff: l.eff, ens: l.ens, etab: l.etab, salles: l.salles, filles: l.filles ?? null, hand: l.hand ?? null } : null;
}

/** Part des filles dans les effectifs, en %. */
export const partFilles = (eff: number, filles: number | null) => (filles == null || !eff ? null : (filles / eff) * 100);

/**
 * Lecture de l'indice de parité entre les sexes (filles ÷ garçons), convention UNESCO :
 * entre 0,97 et 1,03 = parité ; au-dessous = disparité au détriment des filles ; au-dessus, des garçons.
 */
export type LectureParite = "parite" | "filles" | "garcons";
export const lectureParite = (ips: number): LectureParite => (ips < 0.97 ? "filles" : ips > 1.03 ? "garcons" : "parite");

/** Part du secteur privé dans les effectifs (milieu et niveau donnés). */
export function partPrive(dren: string, m: Milieu, n: Niv): number | null {
  const t = lire("public_prive", dren, m, n)?.eff;
  const p = lire("prive", dren, m, n)?.eff;
  return t && p != null ? (p / t) * 100 : null;
}

/** Résultats trop petits pour être interprétés sans précaution. */
export function effectifFaible(s: Secteur, dren: string, m: Milieu, n: Niv): boolean {
  const l = lire(s, dren, m, n);
  return !l || l.eff < 300 || (l.ens ?? 0) < 10;
}
