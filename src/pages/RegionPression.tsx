// Fichier : src/pages/RegionPression.tsx
// Deux cartes pour le détail d'une région sur la page d'accueil :
//  - nombre d'aires protégées de la région (avec leurs noms) ;
//  - nombre de feux actifs sur 72 h (dont 24 h) dans la région.
// Réutilise les mêmes fichiers et la même route /api/firms que la page Pression.
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowUpRight } from "lucide-react";
import { norm } from "../lib/alias";

// À adapter : chemin de la page Zones de pression
const ROUTE_PRESSION = "/dashboard/pression";
const FICHIER_AP = "/data/ap_terrestre_madagascar.geojson";
const FICHIER_REGIONS = "/data/24_Region_114_district_Mada.geojson";
const FICHIER_FEUX = "/api/firms";

type Feat = { properties: Record<string, any> | null; geometry: any };
type Resultat = { aires: string[] | null; feux72: number | null; feux24: number | null };

const TEXTES: Record<
  string,
  { titre: string; aires: string; feux: string; dont24: (n: number) => string; source: string; na: string }
> = {
  fr: {
    titre: "Pression sur la région",
    aires: "Aires protégées",
    feux: "Feux actifs (72 h)",
    dont24: (n) => `dont ${n} dans les dernières 24 h`,
    source: "Zones de pression",
    na: "Non disponible",
  },
  en: {
    titre: "Pressure on the region",
    aires: "Protected areas",
    feux: "Active fires (72 h)",
    dont24: (n) => `${n} in the last 24 h`,
    source: "Pressure zones",
    na: "Not available",
  },
  de: {
    titre: "Druck auf die Region",
    aires: "Schutzgebiete",
    feux: "Aktive Brände (72 Std.)",
    dont24: (n) => `davon ${n} in den letzten 24 Std.`,
    source: "Druckzonen",
    na: "Nicht verfügbar",
  },
  mg: {
    titre: "Tsindry eo amin’ny faritra",
    aires: "Faritra arovana",
    feux: "Doro mavitrika (72 ora)",
    dont24: (n) => `${n} amin’ny 24 ora farany`,
    source: "Faritra iharan’ny tsindry",
    na: "Tsy misy angona",
  },
};

/* ----- Géométrie ----- */

function dansAnneau(x: number, y: number, anneau: number[][]): boolean {
  let dedans = false;
  for (let i = 0, j = anneau.length - 1; i < anneau.length; j = i++) {
    const [xi, yi] = anneau[i];
    const [xj, yj] = anneau[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) dedans = !dedans;
  }
  return dedans;
}

function dansGeometrie(x: number, y: number, g: any): boolean {
  if (!g) return false;
  const polys: number[][][][] =
    g.type === "Polygon" ? [g.coordinates] : g.type === "MultiPolygon" ? g.coordinates : [];
  return polys.some((p) => dansAnneau(x, y, p[0]) && !p.slice(1).some((trou) => dansAnneau(x, y, trou)));
}

/** Centre approximatif : moyenne de tous les sommets. */
function centreGeometrie(g: any): [number, number] | null {
  const pts: number[][] = [];
  const collecter = (c: any) => {
    if (typeof c?.[0] === "number") pts.push(c);
    else if (Array.isArray(c)) c.forEach(collecter);
  };
  collecter(g?.coordinates);
  if (!pts.length) return null;
  return [pts.reduce((s, p) => s + p[0], 0) / pts.length, pts.reduce((s, p) => s + p[1], 0) / pts.length];
}

const isRegion = (p: Record<string, any>) =>
  String(p.admin_type ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim().toLowerCase() === "region";

/* ----- Chargement (une seule fois par fichier) ----- */

const cache = new Map<string, Promise<Feat[]>>();
function lireFeatures(url: string): Promise<Feat[]> {
  if (!cache.has(url)) {
    const p = fetch(url)
      .then((r) => {
        if (!r.ok) throw new Error(url);
        return r.json();
      })
      .then((j) => (j.features ?? []) as Feat[])
      .catch((e) => {
        cache.delete(url);
        throw e;
      });
    cache.set(url, p);
  }
  return cache.get(url)!;
}

/* ----- Calcul ----- */

async function calculer(region: string): Promise<Resultat> {
  const [aps, regions, feuxRep] = await Promise.all([
    lireFeatures(FICHIER_AP).catch(() => null),
    lireFeatures(FICHIER_REGIONS).catch(() => null),
    fetch(FICHIER_FEUX)
      .then((r) => (r.ok ? r.json() : null))
      .catch(() => null),
  ]);

  const reg = regions?.find((f) => f.properties && isRegion(f.properties) && norm(f.properties.name) === norm(region)) ?? null;

  // Aires protégées : champ REGION si présent, sinon test géométrique sur le centre
  const aires = aps
    ? aps
        .filter((f) => {
          const rattachee = norm(f.properties?.REGION);
          if (rattachee) return rattachee === norm(region);
          const c = centreGeometrie(f.geometry);
          return !!c && !!reg && dansGeometrie(c[0], c[1], reg.geometry);
        })
        .map((f) => String(f.properties?.SHORT_NAME ?? "").trim() || "Aire protégée sans nom")
        .sort((a, b) => a.localeCompare(b, "fr"))
    : null;

  // Feux : même source que la page Pression, dans les 72 dernières heures
  let feux72: number | null = null;
  let feux24: number | null = null;
  if (Array.isArray(feuxRep?.features) && reg) {
    const maintenant = Date.now();
    let n72 = 0;
    let n24 = 0;
    for (const f of feuxRep.features) {
      const p = f?.properties ?? {};
      const c = f?.geometry?.coordinates;
      if (!c || !p.acq_date || p.acq_time == null) continue;
      const h = String(p.acq_time).padStart(4, "0");
      const t = Date.parse(`${p.acq_date}T${h.slice(0, 2)}:${h.slice(2, 4)}:00Z`);
      if (!Number.isFinite(t)) continue;
      const age = (maintenant - t) / 3.6e6;
      if (age < -1 || age > 72) continue;
      if (!dansGeometrie(c[0], c[1], reg.geometry)) continue;
      n72++;
      if (age <= 24) n24++;
    }
    feux72 = n72;
    feux24 = n24;
  }

  return { aires, feux72, feux24 };
}

/* ----- Composant ----- */

export default function RegionPression({ region, lang }: { region: string; lang: string }) {
  const T = TEXTES[lang] ?? TEXTES.fr;
  const [res, setRes] = useState<Resultat | null>(null);

  useEffect(() => {
    let annule = false;
    setRes(null);
    calculer(region).then((r) => {
      if (!annule) setRes(r);
    });
    return () => {
      annule = true;
    };
  }, [region]);

  const aires = res?.aires ?? null;
  const premieres = aires?.slice(0, 3) ?? [];
  const reste = aires && aires.length > 3 ? aires.length - 3 : 0;

  return (
    <>
      <h3>{T.titre}</h3>
      {!res && <p className="muted">…</p>}
      {res && (
        <div className="region-stats-grid">
          <Link
            to={ROUTE_PRESSION}
            state={{ region }}
            className={`region-stat${aires == null ? " region-stat-na" : ""}`}
            aria-label={`${T.aires} : ${T.source}`}
          >
            <span>{T.aires}</span>
            <b>{aires == null ? T.na : aires.length}</b>
            {premieres.length > 0 && (
              <span className="sous">
                {premieres.join(", ")}
                {reste ? ` +${reste}` : ""}
              </span>
            )}
            <small>
              {T.source} <ArrowUpRight aria-hidden="true" />
            </small>
          </Link>

          <Link
            to={ROUTE_PRESSION}
            state={{ region }}
            className={`region-stat${res.feux72 == null ? " region-stat-na" : ""}`}
            aria-label={`${T.feux} : ${T.source}`}
          >
            <span>{T.feux}</span>
            <b>{res.feux72 == null ? T.na : res.feux72}</b>
            {res.feux24 != null && <span className="sous">{T.dont24(res.feux24)}</span>}
            <small>
              {T.source} <ArrowUpRight aria-hidden="true" />
            </small>
          </Link>
        </div>
      )}
    </>
  );
}
