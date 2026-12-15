/**
 * PanneauDeveloppement.tsx (v3) — panneau de gauche de l'onglet « Projet de développement ».
 *
 * Compteurs :
 *  - Districts et communes administratifs : par géométrie, à partir des limites
 *    (districts : FICHIER_LIMITES ; communes : geoBoundaries ADM3, avec les 3 mêmes miroirs
 *    que les pages Analyse et Zones). Une entité compte si la moitié de ses sommets
 *    est à l'intérieur de la région (ou du district) sélectionné.
 *  - Projets, districts et communes d'intervention : zones_intervention.geojson, comme la page Zones.
 *
 * Suit le thème clair/sombre de l'application. 4 langues (fr, mg, en, de).
 */
import { useEffect, useMemo, useState } from "react";
import { Handshake } from "lucide-react";
import { cle, chargerDonnees, type Donnees, type Ligne } from "../lib/zonesDonnees";

type Lang = "fr" | "mg" | "en" | "de";
type Geom = { type: string; coordinates: any };
type Feat = { properties: Record<string, any>; geometry: Geom };

/* Mêmes sources que les pages Analyse territoriale et Zones d'intervention */
const FICHIER_LIMITES = "/data/24_Region_114_district_Mada.geojson";
const GH = "wmgeolab/geoBoundaries";
const REV = "9469f09";
const CHEMIN_ADM3 = `releaseData/gbOpen/MDG/ADM3/geoBoundaries-MDG-ADM3_simplified.geojson`;
const SOURCES_ADM3 = [
  `https://media.githubusercontent.com/media/${GH}/${REV}/${CHEMIN_ADM3}`,
  `https://raw.githubusercontent.com/${GH}/${REV}/${CHEMIN_ADM3}`,
  `https://cdn.jsdelivr.net/gh/${GH}@${REV}/${CHEMIN_ADM3}`,
];

/* ===================== GÉOMÉTRIE ===================== */

const anneaux = (g: Geom): number[][][] =>
  g.type === "Polygon" ? [g.coordinates[0]] : g.type === "MultiPolygon" ? g.coordinates.map((p: any) => p[0]) : [];

function dansAnneau(x: number, y: number, a: number[][]): boolean {
  let d = false;
  for (let i = 0, j = a.length - 1; i < a.length; j = i++) {
    const [xi, yi] = a[i];
    const [xj, yj] = a[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) d = !d;
  }
  return d;
}

const dansGeom = (g: Geom, x: number, y: number) => anneaux(g).some((a) => dansAnneau(x, y, a));

/**
 * Nombre d'entités « dans » le parent : une entité compte si au moins la moitié
 * de ses sommets (échantillonnés) se trouve à l'intérieur du parent.
 */
function compterDans(feats: Feat[], parent: Geom | null): number {
  if (!parent) return 0;
  return feats.filter((f) => {
    if (!f?.geometry) return false;
    const pts = anneaux(f.geometry).flat();
    if (!pts.length) return false;
    const n = Math.min(12, pts.length);
    const pas = pts.length / n;
    let dedans = 0;
    for (let i = 0; i < n; i++) {
      const p = pts[Math.floor(i * pas)];
      if (dansGeom(parent, p[0], p[1])) dedans++;
    }
    return dedans / n >= 0.5;
  }).length;
}

/* ===================== CHARGEMENT (une seule fois) ===================== */

let cacheDistricts: Promise<Feat[]> | null = null;
let cacheCommunes: Promise<Feat[]> | null = null;

/* Districts : entités de niveau 6 du fichier de limites (ou type « district ») */
const chargerDistricts = () => {
  if (!cacheDistricts) {
    cacheDistricts = fetch(FICHIER_LIMITES)
      .then((r) => {
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        return r.json();
      })
      .then((j) =>
        ((j.features ?? []) as Feat[]).filter((f) => {
          const p = f.properties ?? {};
          const niveau = String(p.admin_leve ?? p.admin_level ?? "");
          const type = String(p.admin_type ?? "").toLowerCase();
          return niveau ? niveau === "6" : type.startsWith("dist");
        })
      );
    cacheDistricts.catch(() => (cacheDistricts = null));
  }
  return cacheDistricts;
};

/* Communes : geoBoundaries ADM3, essai des trois miroirs dans l'ordre (comme la page Zones) */
const chargerCommunes = () => {
  if (!cacheCommunes) {
    cacheCommunes = (async () => {
      for (const url of SOURCES_ADM3) {
        try {
          const r = await fetch(url);
          if (!r.ok) continue;
          const texte = await r.text();
          if (texte.startsWith("version https://git-lfs")) continue;
          const j = JSON.parse(texte);
          const feats = ((j.features ?? []) as Feat[]).filter(
            (f) => f?.geometry && /Polygon/.test(f.geometry.type)
          );
          if (feats.length) return feats;
        } catch {
          /* miroir suivant */
        }
      }
      throw new Error("communes");
    })();
    cacheCommunes.catch(() => (cacheCommunes = null));
  }
  return cacheCommunes;
};

/* ===================== TEXTES ===================== */

const TXT: Record<Lang, Record<string, string>> = {
  fr: {
    titre: "Projets de développement", projets: "Projets", districtsI: "Districts d'intervention",
    communesI: "Communes d'intervention", secteurs: "Secteurs", districtsA: "Districts (administratif)",
    communesA: "Communes (administratif)", aucun: "Aucun projet de développement dans cette zone.",
    chargement: "Chargement des données…", erreur: "Impossible de charger les données.",
    erreurCommunes: "Communes administratives indisponibles (réseau).",
    pays: "Madagascar entier", activites: "activités",
  },
  mg: {
    titre: "Tetikasa fampandrosoana", projets: "Tetikasa", districtsI: "Distrika misy tetikasa",
    communesI: "Kaominina misy tetikasa", secteurs: "Sekitra", districtsA: "Distrika (ara-pitantanana)",
    communesA: "Kaominina (ara-pitantanana)", aucun: "Tsy misy tetikasa fampandrosoana ao amin'ity faritra ity.",
    chargement: "Mampidina ny angon-drakitra…", erreur: "Tsy afaka naka ny angon-drakitra.",
    erreurCommunes: "Tsy misy ny kaominina ara-pitantanana (tambajotra).",
    pays: "Madagasikara manontolo", activites: "asa",
  },
  en: {
    titre: "Development projects", projets: "Projects", districtsI: "Districts with projects",
    communesI: "Communes with projects", secteurs: "Sectors", districtsA: "Districts (administrative)",
    communesA: "Communes (administrative)", aucun: "No development project in this area.",
    chargement: "Loading data…", erreur: "Unable to load the data.",
    erreurCommunes: "Administrative communes unavailable (network).",
    pays: "All of Madagascar", activites: "activities",
  },
  de: {
    titre: "Entwicklungsprojekte", projets: "Projekte", districtsI: "Distrikte mit Projekten",
    communesI: "Gemeinden mit Projekten", secteurs: "Sektoren", districtsA: "Distrikte (administrativ)",
    communesA: "Gemeinden (administrativ)", aucun: "Kein Entwicklungsprojekt in diesem Gebiet.",
    chargement: "Daten werden geladen…", erreur: "Die Daten konnten nicht geladen werden.",
    erreurCommunes: "Verwaltungsgemeinden nicht verfügbar (Netzwerk).",
    pays: "Ganz Madagaskar", activites: "Aktivitäten",
  },
};

type Zone = {
  niveau: "ADM1" | "ADM2" | "ADM3" | null;
  nom: string;
  region: string | null;
  district: string | null;
  commune: string | null;
  /* Géométries de la sélection, transmises par la page Analyse territoriale */
  regionGeom?: Geom | null;
  districtGeom?: Geom | null;
};

export default function PanneauDeveloppement({ lang, zone }: { lang: Lang; zone: Zone }) {
  const t = TXT[lang] ?? TXT.fr;
  const [donnees, setDonnees] = useState<Donnees | null>(null);
  const [erreur, setErreur] = useState(false);
  const [districts, setDistricts] = useState<Feat[] | null>(null);
  const [communes, setCommunes] = useState<Feat[] | null>(null);
  const [erreurCommunes, setErreurCommunes] = useState(false);

  useEffect(() => {
    chargerDonnees().then(setDonnees).catch(() => setErreur(true));
    chargerDistricts().then(setDistricts).catch(() => setDistricts([]));
    chargerCommunes()
      .then(setCommunes)
      .catch(() => setErreurCommunes(true));
  }, []);

  /* Lignes de développement dans la zone (même logique de nom que la page Zones) */
  const lignes = useMemo<Ligne[]>(() => {
    if (!donnees) return [];
    const r = zone.region ? cle(zone.region) : null;
    const d = zone.district ? cle(zone.district) : null;
    const c = zone.commune ? cle(zone.commune) : null;
    return donnees.lignes.filter(
      (l) =>
        l.type === "developpement" &&
        (!r || cle(l.region) === r) &&
        (!d || (!!l.district && cle(l.district) === d)) &&
        (!c || (!!l.commune && cle(l.commune) === c))
    );
  }, [donnees, zone.region, zone.district, zone.commune]);

  /* Diagnostic : à consulter dans la console si un compteur reste à 0 */
  useEffect(() => {
    if (!donnees || !zone.region) return;
    console.info(
      "[Développement] région :", zone.region,
      "| régions dans les données :", [...new Set(donnees.lignes.map((l) => l.region))],
      "| types :", [...new Set(donnees.lignes.map((l) => l.type))]
    );
  }, [donnees, zone.region]);

  const parSecteur = useMemo(() => {
    const m = new Map<string, Ligne[]>();
    lignes.forEach((l) =>
      l.secteurs.forEach((s) => {
        if (!m.has(s)) m.set(s, []);
        m.get(s)!.push(l);
      })
    );
    return [...m.entries()].sort((a, b) => a[0].localeCompare(b[0], "fr"));
  }, [lignes]);

  /* Compteurs administratifs, par géométrie. null = en cours de chargement */
  const admin = useMemo(() => {
    const haveGeom = !!(zone.regionGeom || zone.districtGeom);
    if (!haveGeom) return { districts: null as number | null, communes: null as number | null };
    const parent = zone.districtGeom ?? zone.regionGeom ?? null;
    return {
      districts: zone.districtGeom ? 1 : districts == null ? null : compterDans(districts, parent),
      communes: communes == null ? null : compterDans(communes, parent),
    };
  }, [zone.regionGeom, zone.districtGeom, districts, communes]);

  const nomSecteur = (id: string) => donnees?.secteurs.find((s) => s.id === id)?.nom ?? id;
  const nbProjets = new Set(lignes.map((l) => l.projetId)).size;
  const nbDistrictsI = new Set(lignes.filter((l) => l.district).map((l) => `${cle(l.region)}|${cle(l.district!)}`)).size;
  const nbCommunesI = new Set(
    lignes.filter((l) => l.commune).map((l) => `${cle(l.region)}|${cle(l.district ?? "")}|${cle(l.commune!)}`)
  ).size;
  const lieu = (l: Ligne) => [l.commune, l.district, l.region].filter(Boolean).join(" · ");

  const fmtAdmin = (n: number | null) => (n == null ? "…" : String(n));

  if (erreur) return <div className="pd-alert" role="alert">{t.erreur}</div>;
  if (!donnees) return <div className="pd-load">{t.chargement}</div>;

  return (
    <div className="pd">
      <style>{CSS}</style>

      <section className="pd-card pd-hero">
        <span className="pd-kicker">{t.titre}</span>
        <h2>{zone.nom || t.pays}</h2>

        <div className="pd-stats">
          <div><b>{nbProjets}</b><span>{t.projets}</span></div>
          <div><b>{nbDistrictsI}</b><span>{t.districtsI}</span></div>
          <div><b>{nbCommunesI}</b><span>{t.communesI}</span></div>
          <div><b>{parSecteur.length}</b><span>{t.secteurs}</span></div>
        </div>

        {(zone.regionGeom || zone.districtGeom) && (
          <div className="pd-stats pd-admin">
            <div><b>{fmtAdmin(admin.districts)}</b><span>{t.districtsA}</span></div>
            <div>
              <b>{erreurCommunes ? "—" : fmtAdmin(admin.communes)}</b>
              <span>{t.communesA}</span>
            </div>
          </div>
        )}
        {erreurCommunes && <p className="pd-alert pd-alert-sm" role="alert">{t.erreurCommunes}</p>}
      </section>

      {lignes.length === 0 && <p className="pd-empty">{t.aucun}</p>}

      {parSecteur.map(([secteurId, ls]) => {
        const projets = [...new Map(ls.map((l) => [l.projetId, l])).values()];
        return (
          <section className="pd-card" key={secteurId}>
            <div className="pd-cardh">
              <Handshake size={16} aria-hidden />
              <h3>{nomSecteur(secteurId)}</h3>
              <span className="pd-count">{projets.length}</span>
            </div>
            {projets.map((p) => {
              const zones = ls.filter((l) => l.projetId === p.projetId);
              const acts = zones.reduce((s, l) => s + l.activites.length, 0);
              return (
                <div className="pd-proj" key={p.projetId}>
                  <div className="pd-projh">
                    <strong>{p.projet}</strong>
                    {acts > 0 && <small>{acts} {t.activites}</small>}
                  </div>
                  <ul>
                    {zones.map((l, i) => <li key={i}>{lieu(l)}</li>)}
                  </ul>
                </div>
              );
            })}
          </section>
        );
      })}
    </div>
  );
}

const CSS = `
.pd{display:flex;flex-direction:column;gap:10px;color:var(--text,#1c2822);font-family:inherit}
.pd *{box-sizing:border-box}
.pd-card{background:var(--surface,#fff);border:1px solid var(--border,#d8d4c8);border-radius:14px;padding:14px;min-width:0}
.pd-hero{background:linear-gradient(135deg,var(--surface,#fff),color-mix(in srgb,var(--accent,#1f6f50) 14%,var(--surface,#fff)))}
.pd-kicker{font-size:11px;font-weight:600;text-transform:uppercase;letter-spacing:.06em;color:var(--accent,#1f6f50)}
.pd-hero h2{font-family:Georgia,serif;font-weight:500;font-size:26px;line-height:1.1;margin:4px 0 12px}
.pd-stats{display:grid;grid-template-columns:repeat(4,1fr);gap:8px}
.pd-admin{margin-top:8px;grid-template-columns:repeat(2,1fr)}
.pd-stats div{background:var(--surface,#fff);border:1px solid var(--border,#d8d4c8);border-radius:12px;padding:8px 10px;display:flex;flex-direction:column}
.pd-stats b{font-family:Georgia,serif;font-weight:500;font-size:22px;color:var(--accent,#1f6f50)}
.pd-stats span{font-size:12px;color:var(--text-3,#7a867f)}
.pd-cardh{display:flex;align-items:center;gap:8px;color:var(--accent,#1f6f50);margin-bottom:8px}
.pd-cardh h3{margin:0;font-size:15px;color:var(--text,#1c2822);flex:1}
.pd-count{font-size:12px;font-weight:700;background:var(--accent,#1f6f50);color:#fff;border-radius:999px;padding:1px 9px}
.pd-proj{border-top:1px solid var(--border,#d8d4c8);padding:8px 0}
.pd-projh{display:flex;justify-content:space-between;gap:8px;align-items:baseline;flex-wrap:wrap}
.pd-projh strong{font-size:13.5px}
.pd-projh small{font-size:12px;color:var(--text-3,#7a867f)}
.pd-proj ul{margin:4px 0 0;padding-left:18px;font-size:12.5px;color:var(--text-2,#4a5850);line-height:1.5}
.pd-empty,.pd-load{font-size:13px;color:var(--text-3,#7a867f);padding:8px 2px}
.pd-alert{font-size:13px;border-left:4px solid #b23a2e;background:rgba(178,58,46,.08);padding:8px 10px;border-radius:0 8px 8px 0}
.pd-alert-sm{font-size:12px;margin:8px 0 0}
@media (max-width:640px){.pd-stats{grid-template-columns:repeat(2,1fr)}}
`;
