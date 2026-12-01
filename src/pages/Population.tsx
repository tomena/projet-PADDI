// Population.tsx : population RGPH3 (T_TL, 2018) par région, district et commune
// + nombre de sous-divisions (région → districts, district → communes, commune → Fokontany)
// + moyenne d'habitants par sous-division
import { useEffect, useMemo, useState } from "react";
import { norm } from "../lib/alias";

export const POP_URL = "/data/nombre_population_mada_rgph3.geojson";
const ANNEE_REF = 2018;   // T_TL = recensement RGPH3
const ANNEE_DEBUT = 2009; // T_TL_2009
const ANNEES = ANNEE_REF - ANNEE_DEBUT;

type Ligne = { r: string; d: string; c: string; f: string; pop: number; pop09: number | null };
export type Zone = { region: string | null; district: string | null; commune: string | null };

/** Ce qu'on compte dans la zone choisie. */
export type NiveauSous = "region" | "district" | "commune" | "fokontany";

export type Stat = {
  total: number;
  pop09: number | null;
  tcam: number | null;
  variation: number | null;
  sous: NiveauSous;       // ce qui est compté
  nbSous: number;         // nombre de régions / districts / communes / Fokontany
  moySous: number | null; // habitants par sous-division, en moyenne
};

const LIBELLE_NOMBRE: Record<NiveauSous, string> = {
  region: "Nombre de régions",
  district: "Nombre de districts",
  commune: "Nombre de communes",
  fokontany: "Nombre de Fokontany",
};
const UNITE_MOYENNE: Record<NiveauSous, string> = {
  region: "hab/région",
  district: "hab/district",
  commune: "hab/commune",
  fokontany: "hab/Fkt",
};

const nombre = (v: unknown) => {
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
};

/* ----- chargement unique du fichier ----- */
let CHARGE: Promise<Ligne[]> | null = null;
function charger(): Promise<Ligne[]> {
  if (!CHARGE) {
    CHARGE = fetch(POP_URL)
      .then((r) => {
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        return r.json();
      })
      .then((j) =>
        (j.features ?? []).map((f: any) => {
          const p = f.properties ?? {};
          return {
            r: norm(p.ADM1_EN),
            d: norm(p.ADM2_EN),
            c: norm(p.ADM3_EN),
            f: norm(p.ADM4_EN),
            pop: nombre(p.T_TL) ?? 0,
            pop09: nombre(p[`T_TL_${ANNEE_DEBUT}`]),
          } as Ligne;
        }))
      .catch((e) => {
        CHARGE = null;
        throw e;
      });
  }
  return CHARGE;
}

/* ----- calcul : somme des lignes de la zone (sans sélection = Madagascar) ----- */
function calculer(lignes: Ligne[], z: Zone): Stat | null {
  const r = z.region ? norm(z.region) : null;
  const d = z.district ? norm(z.district) : null;
  const c = z.commune ? norm(z.commune) : null;

  const sel = lignes.filter((l) => (!r || l.r === r) && (!d || l.d === d) && (!c || l.c === c));
  if (!sel.length) {
    console.warn("[pop] aucune correspondance pour", z);
    return null;
  }

  const total = sel.reduce((s, l) => s + l.pop, 0);
  const complet = sel.every((l) => l.pop09 != null);
  const pop09 = complet ? sel.reduce((s, l) => s + (l.pop09 as number), 0) : null;

  const variation = pop09 && pop09 > 0 ? (total / pop09 - 1) * 100 : null;
  const tcam = pop09 && pop09 > 0 && total > 0 ? ((total / pop09) ** (1 / ANNEES) - 1) * 100 : null;

  // Niveau compté : commune choisie → Fokontany ; district → communes ; région → districts ; pays → régions
  const sous: NiveauSous = c ? "fokontany" : d ? "commune" : r ? "district" : "region";

  let nbSous: number;
  if (sous === "fokontany") {
    nbSous = sel.filter((l) => l.f !== "").length; // une ligne = un Fokontany
  } else if (sous === "commune") {
    nbSous = new Set(sel.filter((l) => l.c !== "").map((l) => `${l.r}|${l.d}|${l.c}`)).size;
  } else if (sous === "district") {
    nbSous = new Set(sel.filter((l) => l.d !== "").map((l) => `${l.r}|${l.d}`)).size;
  } else {
    nbSous = new Set(sel.filter((l) => l.r !== "").map((l) => l.r)).size;
  }
  const moySous = nbSous > 0 ? total / nbSous : null;

  return { total, pop09, tcam, variation, sous, nbSous, moySous };
}

/* ----- hook : à appeler dans le composant, avant tout return conditionnel ----- */
export function usePopulation(zone: Zone) {
  const [lignes, setLignes] = useState<Ligne[] | null>(null);
  const [erreur, setErreur] = useState(false);

  useEffect(() => {
    let actif = true;
    charger()
      .then((l) => { if (actif) setLignes(l); })
      .catch(() => { if (actif) setErreur(true); });
    return () => { actif = false; };
  }, []);

  const stat = useMemo(
    () => (lignes ? calculer(lignes, zone) : null),
    [lignes, zone.region, zone.district, zone.commune]
  );

  return {
    stat,
    chargement: !lignes && !erreur,
    erreur,
  };
}

const fmt = (n: number, d = 0) =>
  n.toLocaleString("fr-FR", { maximumFractionDigits: d, minimumFractionDigits: d });

/* ----- blocs « Population » et « Nombre de … » pour le bandeau bleu ----- */
export const POP_BANDEAU_CSS = `
/* Titre, nombre et sous-texte centrés dans chaque bloc du bandeau (le nom de la zone à gauche ne bouge pas) */
.sf-hero-totaux .sf-total{text-align:center}
.sf-total.popb{padding-right:18px;border-right:1px solid rgba(255,255,255,.45)}
.sf-total.popb b small.popb-u{font-size:13px;font-weight:600;opacity:.9;margin-left:4px;text-transform:none;letter-spacing:0}
.sf-total.popb small.popb-src{display:block;margin-top:3px;font-size:11px;opacity:.8;text-transform:none;letter-spacing:0;white-space:nowrap}
.sf-total.popb-fkt{padding-right:18px;border-right:1px solid rgba(255,255,255,.45)}
.sf-total.popb-fkt small.popb-src{display:block;margin-top:3px;font-size:11px;opacity:.8;text-transform:none;letter-spacing:0;white-space:nowrap}
`;

export function PopulationBandeau({ pop }: { pop: ReturnType<typeof usePopulation> }) {
  const s = pop.stat;
  const attente = pop.chargement;
  const vide = pop.erreur || (!attente && !s);
  return (
    <>
      <style>{POP_BANDEAU_CSS}</style>

      <div className="sf-total popb">
        <span>Population</span>
        {vide ? (
          <b className="sf-vide">—</b>
        ) : attente || !s ? (
          <b className="sf-vide">…</b>
        ) : (
          <b>{fmt(s.total)}<small className="popb-u">hab</small></b>
        )}
        <small className="popb-src">RGPH3 {ANNEE_REF}</small>
      </div>

      <div className="sf-total popb-fkt">
        <span>{s ? LIBELLE_NOMBRE[s.sous] : "Nombre de Fokontany"}</span>
        {vide ? (
          <b className="sf-vide">—</b>
        ) : attente || !s ? (
          <b className="sf-vide">…</b>
        ) : (
          <b>{fmt(s.nbSous)}</b>
        )}
        {s && s.moySous != null && (
          <small className="popb-src">{fmt(s.moySous)} {UNITE_MOYENNE[s.sous]} en moyenne</small>
        )}
      </div>
    </>
  );
}
