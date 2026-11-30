// Population.tsx : population RGPH3 (T_TL, 2018) par région, district et commune
import { useEffect, useMemo, useState } from "react";

export const POP_URL = "/data/nombre_population_mada_rgph3.geojson";
const ANNEE_REF = 2018;   // T_TL = recensement RGPH3
const ANNEE_DEBUT = 2009; // T_TL_2009
const ANNEES = ANNEE_REF - ANNEE_DEBUT;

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

/* ----- calcul : somme des lignes ADM4 de la zone (sans sélection = Madagascar) ----- */
function calculer(lignes: Ligne[], z: Zone): Stat | null {
  const r = z.region ? norm(z.region) : null;
  const d = z.district ? norm(z.district) : null;
  const c = z.commune ? norm(z.commune) : null;

  const sel = lignes.filter((l) => (!r || l.r === r) && (!d || l.d === d) && (!c || l.c === c));
  if (!sel.length) return null;

  const total = sel.reduce((s, l) => s + l.pop, 0);
  const complet = sel.every((l) => l.pop09 != null);
  const pop09 = complet ? sel.reduce((s, l) => s + (l.pop09 as number), 0) : null;

  const variation = pop09 && pop09 > 0 ? (total / pop09 - 1) * 100 : null;
  const tcam = pop09 && pop09 > 0 && total > 0 ? ((total / pop09) ** (1 / ANNEES) - 1) * 100 : null;
  console.info(
  `[pop] ${z.region ?? "-"} / ${z.district ?? "-"} / ${z.commune ?? "-"} : ` +
  `2018=${total} 2009=${pop09} rapport=${pop09 ? (total / pop09).toFixed(4) : "null"} tcam=${tcam?.toFixed(3) ?? "null"}`
);

  return { total, pop09, tcam, variation };
}

/* ----- hook : à appeler dans le composant parent, jamais dans le JSX ----- */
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

/* ----- affichage compact : population | TC : x % ----- */
const fmt = (n: number, d = 0) =>
  n.toLocaleString("fr-FR", { maximumFractionDigits: d, minimumFractionDigits: d });

export const POP_CSS = `
.pop-inline{display:inline-flex;align-items:center;gap:8px;flex-wrap:wrap;font-size:13px;color:var(--text,#1c2822)}
.pop-inline b{font-weight:600;font-variant-numeric:tabular-nums}
.pop-inline .pop-sep{width:1px;height:16px;background:var(--border,#d8d4c8)}
.pop-tcam{font-size:12px;font-weight:600;padding:2px 8px;border-radius:999px;font-variant-numeric:tabular-nums}
.pop-tcam.up{background:rgba(127,176,105,.22);color:#3f6b2c}
.pop-tcam.down{background:rgba(178,58,46,.14);color:#9a2b20}
.pop-muted{font-size:13px;color:var(--text-3,#7a867f)}
`;
export const POP_BANDEAU_CSS = `
.sf-total.popb{padding-right:18px;border-right:1px solid rgba(255,255,255,.45)}
.sf-total.popb b small.popb-u{font-size:13px;font-weight:600;opacity:.9;margin-left:4px}
.sf-total.popb small.popb-src{display:block;margin-top:3px;font-size:11px;opacity:.8;text-transform:none;letter-spacing:0;white-space:nowrap}
`;

/** Deux blocs séparés par une barre : Population 2018 | Croissance. */
export function PopulationBandeau({ pop }: { pop: ReturnType<typeof usePopulation> }) {
  const s = pop.stat;
  const tc = s?.tcam ?? null;
  const attente = pop.chargement || !s;

  return (
    <>
      <style>{POP_BANDEAU_CSS}</style>

      <div className="sf-total popb">
        <span>Population {ANNEE_REF}</span>
        {pop.erreur ? (
          <b className="sf-vide">—</b>
        ) : attente ? (
          <b className="sf-vide">…</b>
        ) : (
          <b>{fmt(s!.total)}<small className="popb-u">hab.</small></b>
        )}
        <small className="popb-src">RGPH3 {ANNEE_REF}</small>
      </div>

      <div className="sf-total popb">
        <span>Croissance</span>
        {attente || tc == null ? (
          <b className="sf-vide">{attente ? "…" : "—"}</b>
        ) : (
          <b title={`TCAM ${ANNEE_DEBUT}–${ANNEE_REF} : variation totale ${fmt(s!.variation ?? 0, 1)} %`}>
            {tc >= 0 ? "+" : ""}{fmt(tc, 2)} %<small className="popb-u">/ an</small>
          </b>
        )}
        <small className="popb-src">TCAM {ANNEE_DEBUT}–{ANNEE_REF}</small>
      </div>
    </>
  );
}

export function PopulationInline({ pop }: { pop: ReturnType<typeof usePopulation> }) {
  const s = pop.stat;
  if (pop.erreur) {
    return <span className="pop-inline pop-muted"><style>{POP_CSS}</style>Population indisponible</span>;
  }
  if (pop.chargement || !s) {
    return <span className="pop-inline pop-muted"><style>{POP_CSS}</style>…</span>;
  }
  const tc = s.tcam;
  return (
    <span className="pop-inline">
      <style>{POP_CSS}</style>
      <b>{fmt(s.total)} hab.</b>
      <span className="pop-sep" aria-hidden />
      {tc != null ? (
        <span
          className={`pop-tcam ${tc >= 0 ? "up" : "down"}`}
          title={`TCAM ${ANNEE_DEBUT}–${ANNEE_REF} (RGPH3) : variation totale ${fmt(s.variation ?? 0, 1)} %`}
        >
          TC : {tc >= 0 ? "+" : ""}{fmt(tc, 2)} %
        </span>
      ) : (
        <span className="pop-muted">TC : —</span>
      )}
    </span>
  );
}
