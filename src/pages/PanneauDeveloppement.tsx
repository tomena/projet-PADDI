/**
 * PanneauDeveloppement.tsx (v19) — panneau de gauche de l'onglet « Projet de développement ».
 *
 * Nouveautés par rapport à v18 :
 * - Le nom du district ou de la commune choisie dans les cartes secteur s'affiche sur la carte,
 *   à côté de la surbrillance. Pas de doublon : si le nom est déjà affiché par la zone de recherche,
 *   il n'est pas répété.
 *
 * Autres points (inchangés) : 4 cartes de suivi visibles avec défilement ; tri du suivi
 * (en cours, début le plus récent, durée la plus longue) ; surbrillance au clic dans les cartes secteur.
 *
 * Champs lus dans chaque ligne de données (optionnels) : debut, fin (AAAA-MM-JJ ou AAAA-MM),
 * statut (« en cours », « terminé », « suspendu »…).
 */
import { useEffect, useMemo, useState } from "react";
import L from "leaflet";
import { Coins, Trees, Users, Layers, BarChart3, CalendarDays, Info, type LucideIcon } from "lucide-react";
import { chargerDonnees, type Donnees, type Ligne } from "../lib/zonesDonnees";
import { norm } from "../lib/alias";

type Lang = "fr" | "mg" | "en" | "de";
type Geom = { type: string; coordinates: any };
type Feat = { properties: Record<string, any>; geometry: Geom };
type Infos = { debut?: string; fin?: string; statut?: string };

/** Clé de comparaison : même normalisation que la page Zones d'intervention (accents, casse, alias). */
const cle = (s: unknown): string => norm(s);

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

/* Nombre de cartes de suivi visibles sans défilement (2 par ligne) */
const SUIVI_VISIBLES = 4;

/* Secteurs affichés dans leur propre carte ; tout autre secteur va dans « Autres » */
const SECTEURS_PRINCIPAUX = ["economie", "environnement", "social"];
const SECTEUR_LABEL: Record<string, string> = {
  economie: "cEconomie", environnement: "cEnvironnement", social: "cSocial", autres: "cAutres",
};

/* ===================== COULEURS ===================== */

const ORDRE_PROJETS = ["paddi", "plae", "soilmaters", "prodecid", "prada"];
const PALETTE_PROJETS = ["#2563eb", "#16a34a", "#0891b2", "#f97316", "#9333ea", "#ca8a04", "#64748b"];
const COULEUR_MULTI = "#e11d48";
const COULEUR_FOCUS = "#dc2626";

const couleurProjet = (id: string) => {
  const i = ORDRE_PROJETS.indexOf(cle(id));
  return PALETTE_PROJETS[(i >= 0 ? i : ORDRE_PROJETS.length) % PALETTE_PROJETS.length];
};

/* ===================== GÉOMÉTRIE (même test que la page Analyse) ===================== */

const polys = (f: Feat): number[][][][] =>
  f.geometry.type === "Polygon" ? [f.geometry.coordinates] : f.geometry.coordinates;

function inRing(x: number, y: number, r: number[][]): boolean {
  let o = false;
  for (let i = 0, j = r.length - 1; i < r.length; j = i++)
    if (r[i][1] > y !== r[j][1] > y && x < ((r[j][0] - r[i][0]) * (y - r[i][1])) / (r[j][1] - r[i][1]) + r[i][0]) o = !o;
  return o;
}

const inFeat = (x: number, y: number, f: Feat) =>
  polys(f).some((p) => inRing(x, y, p[0]) && !p.slice(1).some((h) => inRing(x, y, h)));

const bboxCache = new WeakMap<Feat, [number, number, number, number]>();
function bboxF(f: Feat): [number, number, number, number] {
  let b = bboxCache.get(f);
  if (!b) {
    let a = 180, c = 90, d = -180, e = -90;
    polys(f).forEach((p) =>
      p[0].forEach(([x, y]) => {
        a = Math.min(a, x);
        c = Math.min(c, y);
        d = Math.max(d, x);
        e = Math.max(e, y);
      })
    );
    b = [a, c, d, e];
    bboxCache.set(f, b);
  }
  return b;
}

const bigRing = (f: Feat): number[][] => [...polys(f)].sort((p, q) => q[0].length - p[0].length)[0][0];

const centreF = (f: Feat): [number, number] => {
  const r = bigRing(f);
  return [r.reduce((s, p) => s + p[0], 0) / r.length, r.reduce((s, p) => s + p[1], 0) / r.length];
};

/** Appartenance d'un enfant à un parent (même test que childOf dans la page Analyse). */
function appartient(enfant: Feat, parent: Feat): boolean {
  const [a0, c0, a1, c1] = bboxF(enfant);
  const [p0, q0, p1, q1] = bboxF(parent);
  if (a0 > p1 || a1 < p0 || c0 > q1 || c1 < q0) return false;
  const [cx, cy] = centreF(enfant);
  const r = bigRing(enfant);
  let hits = inFeat(cx, cy, parent) ? 3 : 0;
  for (let i = 0; i < 5; i++) {
    const q = r[Math.floor((i * r.length) / 5)];
    if (inFeat(q[0] * 0.8 + cx * 0.2, q[1] * 0.8 + cy * 0.2, parent)) hits++;
  }
  return hits >= 5;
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

let fichierLocal: Promise<Feat[]> | null = null;
let cacheCommunes: Promise<Feat[]> | null = null;

/** Fichier local : régions (niveau 4) et districts (niveau 6), lu une seule fois. */
const lireFichierLocal = () => {
  if (!fichierLocal) {
    fichierLocal = fetch(FICHIER_LIMITES)
      .then((r) => {
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        return r.json();
      })
      .then((j) => (j.features ?? []) as Feat[]);
    fichierLocal.catch(() => (fichierLocal = null));
  }
  return fichierLocal;
};

const chargerRegions = () =>
  lireFichierLocal().then((feats) =>
    feats.filter((f) => {
      const p = f.properties ?? {};
      const niveau = String(p.admin_leve ?? p.admin_level ?? "");
      const type = String(p.admin_type ?? "").toLowerCase();
      return niveau ? niveau === "4" : /^r[eé]g/.test(type);
    })
  );

const chargerDistricts = () =>
  lireFichierLocal().then((feats) =>
    feats.filter((f) => {
      const p = f.properties ?? {};
      const niveau = String(p.admin_leve ?? p.admin_level ?? "");
      const type = String(p.admin_type ?? "").toLowerCase();
      return niveau ? niveau === "6" : type.startsWith("dist");
    })
  );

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
          const feats = ((j.features ?? []) as Feat[]).filter((f) => f?.geometry && /Polygon/.test(f.geometry.type));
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

/* ===================== DATES, STATUT, DURÉE ===================== */

/** AAAA-MM-JJ ou AAAA-MM → MM/AAAA. Renvoie null si vide ou illisible. */
function fmtMois(s: string | undefined | null): string | null {
  if (!s) return null;
  const m = /^(\d{4})-(\d{2})/.exec(String(s).trim());
  return m ? `${m[2]}/${m[1]}` : null;
}

/** AAAA-MM ou AAAA-MM-JJ → nombre de mois depuis l'an 0 (pour comparer et calculer une durée). */
function indexMois(s: string | undefined | null): number | null {
  if (!s) return null;
  const m = /^(\d{4})-(\d{2})/.exec(String(s).trim());
  return m ? Number(m[1]) * 12 + (Number(m[2]) - 1) : null;
}

/** Statut normalisé : « cours », « termine », « suspendu » ou null si non renseigné. */
function statutCle(s: unknown): "cours" | "termine" | "suspendu" | null {
  const k = cle(s ?? "");
  if (!k) return null;
  if (k.includes("cours")) return "cours";
  if (k.includes("termin")) return "termine";
  if (k.includes("suspen")) return "suspendu";
  return null;
}

/** Dates et statut d'un projet, déduits de ses lignes (début le plus tôt, fin la plus tardive). */
function infosDe(ls: Ligne[]): { debut: string | null; fin: string | null; statut: string | null } {
  const lis = ls as (Ligne & Infos)[];
  const debuts = lis.map((l) => l.debut).filter((x): x is string => !!x).sort();
  const fins = lis.map((l) => l.fin).filter((x): x is string => !!x).sort();
  const statut = lis.map((l) => statutCle(l.statut)).find((x) => x) ?? null;
  return {
    debut: debuts[0] ?? null,
    fin: fins[fins.length - 1] ?? null,
    statut,
  };
}

/** Durée d'exécution en mois : jusqu'à la fin, ou jusqu'à aujourd'hui si le projet est en cours. */
function dureeMois(debut: string | null, fin: string | null, statut: string | null): number {
  const d = indexMois(debut);
  if (d == null) return 0;
  const now = new Date();
  const aujourdhui = now.getFullYear() * 12 + now.getMonth();
  const f = indexMois(fin) ?? (statut === "cours" ? aujourdhui : null);
  return f == null ? 0 : Math.max(0, f - d);
}

/* Rang des statuts pour le tri : en cours d'abord, puis non renseigné, suspendu, terminé */
const RANG_STATUT: Record<string, number> = { cours: 0, na: 1, suspendu: 2, termine: 3 };

/* ===================== TEXTES ===================== */

const TXT_FR: Record<string, string> = {
  titre: "Projets de développement", projets: "Projets", secteurs: "Secteurs",
  cDistrict: "District", cCommune: "Commune", adminL: "Administratif", intervL: "Intervention",
  aucun: "Aucun projet d'intervention dans cette zone.",
  chargement: "Chargement des données…", erreur: "Impossible de charger les données.",
  erreurCommunes: "Communes administratives indisponibles (réseau).",
  pays: "Madagascar entier", regionEntiere: "Toute la région",
  colProjets: "Projets", colLieux: "Districts et communes", vide: "Aucun projet",
  plusieurs: "Plusieurs projets", legende: "Légende",
  cEconomie: "Économie", cEnvironnement: "Environnement", cSocial: "Social", cAutres: "Autres",
  graphTitre: "Communes d'intervention par projet", graphNote: "Nombre de communes distinctes où chaque projet intervient.",
  suiviTitre: "Suivi des projets", apparait: "Secteurs :", periodeNA: "Dates non renseignées",
  debutL: "Début", finL: "Fin", statutL: "Statut", communesL: "Communes",
  st_cours: "En cours", st_termine: "Terminé", st_suspendu: "Suspendu", st_na: "Non renseigné",
  couvTitre: "Couverture des communes", sur: "sur",
  legTitre: "Comprendre la carte et les chiffres",
  legCouleurT: "Couleur d'une commune",
  legCouleur: "Une commune prend la couleur du projet qui y intervient.",
  legMultiT: "Rouge",
  legMulti: "Plusieurs projets interviennent dans la même commune.",
  legSecteursT: "Un projet dans plusieurs secteurs",
  legSecteurs: "Quand les activités d'un projet relèvent de plusieurs domaines, il apparaît dans chaque carte correspondante. Les totaux par secteur ne s'additionnent donc pas.",
  legIntervT: "Commune d'intervention ou administrative",
  legInterv: "Une commune d'intervention a au moins un projet renseigné. Une commune administrative est toute commune du découpage officiel.",
  legVideT: "Commune sans couleur",
  legVide: "Elle appartient au découpage mais n'a aucun projet renseigné.",
  legStatutT: "Statut et dates",
  legStatut: "Le statut et les dates viennent de la base de suivi. « Non renseigné » signifie que l'information manque, pas que le projet n'existe pas.",
  legSurbrillT: "Surbrillance sur la carte",
  legSurbrill: "Région sélectionnée : les districts d'intervention sont soulignés. District sélectionné : les communes d'intervention sont soulignées. Un clic sur un district ou une commune dans les cartes secteur le souligne et affiche son nom.",
  legTriT: "Ordre du suivi",
  legTri: "Projets en cours en premier, puis par date de début la plus récente, puis par durée d'exécution la plus longue. Quatre projets sont visibles ; faites défiler pour voir les autres.",
  legOuvrir: "Aide à la lecture",
};

const TXT_EN: Record<string, string> = {
  titre: "Development projects", projets: "Projects", secteurs: "Sectors",
  cDistrict: "District", cCommune: "Commune", adminL: "Administrative", intervL: "Intervention",
  aucun: "No intervention project in this area.",
  chargement: "Loading data…", erreur: "Unable to load the data.",
  erreurCommunes: "Administrative communes unavailable (network).",
  pays: "All of Madagascar", regionEntiere: "Whole region",
  colProjets: "Projects", colLieux: "Districts and communes", vide: "No project",
  plusieurs: "Several projects", legende: "Legend",
  cEconomie: "Economy", cEnvironnement: "Environment", cSocial: "Social", cAutres: "Other",
  graphTitre: "Communes with intervention, by project", graphNote: "Number of distinct communes where each project operates.",
  suiviTitre: "Project follow-up", apparait: "Sectors:", periodeNA: "Dates not recorded",
  debutL: "Start", finL: "End", statutL: "Status", communesL: "Communes",
  st_cours: "Ongoing", st_termine: "Completed", st_suspendu: "Suspended", st_na: "Not recorded",
  couvTitre: "Commune coverage", sur: "of",
  legTitre: "How to read the map and figures",
  legCouleurT: "Colour of a commune",
  legCouleur: "A commune takes the colour of the project working there.",
  legMultiT: "Red",
  legMulti: "Several projects work in the same commune.",
  legSecteursT: "A project in several sectors",
  legSecteurs: "When a project's activities fall under several areas, it appears in each matching card. Sector totals therefore do not add up.",
  legIntervT: "Intervention or administrative commune",
  legInterv: "An intervention commune has at least one recorded project. An administrative commune is any commune in the official division.",
  legVideT: "Commune without colour",
  legVide: "It belongs to the division but has no recorded project.",
  legStatutT: "Status and dates",
  legStatut: "Status and dates come from the follow-up database. \"Not recorded\" means the information is missing, not that the project does not exist.",
  legSurbrillT: "Map highlighting",
  legSurbrill: "Region selected: intervention districts are outlined. District selected: intervention communes are outlined. Clicking a district or commune in the sector cards outlines it and shows its name.",
  legTriT: "Follow-up order",
  legTri: "Ongoing projects first, then by most recent start date, then by longest duration. Four projects are visible; scroll to see the others.",
  legOuvrir: "Reading guide",
};

/** Textes : français par défaut, l'anglais pour « en », les autres langues reprennent le français si une clé manque. */
const TXT: Record<Lang, Record<string, string>> = {
  fr: TXT_FR,
  en: { ...TXT_FR, ...TXT_EN },
  mg: TXT_FR,
  de: TXT_FR,
};

const CARTES: { id: string; titre: string; icone: LucideIcon }[] = [
  { id: "economie", titre: "cEconomie", icone: Coins },
  { id: "environnement", titre: "cEnvironnement", icone: Trees },
  { id: "social", titre: "cSocial", icone: Users },
  { id: "autres", titre: "cAutres", icone: Layers },
];

/** Zone sélectionnée. regionFeat et districtFeat sont les entités exactes de la page Analyse. */
type Zone = {
  niveau: "ADM1" | "ADM2" | "ADM3" | null;
  nom: string;
  region: string | null;
  district: string | null;
  commune: string | null;
  regionFeat?: Feat | null;
  districtFeat?: Feat | null;
};

/** Élément mis en surbrillance par un clic dans les cartes secteur. */
type Focus = { niveau: "district" | "commune"; region: string; district?: string; commune?: string };

type ProjetCarte = { id: string; nom: string };
type CommuneItem = { nom: string; key: string };
type DistrictItem = { key: string; nom: string; communes: CommuneItem[] };
type Groupe = { region: string; regionSeule: boolean; districts: DistrictItem[] };

const cleCommune = (l: Ligne) => `${cle(l.region)}|${cle(l.district ?? "")}|${cle(l.commune ?? "")}`;

/** Lignes d'une carte → groupes région > district > communes, sans doublon. */
function construireLieux(ls: Ligne[]): Groupe[] {
  const regions = new Map<string, { region: string; regionSeule: boolean; districts: Map<string, { nom: string; communes: Map<string, string> }> }>();
  ls.forEach((l) => {
    const kr = cle(l.region);
    if (!regions.has(kr)) regions.set(kr, { region: l.region, regionSeule: false, districts: new Map() });
    const g = regions.get(kr)!;
    if (!l.district) {
      g.regionSeule = true;
      return;
    }
    const kd = cle(l.district);
    if (!g.districts.has(kd)) g.districts.set(kd, { nom: l.district, communes: new Map() });
    if (l.commune) g.districts.get(kd)!.communes.set(cle(l.commune), l.commune);
  });
  return [...regions.entries()]
    .sort((a, b) => a[1].region.localeCompare(b[1].region, "fr"))
    .map(([kr, g]) => ({
      region: g.region,
      regionSeule: g.regionSeule,
      districts: [...g.districts.entries()]
        .map(([kd, d]) => ({
          key: `${kr}|${kd}`,
          nom: d.nom,
          communes: [...d.communes.entries()]
            .map(([kc, nom]) => ({ nom, key: `${kr}|${kd}|${kc}` }))
            .sort((a, b) => a.nom.localeCompare(b.nom, "fr")),
        }))
        .sort((a, b) => a.nom.localeCompare(b.nom, "fr")),
    }));
}

/** Panneau de surbrillance : créé une seule fois, au-dessus des tracés, sans interaction. */
function panneauSurbrillance(m: L.Map): string {
  if (!m.getPane("surbrillance")) {
    const p = m.createPane("surbrillance");
    p.style.zIndex = "485";
  }
  return "surbrillance";
}

/* ===================== SUIVI DES PROJETS ===================== */

const secteurDe = (s: string) => {
  const k = cle(s);
  return SECTEURS_PRINCIPAUX.includes(k) ? k : "autres";
};

function SuiviProjets({ lignes, t }: { lignes: Ligne[]; t: Record<string, string> }) {
  const projets = useMemo(() => {
    const m = new Map<string, { id: string; nom: string; ls: Ligne[] }>();
    lignes.forEach((l) => {
      if (!m.has(l.projetId)) m.set(l.projetId, { id: l.projetId, nom: l.projet, ls: [] });
      m.get(l.projetId)!.ls.push(l);
    });
    return [...m.values()]
      .map((p) => {
        const info = infosDe(p.ls);
        return {
          id: p.id,
          nom: p.nom,
          ...info,
          duree: dureeMois(info.debut, info.fin, info.statut),
          nbCommunes: new Set(p.ls.filter((l) => l.commune).map((l) => cleCommune(l))).size,
          secteurs: [...new Set(p.ls.flatMap((l) => l.secteurs).map(secteurDe))],
        };
      })
      /* Tri : en cours d'abord, puis début le plus récent, puis durée la plus longue */
      .sort((a, b) => {
        const ra = RANG_STATUT[a.statut ?? "na"] ?? 1;
        const rb = RANG_STATUT[b.statut ?? "na"] ?? 1;
        if (ra !== rb) return ra - rb;
        const da = indexMois(a.debut), db = indexMois(b.debut);
        if (da !== db) return (db ?? -Infinity) - (da ?? -Infinity);
        if (a.duree !== b.duree) return b.duree - a.duree;
        return a.nom.localeCompare(b.nom, "fr");
      });
  }, [lignes]);

  if (!projets.length) return null;

  return (
    <section className="pd-card">
      <div className="pd-cardh">
        <CalendarDays size={16} aria-hidden />
        <h3>{t.suiviTitre}</h3>
        {projets.length > SUIVI_VISIBLES && <span className="pd-count" title={t.projets}>{projets.length}</span>}
      </div>
      <div className="pd-suivi-scroll">
        <div className="pd-suivi-grille">
          {projets.map((p) => {
            const d1 = fmtMois(p.debut), d2 = fmtMois(p.fin);
            const statutTxt = p.statut ? t[`st_${p.statut}`] : t.st_na;
            return (
              <article key={p.id} className="pd-suivi" style={{ borderLeftColor: couleurProjet(p.id) }}>
                <b className="pd-suivi-nom" style={{ color: couleurProjet(p.id) }}>{p.nom}</b>

                <div className="pd-quad">
                  <div>
                    <span className="pd-cle">{t.statutL}</span>
                    <span className={`pd-statut ${p.statut ?? "na"}`}>{statutTxt}</span>
                  </div>
                  <div>
                    <span className="pd-cle">{t.debutL}</span>
                    <span className="pd-val">{d1 ?? "…"}</span>
                  </div>
                  <div>
                    <span className="pd-cle">{t.finL}</span>
                    <span className="pd-val">{d2 ?? "…"}</span>
                  </div>
                  <div>
                    <span className="pd-cle">{t.communesL}</span>
                    <span className="pd-val pd-gras">{p.nbCommunes}</span>
                  </div>
                </div>

                <div className="pd-secteurs">
                  <span className="pd-cle">{t.apparait}</span>
                  <div className="pd-chips">
                    {p.secteurs.map((s) => (
                      <span key={s} className="pd-chip">{t[SECTEUR_LABEL[s]]}</span>
                    ))}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}

/* ===================== GRAPHIQUE : communes par projet ===================== */

function GraphiqueCommunes({ lignes, t }: { lignes: Ligne[]; t: Record<string, string> }) {
  const par = useMemo(() => {
    const m = new Map<string, { id: string; nom: string; communes: Set<string> }>();
    lignes.forEach((l) => {
      if (!l.commune) return;
      if (!m.has(l.projetId)) m.set(l.projetId, { id: l.projetId, nom: l.projet, communes: new Set() });
      m.get(l.projetId)!.communes.add(cleCommune(l));
    });
    return [...m.values()]
      .map((p) => ({ id: p.id, nom: p.nom, n: p.communes.size }))
      .sort((a, b) => b.n - a.n || a.nom.localeCompare(b.nom, "fr"));
  }, [lignes]);

  if (!par.length) return null;
  const max = Math.max(...par.map((p) => p.n), 1);

  return (
    <section className="pd-card pd-graph">
      <div className="pd-cardh">
        <BarChart3 size={16} aria-hidden />
        <h3>{t.graphTitre}</h3>
      </div>
      <div role="img" aria-label={t.graphTitre}>
        {par.map((p) => (
          <div className="pd-bar" key={p.id}>
            <span className="pd-bl" title={p.nom}>{p.nom}</span>
            <span className="pd-bt">
              <i style={{ width: `${(p.n / max) * 100}%`, background: couleurProjet(p.id) }} />
            </span>
            <b>{p.n}</b>
          </div>
        ))}
      </div>
      <p className="pd-note">{t.graphNote}</p>
    </section>
  );
}

/* ===================== LÉGENDE EXPLIQUÉE ===================== */

function LegendeExpliquee({
  t,
  projetsZone,
  aPlusieurs,
}: {
  t: Record<string, string>;
  projetsZone: ProjetCarte[];
  aPlusieurs: boolean;
}) {
  return (
    <details className="pd-card pd-aide">
      <summary>
        <Info size={15} aria-hidden /> {t.legOuvrir}
      </summary>
      <h3>{t.legTitre}</h3>

      <dl>
        <dt>{t.legCouleurT}</dt>
        <dd>
          {t.legCouleur}
          {projetsZone.length > 0 && (
            <span className="pd-leg-liste">
              {projetsZone.map((p) => (
                <span key={p.id} className="pd-leg">
                  <i style={{ background: couleurProjet(p.id) }} />{p.nom}
                </span>
              ))}
            </span>
          )}
        </dd>

        {aPlusieurs && (
          <>
            <dt>
              <span className="pd-leg"><i style={{ background: COULEUR_MULTI }} />{t.legMultiT}</span>
            </dt>
            <dd>{t.legMulti}</dd>
          </>
        )}

        <dt>{t.legSurbrillT}</dt>
        <dd>{t.legSurbrill}</dd>

        <dt>{t.legTriT}</dt>
        <dd>{t.legTri}</dd>

        <dt>{t.legSecteursT}</dt>
        <dd>{t.legSecteurs}</dd>

        <dt>{t.legIntervT}</dt>
        <dd>{t.legInterv}</dd>

        <dt>{t.legVideT}</dt>
        <dd>{t.legVide}</dd>

        <dt>{t.legStatutT}</dt>
        <dd>{t.legStatut}</dd>
      </dl>
    </details>
  );
}

/* ===================== COMPOSANT PRINCIPAL ===================== */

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
  const [regions, setRegions] = useState<Feat[]>([]);
  const [districts, setDistricts] = useState<Feat[] | null>(null);
  const [communes, setCommunes] = useState<Feat[] | null>(null);
  const [erreurCommunes, setErreurCommunes] = useState(false);
  const [ouverts, setOuverts] = useState<Record<string, boolean>>({});
  const [focus, setFocus] = useState<Focus | null>(null);

  useEffect(() => {
    chargerDonnees().then(setDonnees).catch(() => setErreur(true));
    chargerRegions().then(setRegions).catch(() => setRegions([]));
    chargerDistricts().then(setDistricts).catch(() => setDistricts([]));
    chargerCommunes().then(setCommunes).catch(() => setErreurCommunes(true));
  }, []);

  /* Un changement de zone dans la recherche annule la surbrillance choisie dans le panneau */
  useEffect(() => {
    setFocus(null);
  }, [zone.region, zone.district, zone.commune]);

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

  /* Projets par commune, pour la couleur */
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

  const projetsZone = useMemo(
    () =>
      [...new Map(lignes.map((l) => [l.projetId, { id: l.projetId, nom: l.projet }])).values()]
        .sort((a, b) => a.nom.localeCompare(b.nom, "fr")),
    [lignes]
  );
  const aPlusieurs = [...projetsParCommune.values()].some((s) => s.size > 1);

  const couleurCommune = (key: string): string | undefined => {
    const s = projetsParCommune.get(key);
    if (!s || s.size === 0) return undefined;
    if (s.size > 1) return COULEUR_MULTI;
    return couleurProjet([...s][0]);
  };

  const lignesCarte = (id: string) =>
    lignes.filter((l) => l.secteurs.some((s) => secteurDe(s) === id));

  /* Compteurs administratifs, pour les cartes District et Commune */
  const admin = useMemo(() => {
    const parent = zone.districtFeat ?? zone.regionFeat ?? null;
    const vide = { total: null as number | null };
    if (!parent) return { districts: vide, communes: vide };

    const dAdm = districts == null ? null : districts.filter((f) => appartient(f, parent));
    const cAdm = communes == null ? null : communes.filter((f) => appartient(f, parent));

    return {
      districts: { total: zone.districtFeat ? 1 : dAdm?.length ?? null },
      communes: { total: cAdm?.length ?? null },
    };
  }, [zone.regionFeat, zone.districtFeat, districts, communes]);

  const nbProjets = new Set(lignes.map((l) => l.projetId)).size;
  const nbDistrictsI = new Set(lignes.filter((l) => l.district).map((l) => `${cle(l.region)}|${cle(l.district!)}`)).size;
  const nbCommunesI = new Set(
    lignes.filter((l) => l.commune).map((l) => `${cle(l.region)}|${cle(l.district ?? "")}|${cle(l.commune!)}`)
  ).size;

  /* Couverture : part des communes administratives qui ont un projet */
  const totalCommunesAdm = admin.communes.total;
  const couvPct = totalCommunesAdm && !erreurCommunes ? Math.round((nbCommunesI / totalCommunesAdm) * 100) : null;

  /* Géométrie du district ou de la commune choisie dans les cartes secteur */
  const focusFeat = useMemo<Feat | null>(() => {
    if (!focus) return null;
    const reg = regions.find((r) => cle(nomFeat(r)) === cle(focus.region));
    const dis = focus.district
      ? (districts ?? []).find(
          (d) => cle(nomFeat(d)) === cle(focus.district!) && (!reg || appartient(d, reg))
        )
      : undefined;
    if (focus.niveau === "district") return dis ?? null;
    if (!communes || !focus.commune) return null;
    return (
      communes.find((c) => cle(nomFeat(c)) === cle(focus.commune!) && (!dis || appartient(c, dis))) ?? null
    );
  }, [focus, regions, districts, communes]);

  /* Surbrillance, nom et cadrage de la limite choisie.
     Le nom n'est pas répété si la zone de recherche l'affiche déjà. */
  useEffect(() => {
    const m = mapRef?.current;
    if (!m || !focusFeat || !focus) return;
    const pane = panneauSurbrillance(m);

    const couche = L.geoJSON(focusFeat as any, {
      pane,
      interactive: false,
      style: { color: COULEUR_FOCUS, weight: 3.5, fillColor: COULEUR_FOCUS, fillOpacity: 0.12 },
    }).addTo(m);

    /* Étiquette déjà affichée par la zone de recherche ? */
    const dejaEtiquete =
      (focus.niveau === "district" && !!zone.region && !zone.district && !zone.commune) ||
      (focus.niveau === "commune" && !!(zone.district || zone.commune));

    let etiquette: L.Tooltip | null = null;
    if (!dejaEtiquete) {
      const nom = focus.niveau === "commune" ? focus.commune ?? "" : focus.district ?? "";
      const [cx, cy] = centreF(focusFeat);
      etiquette = L.tooltip({ permanent: true, direction: "center", className: "pd-map-label" })
        .setLatLng([cy, cx])
        .setContent(nom)
        .addTo(m);
    }

    const bounds = couche.getBounds();
    if (bounds.isValid()) m.flyToBounds(bounds, { padding: [40, 40], maxZoom: 12, duration: 0.9 });

    return () => {
      couche.remove();
      etiquette?.remove();
    };
  }, [focusFeat, focus, mapRef, zone.region, zone.district, zone.commune]);

  /* Surbrillance et libellés sur la carte selon la zone de recherche :
     région  → districts d'intervention soulignés, avec leur nom ;
     district (ou commune) → communes d'intervention soulignées, avec leur nom. */
  useEffect(() => {
    const m = mapRef?.current;
    if (!m || !lignes.length) return;

    type Unite = { f: Feat; nomAff: string; projets: Set<string> };
    const unites: Unite[] = [];

    if (zone.commune || zone.district) {
      if (!communes) return;
      const parent = zone.districtFeat ?? zone.regionFeat ?? null;
      const par = new Map<string, { nomAff: string; projets: Set<string> }>();
      lignes.forEach((l) => {
        if (!l.commune) return;
        const k = cle(l.commune);
        if (!par.has(k)) par.set(k, { nomAff: l.commune, projets: new Set() });
        par.get(k)!.projets.add(l.projetId);
      });
      par.forEach((v, k) => {
        const f = communes.find((x) => cle(nomFeat(x)) === k && (!parent || appartient(x, parent)));
        if (f) unites.push({ f, nomAff: v.nomAff, projets: v.projets });
      });
    } else if (zone.region) {
      if (!districts) return;
      const parent = zone.regionFeat ?? null;
      const par = new Map<string, { nomAff: string; projets: Set<string> }>();
      lignes.forEach((l) => {
        if (!l.district) return;
        const k = cle(l.district);
        if (!par.has(k)) par.set(k, { nomAff: l.district, projets: new Set() });
        par.get(k)!.projets.add(l.projetId);
      });
      par.forEach((v, k) => {
        const f = districts.find((x) => cle(nomFeat(x)) === k && (!parent || appartient(x, parent)));
        if (f) unites.push({ f, nomAff: v.nomAff, projets: v.projets });
      });
    } else {
      return;
    }

    const pane = panneauSurbrillance(m);
    const groupe = L.layerGroup();
    unites.forEach((u) => {
      const couleur = u.projets.size > 1 ? COULEUR_MULTI : couleurProjet([...u.projets][0]);
      L.geoJSON(u.f as any, {
        pane,
        interactive: false,
        style: { color: couleur, weight: 3, fillColor: couleur, fillOpacity: 0.18 },
      }).addTo(groupe);

      const [cx, cy] = centreF(u.f);
      groupe.addLayer(
        L.tooltip({ permanent: true, direction: "center", className: "pd-map-label" })
          .setLatLng([cy, cx])
          .setContent(u.nomAff)
      );
    });

    groupe.addTo(m);
    return () => { groupe.remove(); };
  }, [communes, districts, lignes, mapRef, zone.region, zone.district, zone.commune, zone.regionFeat, zone.districtFeat]);

  /* ----- clics dans les cartes secteur : surbrillance (second clic = annulation) ----- */
  const cliquerDistrict = (carteId: string, region: string, d: DistrictItem) => {
    const k = `${carteId}|${d.key}`;
    setOuverts((o) => ({ ...o, [k]: !o[k] }));
    setFocus((f) =>
      f && f.niveau === "district" && cle(f.district ?? "") === cle(d.nom) && cle(f.region) === cle(region)
        ? null
        : { niveau: "district", region, district: d.nom }
    );
  };

  const cliquerCommune = (region: string, district: string, nom: string) => {
    setFocus((f) =>
      f && f.niveau === "commune" && cle(f.commune ?? "") === cle(nom) && cle(f.district ?? "") === cle(district)
        ? null
        : { niveau: "commune", region, district, commune: nom }
    );
  };

  const fmt = (n: number | null) => (n == null ? "…" : String(n));

  if (erreur) return <div className="pd-alert" role="alert">{t.erreur}</div>;
  if (!donnees) return <div className="pd-load">{t.chargement}</div>;

  return (
    <div className="pd">
      <style>{CSS}</style>

      <section className="pd-card pd-hero">
        <div className="pd-titre">
          <div>
            <span className="pd-kicker">{t.titre}</span>
            <h2>{zone.nom || t.pays}</h2>
          </div>

          {couvPct != null && (
            <div className="pd-cov">
              <div className="pd-cov-h">
                <span>{t.couvTitre}</span>
                <b>{nbCommunesI} {t.sur} {totalCommunesAdm} ({couvPct} %)</b>
              </div>
              <div className="pd-cov-bar" role="img" aria-label={`${nbCommunesI} ${t.sur} ${totalCommunesAdm}`}>
                <i style={{ width: `${couvPct}%` }} />
              </div>
            </div>
          )}
        </div>

        <div className="pd-hero-grid">
          <div className="pd-stat">
            <b>{nbProjets}</b>
            <span>{t.projets}</span>
          </div>
          <div className="pd-stat">
            <b>{CARTES.length}</b>
            <span>{t.secteurs}</span>
          </div>

          <section className="pd-cmp">
            <h4>{t.cDistrict}</h4>
            <div className="pd-cmp-row">
              <div>
                <b>{fmt(admin.districts.total)}</b>
                <span>{t.adminL}</span>
              </div>
              <div>
                <b>{nbDistrictsI}</b>
                <span>{t.intervL}</span>
              </div>
            </div>
          </section>

          <section className="pd-cmp">
            <h4>{t.cCommune}</h4>
            <div className="pd-cmp-row">
              <div>
                <b>{erreurCommunes ? "—" : fmt(admin.communes.total)}</b>
                <span>{t.adminL}</span>
              </div>
              <div>
                <b>{nbCommunesI}</b>
                <span>{t.intervL}</span>
              </div>
            </div>
          </section>
        </div>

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

      <SuiviProjets lignes={lignes} t={t} />

      <GraphiqueCommunes lignes={lignes} t={t} />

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
                          const actif = focus?.niveau === "district" && cle(focus.district ?? "") === cle(d.nom) && cle(focus.region) === cle(g.region);
                          return (
                            <div key={d.key} className="pd-dis">
                              <button
                                type="button"
                                className={`pd-link pd-lk-dis${actif ? " pd-actif" : ""}`}
                                aria-expanded={ouvert}
                                onClick={() => cliquerDistrict(carte.id, g.region, d)}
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
                                    const actifC = focus?.niveau === "commune" && cle(focus.commune ?? "") === cle(c.nom) && cle(focus.district ?? "") === cle(d.nom);
                                    return (
                                      <li key={c.key}>
                                        <button
                                          type="button"
                                          className={`pd-link pd-lk-com${actifC ? " pd-actif" : ""}`}
                                          style={{ color: couleurCommune(c.key) }}
                                          title={projetsC}
                                          onClick={() => cliquerCommune(g.region, d.nom, c.nom)}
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

      <LegendeExpliquee t={t} projetsZone={projetsZone} aPlusieurs={aPlusieurs} />
    </div>
  );
}

const CSS = `
.pd{display:flex;flex-direction:column;gap:10px;color:var(--text,#1c2822);font-family:inherit}
.pd *{box-sizing:border-box}
.pd-card{background:var(--surface,#fff);border:1px solid var(--border,#d8d4c8);border-radius:14px;padding:14px;min-width:0}
.pd-hero{background:linear-gradient(135deg,var(--surface,#fff),color-mix(in srgb,var(--accent,#1f6f50) 14%,var(--surface,#fff)))}
.pd-kicker{font-size:11px;font-weight:600;text-transform:uppercase;letter-spacing:.06em;color:var(--accent,#1f6f50)}
.pd-hero h2{font-family:Georgia,serif;font-weight:500;font-size:26px;line-height:1.1;margin:4px 0 0}

.pd-titre{display:flex;flex-wrap:wrap;align-items:flex-end;gap:10px 0;margin-bottom:12px}
.pd-titre > div:first-child{min-width:0}
.pd-cov{margin-left:32px;flex:0 1 360px;min-width:180px;padding-bottom:4px}
.pd-cov-h{display:flex;justify-content:space-between;gap:8px;font-size:12px;color:var(--text-3,#7a867f);margin-bottom:5px}
.pd-cov-h b{color:var(--text,#1c2822);font-variant-numeric:tabular-nums;white-space:nowrap}
.pd-cov-bar{height:10px;background:var(--surface-2,#f1efe8);border-radius:5px;overflow:hidden}
.pd-cov-bar i{display:block;height:100%;background:var(--accent,#1f6f50);border-radius:5px;transition:width .4s}

.pd-hero-grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px;align-items:stretch}
.pd-stat{background:var(--surface,#fff);border:1px solid var(--border,#d8d4c8);border-radius:12px;padding:10px 8px;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;min-width:0}
.pd-stat b{font-family:Georgia,serif;font-weight:500;font-size:22px;color:var(--accent,#1f6f50)}
.pd-stat span{font-size:12px;color:var(--text-3,#7a867f)}
.pd-cmp{background:var(--surface,#fff);border:1px solid var(--border,#d8d4c8);border-radius:12px;padding:8px 8px 6px;min-width:0}
.pd-cmp h4{margin:0 0 4px;text-align:center;font-family:Georgia,serif;font-weight:500;font-size:15px}
.pd-cmp-row{display:grid;grid-template-columns:1fr 1fr}
.pd-cmp-row > div{display:flex;flex-direction:column;align-items:center;text-align:center;gap:2px;padding:4px 4px;min-width:0}
.pd-cmp-row > div + div{border-left:1px solid var(--border,#d8d4c8)}
.pd-cmp-row b{font-family:Georgia,serif;font-weight:500;font-size:22px;color:var(--accent,#1f6f50);font-variant-numeric:tabular-nums}
.pd-cmp-row span{font-size:11.5px;color:var(--text-3,#7a867f)}

.pd-legende{display:flex;flex-wrap:wrap;gap:6px 12px;align-items:center;margin-top:10px;font-size:12px;color:var(--text-2,#4a5850)}
.pd-leg-t{font-weight:700;text-transform:uppercase;font-size:10.5px;letter-spacing:.05em;color:var(--text-3,#7a867f)}
.pd-leg{display:inline-flex;align-items:center;gap:5px}
.pd-leg i{display:inline-block;width:11px;height:11px;border-radius:50%}

.pd-aide summary{cursor:pointer;font-weight:600;font-size:14px;color:var(--text-2,#4a5850);display:flex;align-items:center;gap:6px;list-style:none}
.pd-aide summary::-webkit-details-marker{display:none}
.pd-aide h3{font-size:15px;margin:12px 0 8px;font-family:Georgia,serif;font-weight:500}
.pd-aide dl{margin:0;font-size:12.5px;line-height:1.5}
.pd-aide dt{font-weight:700;margin-top:9px}
.pd-aide dd{margin:2px 0 0;color:var(--text-2,#4a5850)}
.pd-leg-liste{display:flex;flex-wrap:wrap;gap:4px 10px;margin-top:5px}

/* Suivi : quatre cartes visibles (deux lignes de deux), défilement au-delà */
.pd-suivi-scroll{max-height:372px;overflow-y:auto;padding-right:4px;scrollbar-width:thin}
.pd-suivi-grille{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}
.pd-suivi{border:1px solid var(--border,#d8d4c8);border-left:3px solid var(--border,#d8d4c8);border-radius:10px;padding:10px 12px;display:flex;flex-direction:column;gap:8px;min-width:0;background:var(--surface,#fff)}
.pd-suivi-nom{font-size:14px;line-height:1.25;overflow-wrap:anywhere}
.pd-quad{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:6px}
.pd-quad > div{display:flex;flex-direction:column;align-items:center;text-align:center;gap:3px;min-width:0}
.pd-cle{font-size:10.5px;font-weight:600;text-transform:uppercase;letter-spacing:.04em;color:var(--text-3,#7a867f)}
.pd-val{font-size:12.5px;color:var(--text-2,#4a5850);font-variant-numeric:tabular-nums}
.pd-gras{font-weight:700;font-size:15px;color:var(--text,#1c2822)}
.pd-statut{font-size:11px;font-weight:700;padding:2px 8px;border-radius:999px;white-space:nowrap}
.pd-statut.cours{background:rgba(37,99,235,.14);color:#1d4ed8}
.pd-statut.termine{background:rgba(22,163,74,.16);color:#15803d}
.pd-statut.suspendu{background:rgba(234,88,12,.16);color:#c2410c}
.pd-statut.na{background:var(--surface-2,#f1efe8);color:var(--text-3,#7a867f)}

.pd-secteurs{display:flex;align-items:center;gap:8px;min-width:0;justify-content:flex-start;text-align:left}
.pd-secteurs .pd-cle{flex:none;white-space:nowrap}
.pd-chips{display:flex;flex-wrap:nowrap;align-items:center;gap:5px;min-width:0;overflow-x:auto;scrollbar-width:thin}
.pd-chip{flex:none;white-space:nowrap;font-size:11px;font-weight:600;padding:1px 8px;border-radius:999px;background:var(--surface-2,#f1efe8);border:1px solid var(--border,#d8d4c8)}

.pd-graph h3{margin:0;font-size:15px;color:var(--text,#1c2822);flex:1}
.pd-bar{display:grid;grid-template-columns:minmax(0,1fr) 2fr 28px;gap:10px;align-items:center;margin:7px 0;font-size:12.5px}
.pd-bl{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-weight:600}
.pd-bt{height:12px;background:var(--surface-2,#f1efe8);border-radius:6px;overflow:hidden}
.pd-bt i{display:block;height:100%;border-radius:6px;transition:width .4s}
.pd-bar b{text-align:right;font-variant-numeric:tabular-nums}
.pd-note{font-size:11.5px;color:var(--text-3,#7a867f);margin:10px 0 0;line-height:1.45}

.pd-grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px;align-items:start}
.pd-cardh{display:flex;align-items:center;gap:6px;color:var(--accent,#1f6f50);margin-bottom:8px}
.pd-cardh h3{margin:0;font-size:14px;color:var(--text,#1c2822);flex:1;min-width:0}
.pd-count{font-size:12px;font-weight:700;background:var(--accent,#1f6f50);color:#fff;border-radius:999px;padding:1px 8px}

.pd-deux{display:flex;flex-direction:column;gap:10px}
.pd-col{min-width:0}
.pd-col + .pd-col{border-top:1px solid var(--border,#d8d4c8);padding-top:8px}
.pd-colt{font-size:11px;font-weight:600;text-transform:uppercase;letter-spacing:.05em;color:var(--text-3,#7a867f);margin-bottom:6px}
.pd-vide{font-size:12.5px;color:var(--text-3,#7a867f);margin:0}

.pd-projets{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:5px}
.pd-pnom{font-size:13px;font-weight:700;overflow-wrap:anywhere}

.pd-grp{margin-bottom:6px}
.pd-reg{font-size:11px;font-weight:700;color:var(--accent,#1f6f50);text-transform:uppercase;letter-spacing:.03em;margin-bottom:2px}
.pd-sub{font-size:12px;color:var(--text-3,#7a867f);font-style:italic}
.pd-dis{margin-top:4px}
.pd-dis ul{list-style:none;margin:2px 0 0;padding:0 0 0 12px;border-left:1px solid var(--border,#d8d4c8)}
.pd-dis li{margin:1px 0}
.pd-link{background:none;border:0;padding:2px 4px;margin:0 -4px;font:inherit;text-align:left;cursor:pointer;color:var(--text,#1c2822);border-radius:6px;max-width:100%;display:inline-flex;align-items:center;gap:4px}
.pd-link:hover{background:var(--surface-2,#f1efe8)}
.pd-link:focus-visible{outline:2px solid var(--accent,#1f6f50);outline-offset:1px}
.pd-actif{background:color-mix(in srgb,#dc2626 14%,transparent);box-shadow:inset 0 0 0 1px #dc2626}
.pd-lk-dis{font-size:13px;font-weight:700;color:var(--text,#1c2822)}
.pd-chev{font-size:11px;width:10px;display:inline-block;color:var(--text-3,#7a867f)}
.pd-n{font-size:11px;font-weight:600;color:var(--text-3,#7a867f);background:var(--surface-2,#f1efe8);border-radius:999px;padding:0 6px;margin-left:2px}
.pd-lk-com{font-size:12.5px;font-weight:600}

.pd-empty,.pd-load{font-size:13px;color:var(--text-3,#7a867f);padding:8px 2px}
.pd-alert{font-size:13px;border-left:4px solid #b23a2e;background:rgba(178,58,46,.08);padding:8px 10px;border-radius:0 8px 8px 0}
.pd-alert-sm{font-size:12px;margin:8px 0 0}

/* Libellés de la carte : texte seul, sans fond ni contour */
.leaflet-tooltip.pd-map-label{background:none;border:0;box-shadow:none;padding:0;margin:0;color:#14231c;font:600 12px/1.2 system-ui,sans-serif;text-shadow:0 0 3px #fff,0 0 3px #fff,0 0 2px #fff;white-space:nowrap;pointer-events:none}
.leaflet-tooltip.pd-map-label::before{display:none}

@media (max-width:1100px){.pd-grid{grid-template-columns:repeat(2,minmax(0,1fr))}}
@media (max-width:700px){.pd-quad{grid-template-columns:repeat(2,minmax(0,1fr))}.pd-hero-grid{grid-template-columns:repeat(2,minmax(0,1fr))}.pd-cov{margin-left:0;flex-basis:100%}}
@media (max-width:560px){.pd-grid{grid-template-columns:1fr}.pd-suivi-grille{grid-template-columns:1fr}.pd-suivi-scroll{max-height:560px}.pd-hero-grid{grid-template-columns:1fr}}
`;
