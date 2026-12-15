/**
 * PanneauDeveloppement.tsx — panneau de gauche de l'onglet « Projet de développement ».
 *
 * Disposition : 4 cartes en grille 2 × 2 (Économie, Environnement ; Social, Autres).
 * Dans chaque carte :
 *  - gauche : les noms des projets du secteur, en couleur de projet ;
 *  - droite : les districts, repliés. Un clic déplie les communes et zoome la carte sur le district.
 *
 * Couleurs des communes : la couleur du projet si la commune n'a qu'un projet ;
 * une couleur à part si elle en a plusieurs. La légende est en haut du panneau.
 */
import { useEffect, useMemo, useState } from "react";
import L from "leaflet";
import { Coins, Trees, Users, Layers, type LucideIcon } from "lucide-react";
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

/* Secteurs affichés dans leur propre carte ; tout autre secteur va dans « Autres » */
const SECTEURS_PRINCIPAUX = ["economie", "environnement", "social"];

/* ===================== COULEURS ===================== */

/* Ordre fixe : chaque projet garde sa couleur d'une page à l'autre */
const ORDRE_PROJETS = ["paddi", "plae", "soilmaters", "prodecid", "prada"];
const PALETTE_PROJETS = ["#2563eb", "#16a34a", "#0891b2", "#f97316", "#9333ea", "#ca8a04", "#64748b"];
const COULEUR_MULTI = "#e11d48";

const couleurProjet = (id: string) => {
  const i = ORDRE_PROJETS.indexOf(cle(id));
  return PALETTE_PROJETS[(i >= 0 ? i : ORDRE_PROJETS.length) % PALETTE_PROJETS.length];
};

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

/** Une entité est « dans » le parent si la moitié de ses sommets échantillonnés y est. */
function estDans(f: Feat, parent: Geom): boolean {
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
}

/* Ordre de lecture des noms : identique à la page Analyse territoriale (NOM_CLES) */
const NOM_CLES = ["shapename", "nom_region", "region", "nom_district", "district", "nom_commune", "commune",
  "adm3_fr", "adm2_fr", "adm1_fr", "name_3", "name_2", "name_1", "nom", "name", "libelle"];
function nomFeat(f: Feat): string {
  const p = f.properties ?? {};
  const keys = Object.keys(p);
  for (const k of NOM_CLES) {
    const r = keys.find((x) => x.toLowerCase() === k);
    if (r && typeof p[r] === "string" && p[r].trim() && !/^[\d\s.\-]*$/.test(p[r])) return p[r].trim();
  }
  const v = Object.values(p).find((x) => typeof x === "string" && x.trim());
  return v ? String(v).trim() : "";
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
    communesA: "Communes (administratif)", dont: "dont", interv: "d'intervention",
    aucun: "Aucun projet d'intervention dans cette zone.",
    chargement: "Chargement des données…", erreur: "Impossible de charger les données.",
    erreurCommunes: "Communes administratives indisponibles (réseau).",
    pays: "Madagascar entier", regionEntiere: "Toute la région",
    colProjets: "Projets", colLieux: "Districts et communes", vide: "Aucun projet",
    plusieurs: "Plusieurs projets", legende: "Légende",
    cEconomie: "Économie", cEnvironnement: "Environnement", cSocial: "Social", cAutres: "Autres",
  },
  mg: {
    titre: "Tetikasa fampandrosoana", projets: "Tetikasa", districtsI: "Distrika misy tetikasa",
    communesI: "Kaominina misy tetikasa", secteurs: "Sekitra", districtsA: "Distrika (ara-pitantanana)",
    communesA: "Kaominina (ara-pitantanana)", dont: "amin'izany", interv: "misy tetikasa",
    aucun: "Tsy misy tetikasa ao amin'ity faritra ity.",
    chargement: "Mampidina ny angon-drakitra…", erreur: "Tsy afaka naka ny angon-drakitra.",
    erreurCommunes: "Tsy misy ny kaominina ara-pitantanana (tambajotra).",
    pays: "Madagasikara manontolo", regionEntiere: "Faritra manontolo",
    colProjets: "Tetikasa", colLieux: "Distrika sy kaominina", vide: "Tsy misy tetikasa",
    plusieurs: "Tetikasa maro", legende: "Famakafakana",
    cEconomie: "Toekarena", cEnvironnement: "Tontolo iainana", cSocial: "Ara-tsosialy", cAutres: "Hafa",
  },
  en: {
    titre: "Development projects", projets: "Projects", districtsI: "Districts with projects",
    communesI: "Communes with projects", secteurs: "Sectors", districtsA: "Districts (administrative)",
    communesA: "Communes (administrative)", dont: "of which", interv: "with projects",
    aucun: "No intervention project in this area.",
    chargement: "Loading data…", erreur: "Unable to load the data.",
    erreurCommunes: "Administrative communes unavailable (network).",
    pays: "All of Madagascar", regionEntiere: "Whole region",
    colProjets: "Projects", colLieux: "Districts and communes", vide: "No project",
    plusieurs: "Several projects", legende: "Legend",
    cEconomie: "Economy", cEnvironnement: "Environment", cSocial: "Social", cAutres: "Other",
  },
  de: {
    titre: "Entwicklungsprojekte", projets: "Projekte", districtsI: "Distrikte mit Projekten",
    communesI: "Gemeinden mit Projekten", secteurs: "Sektoren", districtsA: "Distrikte (administrativ)",
    communesA: "Gemeinden (administrativ)", dont: "davon", interv: "mit Projekten",
    aucun: "Kein Interventionsprojekt in diesem Gebiet.",
    chargement: "Daten werden geladen…", erreur: "Die Daten konnten nicht geladen werden.",
    erreurCommunes: "Verwaltungsgemeinden nicht verfügbar (Netzwerk).",
    pays: "Ganz Madagaskar", regionEntiere: "Ganze Region",
    colProjets: "Projekte", colLieux: "Distrikte und Gemeinden", vide: "Kein Projekt",
    plusieurs: "Mehrere Projekte", legende: "Legende",
    cEconomie: "Wirtschaft", cEnvironnement: "Umwelt", cSocial: "Sozial", cAutres: "Andere",
  },
};

/* Icône de chaque carte, choisie selon son titre */
const CARTES: { id: string; titre: keyof (typeof TXT)["fr"]; icone: LucideIcon }[] = [
  { id: "economie", titre: "cEconomie", icone: Coins },
  { id: "environnement", titre: "cEnvironnement", icone: Trees },
  { id: "social", titre: "cSocial", icone: Users },
  { id: "autres", titre: "cAutres", icone: Layers },
];

type Zone = {
  niveau: "ADM1" | "ADM2" | "ADM3" | null;
  nom: string;
  region: string | null;
  district: string | null;
  commune: string | null;
  regionGeom?: Geom | null;
  districtGeom?: Geom | null;
};

type ProjetCarte = { id: string; nom: string };
type CommuneItem = { nom: string; key: string };
type DistrictItem = { key: string; nom: string; communes: CommuneItem[] };
type Groupe = { region: string; regionSeule: boolean; districts: DistrictItem[] };

const cleCommune = (l: Ligne) => `${cle(l.region)}|${cle(l.district ?? "")}|${cle(l.commune ?? "")}`;

/** Lignes d'une carte → groupes région > district > communes, sans doublon. */
function construireLieux(ls: Ligne[]): Groupe[] {
  const regions = new Map<string, { region: string; regionSeule: boolean; districts: Map<string, { nom: string; communes: Map<string, string> }> }>();
  ls.forEach((l) => {
    const rk = cle(l.region);
    if (!regions.has(rk)) regions.set(rk, { region: l.region, regionSeule: false, districts: new Map() });
    const g = regions.get(rk)!;
    if (!l.district) {
      g.regionSeule = true;
      return;
    }
    const dk = cle(l.district);
    if (!g.districts.has(dk)) g.districts.set(dk, { nom: l.district, communes: new Map() });
    if (l.commune) g.districts.get(dk)!.communes.set(cle(l.commune), l.commune);
  });
  return [...regions.values()]
    .sort((a, b) => a.region.localeCompare(b.region, "fr"))
    .map((g) => ({
      region: g.region,
      regionSeule: g.regionSeule,
      districts: [...g.districts.entries()]
        .map(([dk, d]) => ({
          key: `${rk(g.region)}|${dk}`,
          nom: d.nom,
          communes: [...d.communes.entries()]
            .map(([ck, nom]) => ({ nom, key: `${rk(g.region)}|${dk}|${ck}` }))
            .sort((a, b) => a.nom.localeCompare(b.nom, "fr")),
        }))
        .sort((a, b) => a.nom.localeCompare(b.nom, "fr")),
    }));
}
const rk = (region: string) => cle(region);

export default function PanneauDeveloppement({
  lang,
  zone,
  mapRef,
}: {
  lang: Lang;
  zone: Zone;
  mapRef?: { current: L.Map | null };
}) {
  const t = TXT[lang] ?? TXT.fr;
  const [donnees, setDonnees] = useState<Donnees | null>(null);
  const [erreur, setErreur] = useState(false);
  const [districts, setDistricts] = useState<Feat[] | null>(null);
  const [communes, setCommunes] = useState<Feat[] | null>(null);
  const [erreurCommunes, setErreurCommunes] = useState(false);
  const [ouverts, setOuverts] = useState<Record<string, boolean>>({});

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

  /* Projets par commune (sur toute la zone), pour la couleur */
  const projetsParCommune = useMemo(() => {
    const m = new Map<string, Set<string>>();
    lignes.forEach((l) => {
      if (!l.commune) return;
      const k = cleCommune(l);
      if (!m.has(k)) m.set(k, new Set());
      m.get(k)!.add(l.projetId);
    });
    return m;
  }, [lignes]);

  /* Légende : projets présents dans la zone */
  const projetsZone = useMemo(
    () =>
      [...new Map(lignes.map((l) => [l.projetId, { id: l.projetId, nom: l.projet }])).values()]
        .sort((a, b) => a.nom.localeCompare(b.nom, "fr")),
    [lignes]
  );
  const aPlusieurs = [...projetsParCommune.values()].some((s) => s.size > 1);

  /* Couleur d'une commune : celle de son projet, ou la couleur « plusieurs projets » */
  const couleurCommune = (key: string): string | undefined => {
    const s = projetsParCommune.get(key);
    if (!s || s.size === 0) return undefined;
    if (s.size > 1) return COULEUR_MULTI;
    return couleurProjet([...s][0]);
  };

  const lignesCarte = (id: string) =>
    lignes.filter((l) =>
      l.secteurs.some((s) => {
        const k = cle(s);
        return id === "autres" ? !SECTEURS_PRINCIPAUX.includes(k) : k === id;
      })
    );

  /* Compteurs administratifs : total de la zone (géométrie), et nombre d'unités d'intervention */
  const admin = useMemo(() => {
    const parent = zone.districtGeom ?? zone.regionGeom ?? null;
    const vide = { total: null as number | null, dont: null as number | null };
    if (!parent) return { districts: vide, communes: vide };

    const nomsDistricts = new Set(lignes.filter((l) => l.district).map((l) => cle(l.district!)));
    const nomsCommunes = new Set(lignes.filter((l) => l.commune).map((l) => cle(l.commune!)));

    const dAdm = districts == null ? null : districts.filter((f) => estDans(f, parent));
    const cAdm = communes == null ? null : communes.filter((f) => estDans(f, parent));

    return {
      districts: {
        total: zone.districtGeom ? 1 : dAdm?.length ?? null,
        dont: zone.districtGeom ? 1 : dAdm ? dAdm.filter((f) => nomsDistricts.has(cle(nomFeat(f)))).length : null,
      },
      communes: {
        total: cAdm?.length ?? null,
        dont: cAdm ? cAdm.filter((f) => nomsCommunes.has(cle(nomFeat(f)))).length : null,
      },
    };
  }, [zone.regionGeom, zone.districtGeom, lignes, districts, communes]);

  /* ----- zoom sur la carte ----- */
  const zoomerSur = (g: Geom | null | undefined) => {
    const m = mapRef?.current;
    if (!m || !g) return;
    const bounds = L.geoJSON({ type: "Feature", properties: {}, geometry: g } as any).getBounds();
    if (!bounds.isValid()) return;
    m.flyToBounds(bounds, { padding: [40, 40], maxZoom: 12, duration: 0.9 });
  };

  const zoomDistrict = (nom: string) => {
    if (zone.districtGeom && zone.district && cle(zone.district) === cle(nom)) return zoomerSur(zone.districtGeom);
    const f = (districts ?? []).find(
      (x) => cle(nomFeat(x)) === cle(nom) && (!zone.regionGeom || estDans(x, zone.regionGeom))
    );
    if (!f) console.warn("[Développement] district introuvable sur la carte :", nom);
    zoomerSur(f?.geometry);
  };

  const zoomCommune = (nom: string, district: string) => {
    const dF = (districts ?? []).find((x) => cle(nomFeat(x)) === cle(district));
    const parent = dF?.geometry ?? zone.regionGeom ?? null;
    const cands = (communes ?? []).filter((x) => cle(nomFeat(x)) === cle(nom));
    const f = cands.find((x) => (parent ? estDans(x, parent) : true)) ?? cands[0];
    if (!f) console.warn("[Développement] commune introuvable sur la carte :", nom);
    zoomerSur(f?.geometry);
  };

  /* Un clic sur un district : déplie / replie ses communes et zoome sur lui */
  const cliquerDistrict = (carteId: string, d: DistrictItem) => {
    const k = `${carteId}|${d.key}`;
    setOuverts((o) => ({ ...o, [k]: !o[k] }));
    zoomDistrict(d.nom);
  };

  const nbProjets = new Set(lignes.map((l) => l.projetId)).size;
  const nbDistrictsI = new Set(lignes.filter((l) => l.district).map((l) => `${cle(l.region)}|${cle(l.district!)}`)).size;
  const nbCommunesI = new Set(
    lignes.filter((l) => l.commune).map((l) => `${cle(l.region)}|${cle(l.district ?? "")}|${cle(l.commune!)}`)
  ).size;
  const fmt = (n: number | null) => (n == null ? "…" : String(n));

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
          <div><b>{CARTES.length}</b><span>{t.secteurs}</span></div>
        </div>

        {(zone.regionGeom || zone.districtGeom) && (
          <div className="pd-stats pd-admin">
            <div>
              <b>{fmt(admin.districts.total)}</b>
              <span>{t.districtsA}</span>
              <small>{t.dont} {fmt(admin.districts.dont)} {t.interv}</small>
            </div>
            <div>
              <b>{erreurCommunes ? "—" : fmt(admin.communes.total)}</b>
              <span>{t.communesA}</span>
              <small>{t.dont} {erreurCommunes ? "—" : fmt(admin.communes.dont)} {t.interv}</small>
            </div>
          </div>
        )}
        {erreurCommunes && <p className="pd-alert pd-alert-sm" role="alert">{t.erreurCommunes}</p>}

        {projetsZone.length > 0 && (
          <div className="pd-legende" aria-label={t.legende}>
            <span className="pd-leg-t">{t.legende}</span>
            {projetsZone.map((p) => (
              <span key={p.id} className="pd-leg">
                <i style={{ background: couleurProjet(p.id) }} />{p.nom}
              </span>
            ))}
            {aPlusieurs && (
              <span className="pd-leg">
                <i style={{ background: COULEUR_MULTI }} />{t.plusieurs}
              </span>
            )}
          </div>
        )}
      </section>

      {lignes.length === 0 && <p className="pd-empty">{t.aucun}</p>}

      <div className="pd-grid">
        {CARTES.map((carte) => {
          const Icone = carte.icone;
          const ls = lignesCarte(carte.id);
          const projets: ProjetCarte[] = [...new Map(ls.map((l) => [l.projetId, { id: l.projetId, nom: l.projet }])).values()]
            .sort((a, b) => a.nom.localeCompare(b.nom, "fr"));
          const groupes = construireLieux(ls);
          const montrerRegion = !zone.region;

          return (
            <section className="pd-card" key={carte.id}>
              <div className="pd-cardh">
                <Icone size={16} aria-hidden />
                <h3>{t[carte.titre]}</h3>
                <span className="pd-count" title={t.projets}>{projets.length}</span>
              </div>

              <div className="pd-deux">
                {/* Gauche : noms des projets */}
                <div className="pd-col">
                  <div className="pd-colt">{t.colProjets}</div>
                  {projets.length === 0 ? (
                    <p className="pd-vide">{t.vide}</p>
                  ) : (
                    <ul className="pd-projets">
                      {projets.map((p) => (
                        <li key={p.id} className="pd-pnom" style={{ color: couleurProjet(p.id) }}>
                          {p.nom}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>

                {/* Droite : districts repliés, communes au clic */}
                <div className="pd-col">
                  <div className="pd-colt">{t.colLieux}</div>
                  {groupes.length === 0 ? (
                    <p className="pd-vide">{t.vide}</p>
                  ) : (
                    groupes.map((g) => (
                      <div className="pd-grp" key={g.region}>
                        {montrerRegion && <div className="pd-reg">{g.region}</div>}
                        {g.regionSeule && <div className="pd-sub">{t.regionEntiere}</div>}
                        {g.districts.map((d) => {
                          const ouvert = !!ouverts[`${carte.id}|${d.key}`];
                          return (
                            <div key={d.key} className="pd-dis">
                              <button
                                type="button"
                                className={`pd-link pd-lk-dis ${ouvert ? "on" : ""}`}
                                aria-expanded={ouvert}
                                onClick={() => cliquerDistrict(carte.id, d)}
                              >
                                <span className="pd-chev" aria-hidden>{ouvert ? "▾" : "▸"}</span>
                                {d.nom}
                                <span className="pd-n">{d.communes.length}</span>
                              </button>
                              {ouvert && d.communes.length > 0 && (
                                <ul>
                                  {d.communes.map((c) => {
                                    const projetsC = [...(projetsParCommune.get(c.key) ?? [])]
                                      .map((id) => lignes.find((l) => l.projetId === id)?.projet ?? id)
                                      .join(", ");
                                    return (
                                      <li key={c.key}>
                                        <button
                                          type="button"
                                          className="pd-link pd-lk-com"
                                          style={{ color: couleurCommune(c.key) }}
                                          title={projetsC}
                                          onClick={() => zoomCommune(c.nom, d.nom)}
                                        >
                                          {c.nom}
                                        </button>
                                      </li>
                                    );
                                  })}
                                </ul>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    ))
                  )}
                </div>
              </div>
            </section>
          );
        })}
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
.pd-stats small{font-size:11px;color:var(--text-3,#7a867f);margin-top:2px}

.pd-legende{display:flex;flex-wrap:wrap;gap:6px 12px;align-items:center;margin-top:10px;font-size:12px;color:var(--text-2,#4a5850)}
.pd-leg-t{font-weight:700;text-transform:uppercase;font-size:10.5px;letter-spacing:.05em;color:var(--text-3,#7a867f)}
.pd-leg{display:inline-flex;align-items:center;gap:5px}
.pd-leg i{display:inline-block;width:11px;height:11px;border-radius:50%}

/* 4 cartes en 2 × 2 */
.pd-grid{display:grid;grid-template-columns:1fr 1fr;gap:10px;align-items:start}
.pd-cardh{display:flex;align-items:center;gap:8px;color:var(--accent,#1f6f50);margin-bottom:8px}
.pd-cardh h3{margin:0;font-size:15px;color:var(--text,#1c2822);flex:1}
.pd-count{font-size:12px;font-weight:700;background:var(--accent,#1f6f50);color:#fff;border-radius:999px;padding:1px 9px}

/* Chaque carte : deux colonnes */
.pd-deux{display:grid;grid-template-columns:1fr 1fr;gap:12px}
.pd-col{min-width:0;border-left:1px solid var(--border,#d8d4c8);padding-left:10px}
.pd-col:first-child{border-left:0;padding-left:0}
.pd-colt{font-size:11px;font-weight:600;text-transform:uppercase;letter-spacing:.05em;color:var(--text-3,#7a867f);margin-bottom:6px}
.pd-vide{font-size:12.5px;color:var(--text-3,#7a867f);margin:0}

.pd-projets{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:5px}
.pd-pnom{font-size:13px;font-weight:700}

/* Lieux */
.pd-grp{margin-bottom:6px}
.pd-reg{font-size:11px;font-weight:700;color:var(--accent,#1f6f50);text-transform:uppercase;letter-spacing:.03em;margin-bottom:2px}
.pd-sub{font-size:12px;color:var(--text-3,#7a867f);font-style:italic}
.pd-dis{margin-top:4px}
.pd-dis ul{list-style:none;margin:2px 0 0;padding:0 0 0 12px;border-left:1px solid var(--border,#d8d4c8)}
.pd-dis li{margin:1px 0}
.pd-link{background:none;border:0;padding:2px 4px;margin:0 -4px;font:inherit;text-align:left;cursor:pointer;color:var(--text,#1c2822);border-radius:6px;max-width:100%;display:inline-flex;align-items:center;gap:4px}
.pd-link:hover{background:var(--surface-2,#f1efe8)}
.pd-link:focus-visible{outline:2px solid var(--accent,#1f6f50);outline-offset:1px}
.pd-lk-dis{font-size:13px;font-weight:700}
.pd-lk-dis.on{color:var(--accent,#1f6f50)}
.pd-chev{font-size:11px;width:10px;display:inline-block;color:var(--text-3,#7a867f)}
.pd-n{font-size:11px;font-weight:600;color:var(--text-3,#7a867f);background:var(--surface-2,#f1efe8);border-radius:999px;padding:0 6px;margin-left:2px}
.pd-lk-com{font-size:12.5px;font-weight:600}

.pd-empty,.pd-load{font-size:13px;color:var(--text-3,#7a867f);padding:8px 2px}
.pd-alert{font-size:13px;border-left:4px solid #b23a2e;background:rgba(178,58,46,.08);padding:8px 10px;border-radius:0 8px 8px 0}
.pd-alert-sm{font-size:12px;margin:8px 0 0}
@media (max-width:640px){.pd-stats{grid-template-columns:repeat(2,1fr)}.pd-grid{grid-template-columns:1fr}}
@media (max-width:460px){.pd-deux{grid-template-columns:1fr}.pd-col{border-left:0;padding-left:0}}
`;
