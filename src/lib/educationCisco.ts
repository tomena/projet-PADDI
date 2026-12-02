// src/lib/educationCisco.ts — version 2
// Indicateurs d'éducation au niveau du CISCO (district), extraits de l'Annuaire statistique MEN 2025-2026.
// Données : public/data/annuaire_cisco.json.
// Version 2 : position de chaque CISCO parmi les 115 (min, max, national, rang), pour afficher la barre.
//
// Champs disponibles par niveau (pre, pri, col, lyc) et secteur (pub, priv) :
//   eff, filles : effectifs (pre, pri, col)
//   ens         : personnel enseignant (pre, pri, col, lyc)
//   salles      : salles de classe (pre seulement)
//   places      : places assises (pre, pri, col)
// Le niveau « ensemble » n'est pas calculé au niveau du CISCO : les effectifs du lycée ne sont pas extraits.
import { useEffect, useState } from "react";
import { norm } from "./alias";

export type NiveauCisco = "pre" | "pri" | "col" | "lyc";
export type SecteurCisco = "pub" | "priv" | "public_prive";
export type Position = "favorable" | "intermediaire" | "defavorable" | "neutre";

type Champs = { eff?: number; filles?: number; ens?: number; salles?: number; places?: number; etab?: number };
type Entree = { nom: string; dren_pdf: string | null; indicateurs: Record<string, Champs> };
type Donnees = { source: string; par_cisco: Record<string, Entree> };

export type IndicateursCisco = {
  nom: string;
  dren: string | null;
  eff: number | null;
  ens: number | null;
  salles: number | null;
  places: number | null;
  ptr: number | null;        // élèves par enseignant
  classe: number | null;     // élèves par salle de classe (non publié au niveau du CISCO pour l'instant)
  places100: number | null;  // places assises pour 100 élèves
};

/** Position d'un CISCO parmi tous les CISCO, pour un indicateur donné. */
export type StatCisco = {
  valeur: number | null;
  national: number | null;
  min: number | null;
  max: number | null;
  rang: number | null;
  sur: number;
  position: Position;
};

export type StatsCisco = { ptr: StatCisco; places: StatCisco };

/** Clé de comparaison : même normalisation que les filtres (alias compris), lettres seulement. */
export const cleCisco = (s: string) => norm(s).replace(/[^a-z]/g, "");

let cache: Promise<Map<string, Entree>> | null = null;

/** Charge le fichier une seule fois et l'indexe par nom normalisé. */
export function chargerCisco(): Promise<Map<string, Entree>> {
  if (!cache) {
    cache = fetch("/data/annuaire_cisco.json")
      .then((r) => {
        if (!r.ok) throw new Error(`HTTP ${r.status} sur annuaire_cisco.json`);
        return r.json() as Promise<Donnees>;
      })
      .then((j) => {
        const idx = new Map<string, Entree>();
        Object.values(j.par_cisco).forEach((e) => idx.set(cleCisco(e.nom), e));
        return idx;
      })
      .catch((e) => {
        cache = null;
        throw e;
      });
  }
  return cache;
}

const somme = (a?: number, b?: number): number | null =>
  a == null && b == null ? null : (a ?? 0) + (b ?? 0);

/**
 * Indicateurs d'un CISCO pour un niveau. Le secteur « public + privé » additionne les deux secteurs.
 * Un ratio est null si l'une de ses composantes manque.
 */
export function indicateursCisco(e: Entree, niveau: NiveauCisco, secteur: SecteurCisco = "public_prive"): IndicateursCisco {
  const sec: Exclude<SecteurCisco, "public_prive">[] = secteur === "public_prive" ? ["pub", "priv"] : [secteur];
  const pick = (c: keyof Champs) =>
    sec.reduce<number | null>((acc, s) => somme(acc ?? undefined, e.indicateurs[`${niveau}_${s}`]?.[c]), null);

  const eff = pick("eff");
  const ens = pick("ens");
  const salles = pick("salles");
  const places = pick("places");
  const ratio = (a: number | null, b: number | null, k = 1) => (a == null || !b ? null : (a / b) * k);

  return {
    nom: e.nom,
    dren: e.dren_pdf,
    eff,
    ens,
    salles,
    places,
    ptr: ratio(eff, ens),
    classe: ratio(eff, salles),
    places100: ratio(places, eff, 100),
  };
}

/** Position d'une valeur parmi toutes les valeurs connues. Terciles : 1er tiers favorable, dernier défavorable. */
function positionDe(
  toutes: (number | null)[],
  moi: number | null,
  nat: number | null,
  plusHautMieux: boolean,
): StatCisco {
  const vals = toutes.filter((v): v is number => v != null);
  const base = {
    valeur: moi,
    national: nat,
    min: vals.length ? Math.min(...vals) : null,
    max: vals.length ? Math.max(...vals) : null,
    sur: vals.length,
  };
  if (moi == null || vals.length < 3) return { ...base, rang: null, position: "neutre" };
  const meilleurs = vals.filter((v) => (plusHautMieux ? v > moi : v < moi)).length;
  const rang = meilleurs + 1;
  const p = (rang - 1) / (vals.length - 1);
  const position: Position = p <= 1 / 3 ? "favorable" : p >= 2 / 3 ? "defavorable" : "intermediaire";
  return { ...base, rang, position };
}

/** Statistiques de position d'un CISCO parmi tous les CISCO, pour un niveau et un secteur. */
export function statsCisco(idx: Map<string, Entree>, e: Entree, niveau: NiveauCisco, secteur: SecteurCisco): StatsCisco {
  const toutes = [...idx.values()].map((x) => indicateursCisco(x, niveau, secteur));
  const moi = indicateursCisco(e, niveau, secteur);

  // Valeurs nationales : somme des CISCO, comme dans l'annuaire.
  const pt = toutes.filter((i) => i.eff != null && i.ens != null);
  const natPtr = pt.length ? pt.reduce((s, i) => s + (i.eff ?? 0), 0) / pt.reduce((s, i) => s + (i.ens ?? 0), 0) : null;
  const pl = toutes.filter((i) => i.places != null && i.eff != null);
  const natPl = pl.length ? (pl.reduce((s, i) => s + (i.places ?? 0), 0) / pl.reduce((s, i) => s + (i.eff ?? 0), 0)) * 100 : null;

  return {
    ptr: positionDe(toutes.map((i) => i.ptr), moi.ptr, natPtr, false),
    places: positionDe(toutes.map((i) => i.places100), moi.places100, natPl, true),
  };
}

/** Retrouve le CISCO correspondant à un district choisi dans le filtre. */
export async function ciscoPourDistrict(district: string | null | undefined): Promise<Entree | null> {
  if (!district) return null;
  const idx = await chargerCisco();
  return idx.get(cleCisco(district)) ?? null;
}

/**
 * Hook : indicateurs et positions du CISCO choisi.
 * Passer niveau = null pour l'ensemble des niveaux : rien n'est calculé (lycée non extrait).
 */
export function useCisco(
  district: string | null | undefined,
  niveau: NiveauCisco | null,
  secteur: SecteurCisco = "public_prive",
) {
  const [res, setRes] = useState<{
    ind: IndicateursCisco | null;
    stats: StatsCisco | null;
    busy: boolean;
    err: string | null;
  }>({ ind: null, stats: null, busy: false, err: null });

  useEffect(() => {
    if (!district || !niveau) { setRes({ ind: null, stats: null, busy: false, err: null }); return; }
    let actif = true;
    setRes((r) => ({ ...r, busy: true, err: null }));
    chargerCisco()
      .then((idx) => {
        if (!actif) return;
        const e = idx.get(cleCisco(district)) ?? null;
        if (!e) { setRes({ ind: null, stats: null, busy: false, err: "introuvable" }); return; }
        setRes({
          ind: indicateursCisco(e, niveau, secteur),
          stats: statsCisco(idx, e, niveau, secteur),
          busy: false,
          err: null,
        });
      })
      .catch((err) => { if (actif) setRes({ ind: null, stats: null, busy: false, err: String(err?.message ?? err) }); });
    return () => { actif = false; };
  }, [district, niveau, secteur]);

  return res;
}
