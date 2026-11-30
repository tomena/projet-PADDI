// Population.tsx : population RGPH3 (2018) par région, district et commune
import { useEffect, useMemo, useState } from "react";

export const POP_URL = "/data/nombre_population_mada_rgph3.geojson";
const ANNEE_REF = 2018;   // T_TL = recensement RGPH3
const ANNEE_DEBUT = 2009; // T_TL_2009

type Ligne = { r: string; d: string; c: string; pop: number; pop09: number | null };
export type Zone = { region: string | null; district: string | null; commune: string | null };
export type Stat = { total: number; pop09: number | null; tcam: number | null; variation: number | null };

const norm = (s: unknown) =>
  String(s ?? "")
    .normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();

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

/* ----- calcul : somme des lignes ADM4 de la zone ----- */
function calculer(lignes: Ligne[], z: Zone): Stat | null {
  if (!z.region) return null;
  const r = norm(z.region);
  const d = z.district ? norm(z.district) : null;
  const c = z.commune ? norm(z.commune) : null;

  const sel = lignes.filter((l) => l.r === r && (!d || l.d === d) && (!c || l.c === c));
  if (!sel.length) return null;

  const total = sel.reduce((s, l) => s + l.pop, 0);
  const complet = sel.every((l) => l.pop09 != null);
  const pop09 = complet ? sel.reduce((s, l) => s + (l.pop09 as number), 0) : null;

  const annees = ANNEE_REF - ANNEE_DEBUT;
  const variation = pop09 && pop09 > 0 ? (total / pop09 - 1) * 100 : null;
  const tcam = pop09 && pop09 > 0 && total > 0 ? ((total / pop09) ** (1 / annees) - 1) * 100 : null;

  return { total, pop09, tcam, variation };
}

/* ----- hook ----- */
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
    nonApparie: !!lignes && !!zone.region && stat === null,
  };
}

/* ----- affichage ----- */
const fmt = (n: number, d = 0) =>
  n.toLocaleString("fr-FR", { maximumFractionDigits: d, minimumFractionDigits: d });

export const POP_CSS = `
.pop-bar{display:flex;flex-wrap:wrap;align-items:center;gap:6px 10px;padding:10px 14px;
  background:var(--surface,#fff);border:1px solid var(--border,#d8d4c8);border-radius:14px;
  color:var(--text,#1c2822);font-size:14px}
.pop-nom{font-family:'Newsreader',Georgia,serif;font-size:18px;font-weight:500}
.pop-sep{width:1px;height:20px;background:var(--border,#d8d4c8)}
.pop-val{font-family:'Newsreader',Georgia,serif;font-size:22px;font-weight:500;font-variant-numeric:tabular-nums}
.pop-val small{font-size:13px;color:var(--text-3,#7a867f);margin-left:3px}
.pop-tcam{font-size:12.5px;font-weight:600;padding:2px 9px;border-radius:999px}
.pop-tcam.up{background:rgba(127,176,105,.22);color:#3f6b2c}
.pop-tcam.down{background:rgba(178,58,46,.14);color:#9a2b20}
.pop-src{margin-left:auto;font-size:11.5px;color:var(--text-3,#7a867f)}
.pop-muted{font-size:13px;color:var(--text-3,#7a867f)}
`;

export function PopulationBar({ nom, pop }: { nom: string; pop: ReturnType<typeof usePopulation> }) {
  const s = pop.stat;
  return (
    <div className="pop-bar">
      <style>{POP_CSS}</style>
      <span className="pop-nom">{nom}</span>
      <span className="pop-sep" aria-hidden />
      {pop.erreur ? (
        <span className="pop-muted">Population indisponible</span>
      ) : pop.chargement ? (
        <span className="pop-muted">…</span>
      ) : s ? (
        <>
          <span className="pop-val">
            {fmt(s.total)}<small>habitants</small>
          </span>
          {s.tcam != null && (
            <span
              className={`pop-tcam ${s.tcam >= 0 ? "up" : "down"}`}
              title={`Variation totale ${fmt(s.variation ?? 0, 1)} % entre ${ANNEE_DEBUT} et ${ANNEE_REF}`}
            >
              TCAM {ANNEE_DEBUT}–{ANNEE_REF} : {s.tcam >= 0 ? "+" : ""}{fmt(s.tcam, 2)} %/an
            </span>
          )}
        </>
      ) : (
        <span className="pop-muted">Non apparié à la base RGPH3</span>
      )}
      <span className="pop-src">RGPH3 · {ANNEE_REF}</span>
    </div>
  );
}
