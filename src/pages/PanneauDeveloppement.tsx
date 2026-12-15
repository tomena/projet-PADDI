/**
 * PanneauDeveloppement.tsx — panneau de gauche de l'onglet « Projet de développement ».
 *
 * Présentation :
 *  - les cartes par secteur sont disposées en grille, côte à côte quand la largeur le permet ;
 *  - chaque nom de région, district ou commune n'apparaît qu'une fois par carte ;
 *    les projets sont regroupés sous chaque lieu (une commune financée par plusieurs projets
 *    affiche une seule ligne avec plusieurs étiquettes) ;
 *  - le niveau déjà choisi dans la recherche (région, district) n'est pas répété.
 *
 * Données : tous les projets de la zone, quel que soit leur type (comme la page Zones).
 * Compteurs administratifs : districts (FICHIER_LIMITES) et communes (geoBoundaries ADM3),
 * calculés par géométrie avec les mêmes sources que les pages Analyse et Zones.
 */
import { useEffect, useMemo, useState } from "react";
import { Handshake } from "lucide-react";
import { cle, chargerDonnees, type Donnees, type Ligne } from "../lib/zonesDonnees";

type Lang = "fr" | "mg" | "en" | "de";
type Geom = { type: string; coordinates: any };
type Feat = { properties: Record<string, any>; geometry: Geom };
type TypeLigne = Ligne["type"];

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

/** Une entité compte si la moitié de ses sommets échantillonnés est dans le parent. */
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
    communesA: "Communes (administratif)", aucun: "Aucun projet d'intervention dans cette zone.",
    chargement: "Chargement des données…", erreur: "Impossible de charger les données.",
    erreurCommunes: "Communes administratives indisponibles (réseau).",
    pays: "Madagascar entier", regionEntiere: "Toute la région", districtEntier: "Tout le district",
    typeEnv: "Environnement", typeDev: "Développement",
  },
  mg: {
    titre: "Tetikasa fampandrosoana", projets: "Tetikasa", districtsI: "Distrika misy tetikasa",
    communesI: "Kaominina misy tetikasa", secteurs: "Sekitra", districtsA: "Distrika (ara-pitantanana)",
    communesA: "Kaominina (ara-pitantanana)", aucun: "Tsy misy tetikasa ao amin'ity faritra ity.",
    chargement: "Mampidina ny angon-drakitra…", erreur: "Tsy afaka naka ny angon-drakitra.",
    erreurCommunes: "Tsy misy ny kaominina ara-pitantanana (tambajotra).",
    pays: "Madagasikara manontolo", regionEntiere: "Faritra manontolo", districtEntier: "Distrika manontolo",
    typeEnv: "Tontolo iainana", typeDev: "Fampandrosoana",
  },
  en: {
    titre: "Development projects", projets: "Projects", districtsI: "Districts with projects",
    communesI: "Communes with projects", secteurs: "Sectors", districtsA: "Districts (administrative)",
    communesA: "Communes (administrative)", aucun: "No intervention project in this area.",
    chargement: "Loading data…", erreur: "Unable to load the data.",
    erreurCommunes: "Administrative communes unavailable (network).",
    pays: "All of Madagascar", regionEntiere: "Whole region", districtEntier: "Whole district",
    typeEnv: "Environment", typeDev: "Development",
  },
  de: {
    titre: "Entwicklungsprojekte", projets: "Projekte", districtsI: "Distrikte mit Projekten",
    communesI: "Gemeinden mit Projekten", secteurs: "Sektoren", districtsA: "Distrikte (administrativ)",
    communesA: "Gemeinden (administrativ)", aucun: "Kein Interventionsprojekt in diesem Gebiet.",
    chargement: "Daten werden geladen…", erreur: "Die Daten konnten nicht geladen werden.",
    erreurCommunes: "Verwaltungsgemeinden nicht verfügbar (Netzwerk).",
    pays: "Ganz Madagaskar", regionEntiere: "Ganze Region", districtEntier: "Ganzer Distrikt",
    typeEnv: "Umwelt", typeDev: "Entwicklung",
  },
};

type Zone = {
  niveau: "ADM1" | "ADM2" | "ADM3" | null;
  nom: string;
  region: string | null;
  district: string | null;
  commune: string | null;
  regionGeom?: Geom | null;
  districtGeom?: Geom | null;
};

type ProjetLieu = { id: string; nom: string; type: TypeLigne };
type Lieu = { region: string; district: string; commune: string; projets: Map<string, ProjetLieu> };

/** Regroupe les lignes d'un secteur par lieu (région > district > commune), sans doublon. */
function regrouper(ls: Ligne[]): Lieu[] {
  const m = new Map<string, Lieu>();
  ls.forEach((l) => {
    const k = `${cle(l.region)}|${cle(l.district ?? "")}|${cle(l.commune ?? "")}`;
    if (!m.has(k)) m.set(k, { region: l.region, district: l.district ?? "", commune: l.commune ?? "", projets: new Map() });
    m.get(k)!.projets.set(l.projetId, { id: l.projetId, nom: l.projet, type: l.type });
  });
  return [...m.values()].sort(
    (a, b) =>
      a.region.localeCompare(b.region, "fr") ||
      a.district.localeCompare(b.district, "fr") ||
      a.commune.localeCompare(b.commune, "fr")
  );
}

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
    chargerCommunes().then(setCommunes).catch(() => setErreurCommunes(true));
  }, []);

  /* Tous les projets de la zone, quel que soit leur type */
  const lignes = useMemo<Ligne[]>(() => {
    if (!donnees) return [];
    const r = zone.region ? cle(zone.region) : null;
    const d = zone.district ? cle(zone.district) : null;
    const c = zone.commune ? cle(zone.commune) : null;
    return donnees.lignes.filter(
      (l) =>
        (!r || cle(l.region) === r) &&
        (!d || (!!l.district && cle(l.district) === d)) &&
        (!c || (!!l.commune && cle(l.commune) === c))
    );
  }, [donnees, zone.region, zone.district, zone.commune]);

  /* Niveaux à afficher : on n'affiche pas le niveau déjà choisi dans la recherche */
  const montrerRegion = !zone.region;
  const montrerDistrict = !zone.district;

  /* Une carte par secteur */
  const parSecteur = useMemo(() => {
    const m = new Map<string, Ligne[]>();
    lignes.forEach((l) =>
      l.secteurs.forEach((s) => {
        if (!m.has(s)) m.set(s, []);
        m.get(s)!.push(l);
      })
    );
    return [...m.entries()]
      .sort((a, b) => a[0].localeCompare(b[0], "fr"))
      .map(([id, ls]) => ({ id, lieux: regrouper(ls), projets: new Set(ls.map((l) => l.projetId)).size }));
  }, [lignes]);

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
  const fmtAdmin = (n: number | null) => (n == null ? "…" : String(n));
  const libelleType = (ty: TypeLigne) => (ty === "developpement" ? t.typeDev : t.typeEnv);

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

      <div className="pd-grid">
        {parSecteur.map((s) => (
          <section className="pd-card" key={s.id}>
            <div className="pd-cardh">
              <Handshake size={16} aria-hidden />
              <h3>{nomSecteur(s.id)}</h3>
              <span className="pd-count" title={t.projets}>{s.projets}</span>
            </div>

            <ul className="pd-lieux">
              {s.lieux.map((lieu, i) => {
                const precedent = s.lieux[i - 1];
                const nouvelleRegion = montrerRegion && (!precedent || precedent.region !== lieu.region);
                const nouveauDistrict =
                  montrerDistrict && (nouvelleRegion || !precedent || precedent.district !== lieu.district);
                return (
                  <li key={`${lieu.region}|${lieu.district}|${lieu.commune}`}>
                    {nouvelleRegion && <div className="pd-niv pd-niv-reg">{lieu.region}</div>}
                    {nouveauDistrict && lieu.district && <div className="pd-niv pd-niv-dis">{lieu.district}</div>}
                    <div className="pd-ligne">
                      <span className="pd-com">
                        {lieu.commune || (lieu.district ? t.districtEntier : t.regionEntiere)}
                      </span>
                      <span className="pd-chips">
                        {[...lieu.projets.values()].map((p) => (
                          <span key={p.id} className={`pd-chip pd-type-${p.type}`} title={libelleType(p.type)}>
                            {p.nom}
                          </span>
                        ))}
                      </span>
                    </div>
                  </li>
                );
              })}
            </ul>
          </section>
        ))}
      </div>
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

/* Cartes par secteur : côte à côte dès que la largeur le permet */
.pd-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:10px;align-items:start}
.pd-cardh{display:flex;align-items:center;gap:8px;color:var(--accent,#1f6f50);margin-bottom:8px}
.pd-cardh h3{margin:0;font-size:15px;color:var(--text,#1c2822);flex:1}
.pd-count{font-size:12px;font-weight:700;background:var(--accent,#1f6f50);color:#fff;border-radius:999px;padding:1px 9px}

/* Lieux : chaque nom n'apparaît qu'une fois, les projets sont regroupés en étiquettes */
.pd-lieux{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:2px}
.pd-lieux li{border-top:1px solid var(--border,#d8d4c8);padding:6px 0}
.pd-lieux li:first-child{border-top:0;padding-top:0}
.pd-niv{font-size:11.5px;font-weight:700;color:var(--text-2,#4a5850);text-transform:uppercase;letter-spacing:.03em;margin:6px 0 2px}
.pd-niv-reg{color:var(--accent,#1f6f50);margin-top:0}
.pd-niv-dis{padding-left:8px;font-size:12px;text-transform:none;letter-spacing:0}
.pd-ligne{display:flex;flex-direction:column;gap:4px;padding-left:16px}
.pd-com{font-size:13px;font-weight:600;color:var(--text,#1c2822)}
.pd-chips{display:flex;flex-wrap:wrap;gap:4px}
.pd-chip{font-size:11px;font-weight:600;padding:2px 8px;border-radius:999px;border:1px solid}
.pd-type-environnement{color:#3f6b2c;border-color:#65a30d;background:rgba(101,163,13,.12)}
.pd-type-developpement{color:#1e40af;border-color:#2563eb;background:rgba(37,99,235,.10)}

.pd-empty,.pd-load{font-size:13px;color:var(--text-3,#7a867f);padding:8px 2px}
.pd-alert{font-size:13px;border-left:4px solid #b23a2e;background:rgba(178,58,46,.08);padding:8px 10px;border-radius:0 8px 8px 0}
.pd-alert-sm{font-size:12px;margin:8px 0 0}
@media (max-width:640px){.pd-stats{grid-template-columns:repeat(2,1fr)}.pd-grid{grid-template-columns:1fr}}
`;
