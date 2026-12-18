import { useEffect, useRef, useState, type CSSProperties, type RefObject } from "react";
import type { Feature } from "geojson";
import { Link, useNavigate } from "react-router-dom";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { useLanguage } from "../context/LanguageContext";
import { useTheme, ThemeToggle } from "../context/ThemeContext";
import {
  BookOpen, Phone, Leaf, Wallet, HeartHandshake, Landmark, Rocket,
  LayoutDashboard, RotateCcw, ArrowUpRight,
} from "lucide-react";
import { text } from "./homeText";
import { lireRegion, memoriserRegion } from "../lib/regionChoisie";
import { chargerDonnees, type Donnees } from "../lib/zonesDonnees";
import { norm } from "../lib/alias";
import { chargerLocalisation, pointsDansZone, correspond } from "../lib/localisation";
import { chargerEducation, ecolesDansZone } from "../lib/education";
import { usePopulation, type Stat } from "./Population";
import "./Home.css";

// Contenu du panneau de texte selon la région choisie.
// Les clés doivent être identiques au champ "name" du GeoJSON.
type Contenu = { titre: string; blocs: (string | string[])[]; conclusion: string };
type Textes = (typeof text)[keyof typeof text];

const REGIONS: Record<string, Partial<Record<string, Contenu>>> = {
  // "Analamanga": {
  //   fr: {
  //     titre: "La région Analamanga",
  //     blocs: ["Un paragraphe.", ["Point 1", "Point 2"]],
  //     conclusion: "Phrase de conclusion.",
  //   },
  // },
};

// Sans contenu pour la région (ou la langue), on affiche la présentation générale
function contenuPour(t: Textes, region: string | null, lang: string): Contenu {
  return (region ? REGIONS[region]?.[lang] : undefined) ?? {
    titre: t.presentation,
    blocs: [t.p1, t.p2, t.territories, t.p3, t.p4, t.features, t.p5, t.p6],
    conclusion: t.p7,
  };
}

const LANGS = ["mg", "fr", "en", "de"];

const ROUTES: Record<string, string> = {
  paddi: "/dashboard",
  environnement: "/dashboard/analyse-feux",
  cadre: "/dashboard/analyse-territoriale/environnement",
  societe: "/dashboard/analyse-social",
  economie: "/dashboard/analyse-economie",
  projets: "/dashboard/zones-brulees",
};

// Libellés propres à cette interface (à faire relire pour le malgache)
const UI = {
  fr: { dash: "Tableau de bord", modules: "Modules d'analyse", area: "Zone d'étude", all: "Madagascar (toutes les régions)", hint: "Choisissez une région sur la carte ou dans la liste.", topo: "Topographie", sat: "Satellite", osm: "OpenStreetMap", reset: "Réinitialiser", source: "Plus de détail" },
  en: { dash: "Dashboard", modules: "Analysis modules", area: "Study area", all: "Madagascar (all regions)", hint: "Pick a region on the map or in the list.", topo: "Topography", sat: "Satellite", osm: "OpenStreetMap", reset: "Reset", source: "More details" },
  de: { dash: "Dashboard", modules: "Analysemodule", area: "Untersuchungsgebiet", all: "Madagaskar (alle Regionen)", hint: "Wählen Sie eine Region auf der Karte oder in der Liste.", topo: "Topografie", sat: "Satellit", osm: "OpenStreetMap", reset: "Zurücksetzen", source: "Mehr Details" },
  mg: { dash: "Tabilao", modules: "Sehatra fandalinana", area: "Faritra dinihina", all: "Madagasikara (faritra rehetra)", hint: "Misafidiana faritra eo amin'ny sarintany na ao amin'ny lisitra.", topo: "Topografia", sat: "Zanabolana", osm: "OpenStreetMap", reset: "Avereno", source: "Bebe kokoa" },
};

/* ===================== SOURCES DES CHIFFRES DE LA RÉGION ===================== */

const SOURCES = {
  economie: "/data/Base_Economie.geojson",   // features avec properties.type, region, district, commune
  sante: "/data/formations-sante.json",      // { hopitaux: [{ region, district, ... }], csb: [{ region, district, commune, ... }] }
};

const TYPES_ETABLISSEMENTS = ["entreprise", "commerce", "artisan", "cooperative", "transformation", "finance", "logistique", "entrepot"];
const TYPES_MARCHES = ["marche_communal", "marche_regional"];

const GH = "wmgeolab/geoBoundaries";
const REV = "9469f09";
const CHEMIN_ADM3 = `releaseData/gbOpen/MDG/ADM3/geoBoundaries-MDG-ADM3_simplified.geojson`;
const SOURCES_COMMUNES = [
  `https://media.githubusercontent.com/media/${GH}/${REV}/${CHEMIN_ADM3}`,
  `https://raw.githubusercontent.com/${GH}/${REV}/${CHEMIN_ADM3}`,
  `https://cdn.jsdelivr.net/gh/${GH}@${REV}/${CHEMIN_ADM3}`,
];

const REGION_GEOJSON = "/data/24_Region_114_district_Mada.geojson";
const isRegion = (p: Record<string, unknown> = {}) =>
  String(p.admin_type ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim().toLowerCase() === "region";
const regionName = (f?: Feature): string => f?.properties?.name ?? "Région";

type Feat = { properties: Record<string, any>; geometry: { type: string; coordinates: any } };

type Stats = {
  districts: number | null;
  communes: number | null;
  etablissements: number | null;
  marches: number | null;
  projets: number | null;
  sante: number | null;
  pharmacies: number | null;
  education: number | null;
};

/* ----- Géométrie : même test que la page Analyse territoriale ----- */

const polygones = (f: Feat): number[][][][] => {
  if (f.geometry.type === "Polygon") return [f.geometry.coordinates];
  if (f.geometry.type === "MultiPolygon") return f.geometry.coordinates;
  return [];
};

function dansAnneau(x: number, y: number, anneau: number[][]): boolean {
  let dedans = false;
  for (let i = 0, j = anneau.length - 1; i < anneau.length; j = i++) {
    if (anneau[i][1] > y !== anneau[j][1] > y &&
        x < ((anneau[j][0] - anneau[i][0]) * (y - anneau[i][1])) / (anneau[j][1] - anneau[i][1]) + anneau[i][0]) {
      dedans = !dedans;
    }
  }
  return dedans;
}

const dansFeature = (x: number, y: number, f: Feat) =>
  polygones(f).some((p) => dansAnneau(x, y, p[0]) && !p.slice(1).some((h) => dansAnneau(x, y, h)));

/** Centre approximatif : moyenne des sommets du plus grand contour. */
function centre(f: Feat): [number, number] | null {
  const ps = polygones(f);
  if (!ps.length) return null;
  const anneau = [...ps].sort((a, b) => b[0].length - a[0].length)[0][0];
  const n = anneau.length || 1;
  return [anneau.reduce((s, p) => s + p[0], 0) / n, anneau.reduce((s, p) => s + p[1], 0) / n];
}

const compterDans = (feats: Feat[], region: Feat): number =>
  feats.filter((f) => {
    const c = centre(f);
    return !!c && dansFeature(c[0], c[1], region);
  }).length;

/* ----- Chargement (une seule fois par fichier) ----- */

let cacheGeoLocale: Promise<Feat[]> | null = null;
const lireGeoLocale = () => {
  if (!cacheGeoLocale) {
    cacheGeoLocale = fetch(REGION_GEOJSON)
      .then((r) => {
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        return r.json();
      })
      .then((j) => (j.features ?? []) as Feat[]);
    cacheGeoLocale.catch(() => (cacheGeoLocale = null));
  }
  return cacheGeoLocale;
};

let cacheCommunes: Promise<Feat[]> | null = null;
const lireCommunes = () => {
  if (!cacheCommunes) {
    cacheCommunes = (async () => {
      for (const url of SOURCES_COMMUNES) {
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
      throw new Error("communes indisponibles");
    })();
    cacheCommunes.catch(() => (cacheCommunes = null));
  }
  return cacheCommunes;
};

const fetchJSON = async (url: string): Promise<any> => {
  const r = await fetch(url);
  if (!r.ok) throw new Error(url);
  return r.json();
};

/** Calcule les chiffres clés d'une région. Chaque source qui échoue donne « Non disponible ». */
async function calculerStats(region: string): Promise<Stats> {
  const reg = norm(region);
  const memeRegion = (v: unknown) => {
    const s = String(v ?? "");
    return norm(s) === reg || correspond(s, region);
  };

  const [geo, communesAll, eco, donnees, sante, loc, edu] = await Promise.all([
    lireGeoLocale().catch(() => null),
    lireCommunes().catch(() => null),
    fetchJSON(SOURCES.economie).catch(() => null),
    chargerDonnees().catch(() => null),
    fetchJSON(SOURCES.sante).catch(() => null),
    chargerLocalisation().catch(() => null),
    chargerEducation().catch(() => null),
  ]) as [Feat[] | null, Feat[] | null, any, Donnees | null, any, any[] | null, any[] | null];

  const regFeat = geo?.find((f) => isRegion(f.properties ?? {}) && norm(f.properties?.name) === reg) ?? null;

  const districtsAll = geo?.filter((f) => {
    const p = f.properties ?? {};
    const niveau = String(p.admin_leve ?? p.admin_level ?? "");
    const type = String(p.admin_type ?? "").toLowerCase();
    return niveau ? niveau === "6" : type.startsWith("dist");
  }) ?? null;

  const districts = regFeat && districtsAll ? compterDans(districtsAll, regFeat) : null;
  const communes = regFeat && communesAll ? compterDans(communesAll, regFeat) : null;

  const compter = (rows: any[] | undefined | null, pred: (p: Record<string, any>) => boolean): number | null =>
    rows ? rows.filter((f) => pred(f.properties ?? f)).length : null;

  const etablissements = compter(eco?.features, (p) => memeRegion(p.region) && TYPES_ETABLISSEMENTS.includes(p.type));
  const marches = compter(eco?.features, (p) => memeRegion(p.region) && TYPES_MARCHES.includes(p.type));

  // Hôpitaux (CHU, CHRR, CHRD) et centres de santé (CSB1, CSB2), comme dans le panneau Social
  const santeN = sante
    ? (sante.hopitaux ?? []).filter((h: any) => memeRegion(h.region)).length +
      (sante.csb ?? []).filter((c: any) => memeRegion(c.region)).length
    : null;

  // Pharmacies : base de localisation, comme dans le panneau Social
  const pharmacies = loc
    ? pointsDansZone(loc as any, { region, district: null, commune: null }).filter((p) => p.categorie === "pharmacie").length
    : null;

  // Tous les établissements scolaires de la région, comme dans le panneau Social
  const education = edu
    ? ecolesDansZone(edu as any, { region, district: null, commune: null }).length
    : null;

  const projets = donnees
    ? new Set(donnees.lignes.filter((l) => memeRegion(l.region)).map((l) => l.projetId)).size
    : null;

  return { districts, communes, etablissements, marches, projets, sante: santeN, pharmacies, education };
}

/* ----- Libellés des chiffres et chaque carte renvoie vers sa page source ----- */

const STAT_LABELS: Record<string, Record<string, string>> = {
  fr: {
    titre: "Chiffres clés", districts: "Districts", communes: "Communes",
    etablissements: "Entreprises & établissements", marches: "Marchés renseignés", projets: "Projet en intervention",
    sante: "Hôpitaux & centres de santé", pharmacies: "Pharmacies", education: "Établissements scolaires",
    na: "Non disponible",
  },
  en: {
    titre: "Key figures", districts: "Districts", communes: "Communes",
    etablissements: "Businesses & establishments", marches: "Markets recorded", projets: "Intervention projects",
    sante: "Hospitals & health centres", pharmacies: "Pharmacies", education: "Schools",
    na: "Not available",
  },
  de: {
    titre: "Kennzahlen", districts: "Distrikte", communes: "Gemeinden",
    etablissements: "Unternehmen & Einrichtungen", marches: "Erfasste Märkte", projets: "Interventionsprojekte",
    sante: "Krankenhäuser & Gesundheitszentren", pharmacies: "Apotheken", education: "Schulen",
    na: "Nicht verfügbar",
  },
  mg: {
    titre: "Angona fototra", districts: "Distrika", communes: "Kaominina",
    etablissements: "Orinasa & fandaharana", marches: "Tsena voarakitra", projets: "Tetik'asa miasa",
    sante: "Hopitaly & toeram-pitsaboana", pharmacies: "Farmasia", education: "Sekolin'ny fianarana",
    na: "Tsy misy angona",
  },
};

// Chaque carte renvoie vers la page d'où vient la donnée (clé = module de ROUTES)
// Chaque carte renvoie vers l'onglet de la page Analyse territoriale où la donnée est affichée
const BASE_TERRITORIALE = "/dashboard/analyse-territoriale";
const CARTES: { key: keyof Stats; route: string }[] = [
  { key: "districts", route: `${BASE_TERRITORIALE}/developpement` },
  { key: "communes", route: `${BASE_TERRITORIALE}/developpement` },
  { key: "etablissements", route: `${BASE_TERRITORIALE}/economie` },
  { key: "marches", route: `${BASE_TERRITORIALE}/economie` },
  { key: "projets", route: `${BASE_TERRITORIALE}/developpement` },
  { key: "sante", route: `${BASE_TERRITORIALE}/social` },
  { key: "pharmacies", route: `${BASE_TERRITORIALE}/social` },
  { key: "education", route: `${BASE_TERRITORIALE}/social` },
];

// Phrase simple sur le découpage administratif
const DECOUPAGE: Record<string, (r: string, d: number, c: number) => string> = {
  fr: (r, d, c) => `${r} compte ${d} districts et ${c} communes.`,
  en: (r, d, c) => `${r} has ${d} districts and ${c} communes.`,
  de: (r, d, c) => `${r} hat ${d} Distrikte und ${c} Gemeinden.`,
};

/* ----- Détail de la région (dans le panneau) : chiffres, population, description ----- */

const WIKI_DOMAINE: Record<string, string> = { fr: "fr", en: "en", de: "de", mg: "mg" };
const INFO_LABEL: Record<string, string> = { fr: "Informations", en: "Information", de: "Informationen", mg: "Vaovao" };
type WikiPage = { title: string; extract?: string };

/* ===================== PAUVRETÉ ET CROISSANCE (INSTAT) ===================== */

type Couche = "aucune" | "pauvrete" | "croissance";
type EntreePauvrete = {
  nom: string;
  pauvrete: number | null;
  urbain: number | null;
  rural: number | null;
  rang: number | null;
  egalite: boolean;
  croissance: number | null;
};
type DonneesPauvrete = { moyenneNationale: number; nbRangs: number; regions: EntreePauvrete[] };
type IndexPauvrete = { index: Map<string, EntreePauvrete>; liste: EntreePauvrete[]; moyenne: number; nbRangs: number };

/** Clé de jointure : sans accents, sans apostrophes, tirets ni espaces. « Atsimo-Atsinanana » = « Atsimo Atsinanana ». */
const cleRegion = (s: string) =>
  s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-zA-Z]/g, "").toLowerCase();

function indexerPauvrete(d: DonneesPauvrete): IndexPauvrete {
  const index = new Map<string, EntreePauvrete>();
  d.regions.forEach((r) => index.set(cleRegion(r.nom), r));
  const liste = d.regions.filter((r) => r.pauvrete != null).sort((a, b) => (b.pauvrete ?? 0) - (a.pauvrete ?? 0));
  return { index, liste, moyenne: d.moyenneNationale, nbRangs: d.nbRangs };
}

const PALETTE: Record<Exclude<Couche, "aucune">, { seuils: number[]; couleurs: string[]; unite: string; titre: string }> = {
  pauvrete: {
    seuils: [60, 75, 85, 92],
    couleurs: ["#fde68a", "#fdba74", "#f97316", "#dc2626", "#7f1d1d"],
    unite: "% de pauvres",
    titre: "Taux de pauvreté (EPM 2021-2022)",
  },
  croissance: {
    seuils: [2.5, 3, 3.5, 4],
    couleurs: ["#e0f2fe", "#7dd3fc", "#38bdf8", "#0284c7", "#075985"],
    unite: "% par an",
    titre: "Croissance démographique (TCAM 1993-2018)",
  },
};

/** Couleur d'une région selon la couche choisie ; gris si la donnée manque. */
function couleurCouche(couche: Couche, e: EntreePauvrete | undefined): string | null {
  if (couche === "aucune") return null;
  const valeur = !e ? null : couche === "pauvrete" ? e.pauvrete : e.croissance;
  if (valeur == null) return "#9ca3af";
  const p = PALETTE[couche];
  const k = p.seuils.findIndex((s) => valeur < s);
  return p.couleurs[k === -1 ? p.seuils.length : k];
}

function LegendeCouche({ couche }: { couche: Exclude<Couche, "aucune"> }) {
  const p = PALETTE[couche];
  const libelles = [`< ${p.seuils[0]}`, ...p.seuils.slice(1).map((s, i) => `${p.seuils[i]}–${s}`), `≥ ${p.seuils[p.seuils.length - 1]}`];
  return (
    <div className="legende-couche" aria-label={p.titre}>
      <strong>{p.titre}</strong>
      <div className="legende-barre">
        {p.couleurs.map((c, i) => <i key={i} style={{ background: c }} title={libelles[i]} />)}
      </div>
      <div className="legende-labels">
        <span>{libelles[0]}</span>
        <span>{libelles[libelles.length - 1]}</span>
      </div>
      <span className="legende-unite">{p.unite} · gris : non disponible</span>
    </div>
  );
}

/** Liste des régions classées par taux de pauvreté, affichée quand aucune région n'est choisie. */
function ClassementPauvrete({ data, onSelect }: { data: IndexPauvrete | null; onSelect: (nom: string) => void }) {
  if (!data) return <p className="muted">Données de pauvreté en cours de chargement…</p>;
  const max = Math.max(...data.liste.map((e) => e.pauvrete ?? 0), 1);
  return (
    <>
      <h3>Pauvreté par région</h3>
      <p className="decoupage">
        Environ {Math.round(data.moyenne)} % de la population vit sous le seuil de pauvreté à l'échelle nationale
        (moyenne pondérée par la population, EPM 2021-2022).
      </p>
      <ol className="classement">
        {data.liste.map((e) => (
          <li key={e.nom}>
            <button type="button" onClick={() => onSelect(e.nom)}>
              <span className="classement-nom">{e.rang}. {e.nom}</span>
              <span className="classement-barre"><i style={{ width: `${((e.pauvrete ?? 0) / max) * 100}%` }} /></span>
              <b>{e.pauvrete?.toLocaleString("fr-FR")} %</b>
            </button>
          </li>
        ))}
      </ol>
      <p className="muted">Les rangs « ex æquo » partagent le même numéro. Les régions sans donnée ne sont pas classées.</p>
    </>
  );
}

const COUCHES: { key: Couche; label: string }[] = [
  { key: "aucune", label: "Aucune" },
  { key: "pauvrete", label: "Pauvreté" },
  { key: "croissance", label: "Croissance" },
];

const UNITE_SOUS: Record<string, string> = {
  region: "région",
  district: "district",
  commune: "commune",
  fokontany: "Fokontany",
};

/** Phrase sur la population : total RGPH3 2018 et moyenne par sous-division. */
function phrasePopulation(region: string, s: Stat | null): string | null {
  if (!s) return null;
  const total = Math.round(s.total).toLocaleString("fr-FR");
  if (s.moySous == null) {
    return `${region} compte ${total} habitants d'après le recensement RGPH3 de 2018.`;
  }
  const moyenne = Math.round(s.moySous).toLocaleString("fr-FR");
  return `${region} compte ${total} habitants d'après le recensement RGPH3 de 2018, soit en moyenne ${moyenne} habitants par ${UNITE_SOUS[s.sous] ?? "district"}.`;
}

function RegionDetail({ region, lang, ui, pauvrete }: { region: string; lang: string; ui: { source: string }; pauvrete: IndexPauvrete | null }) {
  const pv = pauvrete?.index.get(cleRegion(region));
  const [stats, setStats] = useState<Stats | null>(null);
  const [desc, setDesc] = useState<string | null>(null);
  const [etatDesc, setEtatDesc] = useState<"chargement" | "ok" | "erreur">("chargement");
  // Population RGPH3 : même hook et même bandeau que le panneau Social
  const pop = usePopulation({ region, district: null, commune: null });
  const T = STAT_LABELS[lang] ?? STAT_LABELS.fr;

  // Chiffres clés
  useEffect(() => {
    let annule = false;
    setStats(null);
    calculerStats(region).then((s) => {
      if (!annule) setStats(s);
    });
    return () => {
      annule = true;
    };
  }, [region]);

  // Description de la région (Wikipédia)
  useEffect(() => {
    let annule = false;
    setEtatDesc("chargement");
    setDesc(null);
    const params = new URLSearchParams({
      action: "query",
      generator: "search",
      gsrsearch: `${region} région Madagascar`,
      gsrlimit: "1",
      prop: "extracts",
      exintro: "1",
      explaintext: "1",
      exsentences: "6",
      format: "json",
      origin: "*",
    });
    const domaine = WIKI_DOMAINE[lang] ?? "fr";
    fetch(`https://${domaine}.wikipedia.org/w/api.php?${params}`)
      .then((r) => {
        if (!r.ok) throw new Error("réponse invalide");
        return r.json();
      })
      .then((data) => {
        if (annule) return;
        const trouvee = Object.values(data?.query?.pages ?? {})[0] as WikiPage | undefined;
        if (!trouvee?.extract) throw new Error("article introuvable");
        setDesc(trouvee.extract);
        setEtatDesc("ok");
      })
      .catch(() => {
        if (!annule) setEtatDesc("erreur");
      });
    return () => {
      annule = true;
    };
  }, [region, lang]);

  const phrase = stats && stats.districts !== null && stats.communes !== null
    ? (DECOUPAGE[lang] ?? DECOUPAGE.fr)(region, stats.districts, stats.communes)
    : null;

  return (
    <>
      <h2>{region}</h2>
      {phrase && <p className="decoupage">{phrase}</p>}
      {pop.chargement && <p className="muted">…</p>}
      {pop.erreur && <p className="muted">Population indisponible pour le moment.</p>}
      {phrasePopulation(region, pop.stat) && <p className="decoupage">{phrasePopulation(region, pop.stat)}</p>}
      {pv && pv.pauvrete != null && pauvrete && (
        <p className="decoupage">
          {region} se situe au {pv.rang}{pv.rang === 1 ? "er" : "e"} rang{pv.egalite ? " (ex æquo)" : ""} sur {pauvrete.nbRangs} régions
          pour la pauvreté : {pv.pauvrete.toLocaleString("fr-FR")} % de sa population vit sous le seuil de pauvreté,
          contre {Math.round(pauvrete.moyenne)} % en moyenne nationale (EPM 2021-2022).
        </p>
      )}
      {pv && (
        <div className="region-stats-grid region-stats-2">
          <div className="region-stat">
            <span>Taux de pauvreté</span>
            <b>{pv.pauvrete != null ? `${pv.pauvrete.toLocaleString("fr-FR")} %` : "Non disponible"}</b>
            <small className="src-texte">EPM 2021-2022</small>
          </div>
          <div className="region-stat">
            <span>Croissance démographique</span>
            <b>{pv.croissance != null ? `${pv.croissance.toLocaleString("fr-FR")} %/an` : "Non disponible"}</b>
            <small className="src-texte">TCAM 1993-2018</small>
          </div>
        </div>
      )}

      <h3>{T.titre}</h3>
      {!stats && <p className="muted">…</p>}
      {stats && (
        <div className="region-stats-grid">
          {CARTES.map(({ key, route }) => {
            const valeur = stats[key];
            const label = T[key];
            return (
              <Link
                key={key}
                to={route}
                state={{ region }}
                className={`region-stat${valeur === null ? " region-stat-na" : ""}`}
                aria-label={`${label} : ${ui.source}`}
              >
                <span>{label}</span>
                <b>{valeur === null ? T.na : valeur.toLocaleString("fr-FR")}</b>
                <small>{ui.source} <ArrowUpRight aria-hidden="true" /></small>
              </Link>
            );
          })}
        </div>
      )}

      <h3>{INFO_LABEL[lang] ?? INFO_LABEL.fr}</h3>
      {etatDesc === "chargement" && <p className="muted">…</p>}
      {etatDesc === "erreur" && <p className="muted">Informations indisponibles pour le moment.</p>}
      {etatDesc === "ok" && desc && <p>{desc}</p>}
    </>
  );
}

/* ===================== CARTE ===================== */

const BASEMAPS = {
  topo: `https://server.arcgisonline.com/ArcGIS/rest/services/World_Topo_Map/MapServer/tile/{z}/{y}/{x}`,
  sat: `https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}`,
};
const ATTRIBUTIONS: Record<keyof typeof BASEMAPS, string> = {
  topo: "Tiles © Esri",
  sat: "Tiles © Esri",
};

const MADAGASCAR: L.LatLngBoundsLiteral = [[-25.9, 43.0], [-11.8, 50.7]];

// Marges pour que l'île reste visible entre le menu (gauche) et le panneau (droite)
const fitOptions = (): L.FitBoundsOptions => {
  const w = window.innerWidth;
  if (w <= 1100) return { padding: [10, 10] };
  // Même largeur que --texte dans Home.css
  const texte = Math.min(600, Math.max(460, w * 0.38));
  return { paddingTopLeft: [300 + texte + 60, 80], paddingBottomRight: [20, 90] };
};

type Fond = keyof typeof BASEMAPS;

type MapProps = {
  region: string | null;
  recadrage: number;
  onSelect: (name: string) => void;
  onNames: (names: string[]) => void;
  basemap: Fond;
  dark: boolean;
  coordsRef: RefObject<HTMLOutputElement>;
  couche: Couche;
  pauvrete: IndexPauvrete | null;
};

function MadagascarMap({ region, recadrage, onSelect, onNames, basemap, dark, coordsRef, couche, pauvrete }: MapProps) {
  const elRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const tileRef = useRef<L.TileLayer | null>(null);
  const layersRef = useRef(new Map<string, L.Polygon>());
  const regionRef = useRef(region);
  const labelRef = useRef<L.Tooltip | null>(null);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState<string | null>(null);
  regionRef.current = region;
  const darkRef = useRef(dark);
  darkRef.current = dark;

  const coucheRef = useRef(couche);
  coucheRef.current = couche;
  const pauvreteRef = useRef(pauvrete);
  pauvreteRef.current = pauvrete;

  const styleFor = (name: string): L.PathOptions => {
    const selected = name === regionRef.current;
    const couleur = couleurCouche(coucheRef.current, pauvreteRef.current?.index.get(cleRegion(name)));
    const fill = couleur ?? (darkRef.current ? "#60a5fa" : "#2563eb");
    return {
      color: selected ? "#e8a317" : "#ffffff",
      weight: selected ? 3 : 1,
      fillColor: selected ? "#e8a317" : fill,
      fillOpacity: selected ? 0.5 : couleur ? 0.75 : 0.2,
    };
  };

  useEffect(() => {
    const el = elRef.current;
    if (!el) return;
    const map = L.map(el, { zoomControl: false, minZoom: 5, maxZoom: 12, zoomSnap: 0.25 });
    map.fitBounds(MADAGASCAR, fitOptions());
    L.control.zoom({ position: "bottomright" }).addTo(map);
    L.control.scale({ position: "bottomleft", imperial: false }).addTo(map);
    mapRef.current = map;

    map.on("mousemove", ({ latlng }) => {
      if (coordsRef.current) {
        coordsRef.current.textContent = `Lat ${latlng.lat.toFixed(4)}°  Lon ${latlng.lng.toFixed(4)}°`;
      }
    });

    const ro = new ResizeObserver(() => map.invalidateSize());
    ro.observe(el);
    let cancelled = false;

    fetch(REGION_GEOJSON)
      .then((r) => {
        if (!r.ok) throw new Error(`fichier introuvable (HTTP ${r.status})`);
        return r.json();
      })
      .then((data) => {
        if (cancelled) return;
        const features = ((data.features || []) as Feature[]).filter((f) => isRegion(f.properties ?? {}));
        if (!features.length) throw new Error("aucune région après le filtre (vérifiez admin_type)");
        L.geoJSON(features, {
          style: (f) => styleFor(regionName(f)),
          onEachFeature: (f, couche) => {
            const layer = couche as L.Polygon;
            const name = regionName(f);
            layersRef.current.set(name, layer);
            layer.bindTooltip(name, { sticky: true, className: "region-tip" });
            layer.on({
              mouseover: () => layer.setStyle({ fillOpacity: 0.55 }),
              mouseout: () => layer.setStyle(styleFor(name)),
              click: () => onSelect(name),
            });
          },
        }).addTo(map);
        onNames([...layersRef.current.keys()].sort((a, b) => a.localeCompare(b, "fr")));
        setReady(true);
      })
      .catch((err: Error) => !cancelled && setError(err.message));

    return () => {
      cancelled = true;
      ro.disconnect();
      map.remove();
      mapRef.current = null;
      tileRef.current = null;
      layersRef.current.clear();
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    tileRef.current?.remove();
    tileRef.current = L.tileLayer(BASEMAPS[basemap], { attribution: ATTRIBUTIONS[basemap], maxZoom: 18 }).addTo(map);
  }, [basemap]);

  useEffect(() => {
    layersRef.current.forEach((layer, name) => layer.setStyle(styleFor(name)));
  }, [couche, pauvrete, dark]);

  useEffect(() => {
    const map = mapRef.current;
    if (!ready || !map) return;
    layersRef.current.forEach((layer, name) => layer.setStyle(styleFor(name)));
    const selected = region ? layersRef.current.get(region) : undefined;
    // Nom de la région choisie, affiché en permanence sur la carte
    labelRef.current?.remove();
    labelRef.current = selected && region
      ? L.tooltip({ permanent: true, direction: "center", className: "region-label" })
          .setLatLng(selected.getBounds().getCenter())
          .setContent(region)
          .addTo(map)
      : null;
    map.fitBounds(selected ? selected.getBounds() : MADAGASCAR, { ...fitOptions(), maxZoom: 8 });
  }, [region, ready, dark, recadrage]);

  return (
    <>
      <div ref={elRef} className="map-el" role="region" aria-label="Carte de Madagascar" />
      {error && <div className="map-error" role="alert">Carte des régions indisponible : {error}.</div>}
    </>
  );
}

/* ===================== PAGE D'ACCUEIL ===================== */

export default function Home() {
  const { lang, setLang } = useLanguage();
  const t = text[lang as keyof typeof text];
  const ui = UI[lang as keyof typeof UI] ?? UI.fr;
  const { theme } = useTheme();
  const dark = theme === "dark";
  const navigate = useNavigate();
  const coordsRef = useRef<HTMLOutputElement>(null);
  const [pauvrete, setPauvrete] = useState<IndexPauvrete | null>(null);
  const [couche, setCouche] = useState<Couche>("aucune");
  useEffect(() => {
    fetch("/data/pauvrete_regions.json")
      .then((r) => (r.ok ? r.json() : null))
      .then((j: DonneesPauvrete | null) => { if (j) setPauvrete(indexerPauvrete(j)); })
      .catch(() => setPauvrete(null));
  }, []);
  const [region, setRegion] = useState<string | null>(lireRegion);
  useEffect(() => {
    memoriserRegion(region);
  }, [region]);
  const [names, setNames] = useState<string[]>([]);
  const [recadrage, setRecadrage] = useState(0);
  const [basemap, setBasemap] = useState<Fond>(dark ? "sat" : "topo");
  const contenu = contenuPour(t, region, lang);

  // Retour à Madagascar entier, même après un zoom manuel
  const reinitialiser = () => {
    setRegion(null);
    setRecadrage((n) => n + 1);
  };

  // Le fond suit le thème : clair = topographie, sombre = satellite
  useEffect(() => {
    setBasemap(dark ? "sat" : "topo");
  }, [dark]);

  // La région choisie accompagne chaque module ouvert
  const open = (key: string) => {
    const module = key in ROUTES ? key : "paddi";
    navigate(ROUTES[module], { state: region ? { module, region } : { module } });
  };

  const modules = [
    { key: "environnement", Icon: Leaf, label: t.env, color: "#3f9b63" },
    { key: "societe", Icon: HeartHandshake, label: t.soc, color: "#c0568a" },
    { key: "economie", Icon: Wallet, label: t.eco, color: "#c98d12" },
    { key: "cadre", Icon: Landmark, label: t.cadre, color: "#7c67c7" },
    { key: "projets", Icon: Rocket, label: t.projet, color: "#1b9aa6" },
  ];

  return (
    <div className={`home ${dark ? "dark" : ""}`}>
      <header className="topbar glass">
        <img className="logo" src={dark ? "/logo-paddi-sombre.svg" : "/logo-paddi.svg"} alt="SI.DDI" />
        <h1>{t.title1} {t.title2}</h1>
        <div className="actions">
          <ThemeToggle compact />
          <div className="segmented lang" role="group" aria-label="Langue">
            {LANGS.map((code) => (
              <button key={code} type="button" aria-pressed={lang === code} onClick={() => setLang(code)}>
                {code.toUpperCase()}
              </button>
            ))}
          </div>
        </div>
      </header>

      <nav className="rail glass" aria-label={ui.modules}>
        <h2>{ui.modules}</h2>
        <div className="modules">
          {modules.map(({ key, Icon, label, color }) => (
            <button key={key} type="button" className="module" style={{ "--c": color } as CSSProperties} onClick={() => open(key)}>
              <Icon aria-hidden="true" />
              <span>{label}</span>
            </button>
          ))}
        </div>
        <button type="button" className="primary rail-foot" onClick={() => open("paddi")}>
          <LayoutDashboard aria-hidden="true" />{region ? `${ui.dash} ${region}` : "PADDI"}
        </button>
      </nav>

      <footer className="footer glass">
        <div className="f-left">
        <button type="button" className="ghost" onClick={() => open("guide")}><BookOpen aria-hidden="true" />{t.guide}</button>
        <button type="button" className="ghost" onClick={() => open("contact")}><Phone aria-hidden="true" />{t.contact}</button>
        </div>
        <div className="f-spacer" aria-hidden="true" />
        <div className="f-map">
          <span aria-hidden="true" />
          <div className="toolbar">
        <label>
          {ui.area}
          <select value={region ?? ""} onChange={(e) => setRegion(e.target.value || null)}>
            <option value="">{ui.all}</option>
            {names.map((n) => <option key={n}>{n}</option>)}
          </select>
        </label>
        <button type="button" className="reset" onClick={reinitialiser}>
          <RotateCcw aria-hidden="true" />{ui.reset}
        </button>
        <div className="segmented" role="group">
          {(Object.keys(BASEMAPS) as Fond[]).map((key) => (
            <button key={key} type="button" aria-pressed={basemap === key} onClick={() => setBasemap(key)}>
              {ui[key]}
            </button>
          ))}
        </div>
          <div className="segmented" role="group" aria-label="Couche de couleur">
            {COUCHES.map((c) => (
              <button key={c.key} type="button" aria-pressed={couche === c.key} onClick={() => setCouche(c.key)}>
                {c.label}
              </button>
            ))}
          </div>
          </div>
          <output ref={coordsRef} className="coords" />
        </div>
      </footer>

      <div className={`map-wrap ${basemap}`}>
        {couche !== "aucune" && <LegendeCouche couche={couche} />}
        <MadagascarMap region={region} recadrage={recadrage} onSelect={setRegion} onNames={setNames} basemap={basemap} dark={dark} coordsRef={coordsRef} couche={couche} pauvrete={pauvrete} />
      </div>

      <aside className="panel glass">
        <div className="panel-body">
          {region ? (
            <>
              {REGIONS[region]?.[lang] && (
                <article>
                  <h3>{contenu.titre}</h3>
                  {contenu.blocs.map((bloc, i) =>
                    Array.isArray(bloc)
                      ? <ul key={i}>{bloc.map((item) => <li key={item}>{item}</li>)}</ul>
                      : <p key={i}>{bloc}</p>
                  )}
                  <p className="closing">{contenu.conclusion}</p>
                </article>
              )}
              <RegionDetail key={region} region={region} lang={lang} ui={ui} pauvrete={pauvrete} />
            </>
          ) : (
            <article>
              <h2>Madagascar</h2>
              <p className="muted">{ui.hint}</p>
              {contenu.blocs.map((bloc, i) =>
                Array.isArray(bloc)
                  ? <ul key={i}>{bloc.map((item) => <li key={item}>{item}</li>)}</ul>
                  : <p key={i}>{bloc}</p>
              )}
              <p className="closing">{contenu.conclusion}</p>
              <ClassementPauvrete data={pauvrete} onSelect={setRegion} />
            </article>
          )}
        </div>
      </aside>
    </div>
  );
}
