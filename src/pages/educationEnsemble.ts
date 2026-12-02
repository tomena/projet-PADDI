// src/pages/educationEnsemble.ts (ou components/) — niveau « Ensemble » : préscolaire + primaire + collège + lycée.
// Additionne les effectifs, le personnel, les salles, les places, etc. des quatre niveaux, par DREN.
// Une valeur est null si l'un des quatre niveaux ne la publie pas.
import { ANNUAIRE, type Ligne } from "./educationAnnuaireData";
import {
  NATIONAL, lire, type Indicateur, type Lecture, type Secteur, type Milieu, type Niv, type Position,
} from "./educationAnnuaire";

const NIVEAUX: Niv[] = ["pre", "pri", "col", "lyc"];
const CHAMPS = ["eff", "ens", "etab", "salles", "places", "red", "filles", "hand", "admis_bac", "inscrits_bac"] as const;
const TOUTES_DREN = Object.keys(ANNUAIRE.public_prive).filter((k) => k !== NATIONAL);

type Brut = Record<string, number | undefined>;

/** Somme des quatre niveaux pour une DREN, un secteur et un milieu. Null si un niveau manque. */
export function ligneEnsemble(s: Secteur, dren: string, m: Milieu): Brut | null {
  const ls = NIVEAUX.map((n) => lire(s, dren, m, n) as unknown as Brut | null);
  if (ls.some((l) => !l)) return null;
  const out: Brut = {};
  for (const c of CHAMPS) {
    const vals = ls.map((l) => l![c]);
    out[c] = vals.every((v) => typeof v === "number") ? vals.reduce<number>((a, b) => a + (b as number), 0) : undefined;
  }
  return out;
}

/** Valeur d'un indicateur sur la ligne « Ensemble ». */
function valeurEnsemble(ind: Indicateur, s: Secteur, dren: string, m: Milieu): number | null {
  const l = ligneEnsemble(s, dren, m);
  return l ? ind.calcul(l as unknown as Ligne) : null;
}

/** Même logique que lireIndicateur, pour la ligne « Ensemble ». */
export function lireEnsemble(ind: Indicateur, s: Secteur, dren: string, m: Milieu): Lecture {
  const toutes = TOUTES_DREN
    .map((d) => ({ d, v: valeurEnsemble(ind, s, d, m) }))
    .filter((x): x is { d: string; v: number } => x.v != null);
  const v = valeurEnsemble(ind, s, dren, m);
  const nat = valeurEnsemble(ind, s, NATIONAL, m);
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

/** Chiffres d'en-tête sur la ligne « Ensemble ». */
export function chiffresEnsemble(s: Secteur, dren: string, m: Milieu) {
  const l = ligneEnsemble(s, dren, m);
  if (!l || l.eff == null) return null;
  return {
    eff: l.eff,
    ens: l.ens ?? 0,
    etab: l.etab ?? 0,
    salles: l.salles ?? 0,
    filles: l.filles ?? null,
    hand: l.hand ?? null,
  };
}

/** Part du secteur privé dans les effectifs de l'ensemble des niveaux, en %. */
export function partPriveEnsemble(dren: string, m: Milieu): number | null {
  const tot = ligneEnsemble("public_prive", dren, m)?.eff;
  const priv = ligneEnsemble("prive", dren, m)?.eff;
  return tot && priv != null ? (priv / tot) * 100 : null;
}
