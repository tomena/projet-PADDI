// src/lib/educationCisco.ts
// Indicateurs d'éducation au niveau du CISCO (district), extraits de l'Annuaire statistique MEN 2025-2026.
// Données : public/data/annuaire_cisco.json (généré depuis le PDF, totaux nationaux vérifiés).
//
// Champs disponibles par CISCO, niveau (pre, pri, col, lyc) et secteur (pub, priv) :
//   eff, filles       : effectifs (pre, pri, col)
//   ens               : personnel enseignant (pre, pri, col, lyc)
//   salles            : salles de classe (pre seulement pour l'instant)
//   places            : places assises (pre, pri, col)
//   etab              : établissements fonctionnels (pre seulement)
// Non extraits pour l'instant : effectifs du lycée, salles de classe du primaire et du collège.
import { useEffect, useState } from "react";
import { norm } from "./alias";

type Niveau = "pre" | "pri" | "col" | "lyc";
type Secteur = "pub" | "priv";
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
  ptr: number | null;      // élèves par enseignant
  classe: number | null;   // élèves par salle de classe
  places100: number | null; // places assises pour 100 élèves
};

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

/** Somme deux valeurs ; null si aucune des deux n'est connue. */
const somme = (a?: number, b?: number): number | null =>
  a == null && b == null ? null : (a ?? 0) + (b ?? 0);

/**
 * Indicateurs d'un CISCO pour un niveau, secteur « public + privé » par défaut.
 * Un ratio est null si l'une de ses composantes manque (ex. lycée : pas d'effectifs extraits).
 */
export function indicateursCisco(
  e: Entree,
  niveau: Niveau,
  secteur: Secteur | "public_prive" = "public_prive",
): IndicateursCisco {
  const sec: Secteur[] = secteur === "public_prive" ? ["pub", "priv"] : [secteur];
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

/** Retrouve le CISCO correspondant à un district choisi dans le filtre. */
export async function ciscoPourDistrict(district: string | null | undefined): Promise<Entree | null> {
  if (!district) return null;
  const idx = await chargerCisco();
  return idx.get(cleCisco(district)) ?? null;
}

/** Hook : indicateurs du CISCO choisi pour un niveau donné. */
export function useCisco(district: string | null | undefined, niveau: Niveau, secteur: Secteur | "public_prive" = "public_prive") {
  const [res, setRes] = useState<{ ind: IndicateursCisco | null; busy: boolean; err: string | null }>({ ind: null, busy: false, err: null });
  useEffect(() => {
    if (!district) { setRes({ ind: null, busy: false, err: null }); return; }
    let actif = true;
    setRes((r) => ({ ...r, busy: true, err: null }));
    ciscoPourDistrict(district)
      .then((e) => { if (actif) setRes({ ind: e ? indicateursCisco(e, niveau, secteur) : null, busy: false, err: e ? null : "introuvable" }); })
      .catch((err) => { if (actif) setRes({ ind: null, busy: false, err: String(err?.message ?? err) }); });
    return () => { actif = false; };
  }, [district, niveau, secteur]);
  return res;
}
