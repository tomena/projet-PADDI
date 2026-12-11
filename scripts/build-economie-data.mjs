#!/usr/bin/env node
/**
 * build-economie-data.mjs — construit les données de la page Économie.
 *
 * Produit :
 *   - Base_Economie.geojson : points économiques (OpenStreetMap, via Overpass)
 *   - Prix_Marches.json     : prix mensuels moyens par produit et par commune (CSV du PAM)
 *
 * Les points sont rattachés à région / district / commune par géolocalisation
 * (même découpage que la carte), pour que filtres et carte restent cohérents.
 *
 * Usage (Node 18+, aucune dépendance) :
 *   node build-economie-data.mjs [dossier_sortie] [limites_locales] [csv_pam]
 *
 *   dossier_sortie  : défaut ./public/data
 *   limites_locales : défaut ./public/data/24_Region_114_district_Mada.geojson
 *   csv_pam         : facultatif, CSV téléchargé depuis HDX (voir README ci-dessous)
 *
 * Le CSV PAM n'est pas téléchargé par le script : récupérez-le sur
 *   https://data.humdata.org/dataset/wfp-food-prices-for-madagascar
 * puis passez son chemin en troisième argument.
 */

import { readFile, writeFile, mkdir } from "node:fs/promises";
import { join } from "node:path";

const OUT = process.argv[2] ?? "./public/data";
const LIMITES = process.argv[3] ?? "./public/data/24_Region_114_district_Mada.geojson";
const CSV_PAM = process.argv[4] ?? null;

// Même dépôt et même version que votre application. Le miroir media.githubusercontent.com
// télécharge le vrai fichier (Git LFS) ; les autres miroirs servent de secours.
const REV = "9469f09";
const GH = "wmgeolab/geoBoundaries";
const FICHIER_COMMUNES = "releaseData/gbOpen/MDG/ADM3/geoBoundaries-MDG-ADM3_simplified.geojson";
const URLS_COMMUNES = [
  `https://media.githubusercontent.com/media/${GH}/${REV}/${FICHIER_COMMUNES}`,
  `https://cdn.jsdelivr.net/gh/${GH}@${REV}/${FICHIER_COMMUNES}`,
  `https://raw.githubusercontent.com/${GH}/${REV}/${FICHIER_COMMUNES}`,
];
const SERVEURS_OVERPASS = [
  "https://overpass-api.de/api/interpreter",
  "https://overpass.kumi.systems/api/interpreter",
  "https://maps.mail.ru/osm/tools/overpass/api/interpreter",
];
const AUJOURDHUI = new Date().toISOString().slice(0, 10);

/* ===================== GÉOMÉTRIE ===================== */

const polygonesDe = (f) =>
  f.geometry.type === "Polygon" ? [f.geometry.coordinates] : f.geometry.type === "MultiPolygon" ? f.geometry.coordinates : [];

function dansAnneau(x, y, anneau) {
  let dedans = false;
  for (let i = 0, j = anneau.length - 1; i < anneau.length; j = i++) {
    const [xi, yi] = anneau[i], [xj, yj] = anneau[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) dedans = !dedans;
  }
  return dedans;
}

function preparer(f, nom) {
  const bb = { minX: 180, minY: 90, maxX: -180, maxY: -90 };
  for (const poly of polygonesDe(f))
    for (const [x, y] of poly[0]) {
      bb.minX = Math.min(bb.minX, x); bb.minY = Math.min(bb.minY, y);
      bb.maxX = Math.max(bb.maxX, x); bb.maxY = Math.max(bb.maxY, y);
    }
  return { f, bb, nom };
}

function trouver(zones, lon, lat) {
  for (const z of zones) {
    const { bb } = z;
    if (lon < bb.minX || lon > bb.maxX || lat < bb.minY || lat > bb.maxY) continue;
    for (const poly of polygonesDe(z.f))
      if (dansAnneau(lon, lat, poly[0])) return z.nom;
  }
  return null;
}

/* ===================== TÉLÉCHARGEMENT ===================== */

/** Télécharge un GeoJSON et vérifie qu'il s'agit de JSON (pas d'un pointeur LFS ni d'une page HTML). */
async function telechargerGeoJSON(url) {
  const resp = await fetch(url);
  if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
  const texte = await resp.text();
  if (!texte.trimStart().startsWith("{")) throw new Error("réponse qui n'est pas du JSON (fichier LFS ou page HTML)");
  return JSON.parse(texte);
}

/** Essaie chaque miroir jusqu'à en trouver un qui fonctionne. */
async function telechargerAvecSecours(urls, nom) {
  const erreurs = [];
  for (const url of urls) {
    try {
      const json = await telechargerGeoJSON(url);
      console.info(`[${nom}] téléchargé depuis ${new URL(url).hostname}`);
      return json;
    } catch (e) {
      erreurs.push(`${new URL(url).hostname} : ${e.message}`);
    }
  }
  throw new Error(`${nom} introuvable. ${erreurs.join(" | ")}`);
}

/* ===================== LIMITES ===================== */

const nomDe = (p = {}) => {
  const candidats = [p.name, p.shapeName, p.nom, p.adm3_fr, p.adm2_fr, p.adm1_fr];
  const v = candidats.find((x) => typeof x === "string" && x.trim());
  return v ? v.trim() : null;
};

async function chargerLimites() {
  const json = JSON.parse(await readFile(LIMITES, "utf8"));
  const feats = json.features.filter((f) => f.geometry && /Polygon/.test(f.geometry.type));
  const regions = feats.filter((f) => String(f.properties?.admin_leve ?? "") === "4").map((f) => preparer(f, nomDe(f.properties)));
  const districts = feats.filter((f) => String(f.properties?.admin_leve ?? "") === "6").map((f) => preparer(f, nomDe(f.properties)));
  console.info(`[limites] ${regions.length} régions, ${districts.length} districts`);

  const communesJson = await telechargerAvecSecours(URLS_COMMUNES, "communes");
  const communes = communesJson.features
    .filter((f) => f.geometry && /Polygon/.test(f.geometry.type))
    .map((f) => preparer(f, nomDe(f.properties)));
  console.info(`[limites] ${communes.length} communes`);

  return { regions, districts, communes };
}

/** Rattache un point aux noms région / district / commune. */
function rattacher(lon, lat, L) {
  return {
    region: trouver(L.regions, lon, lat),
    district: trouver(L.districts, lon, lat),
    commune: trouver(L.communes, lon, lat),
  };
}

/* ===================== OPENSTREETMAP ===================== */

// Types de points : chaque type correspond à une couche de la page Économie.
// Boîte englobant Madagascar (plus léger que la recherche du pays).
const BBOX = "-25.9,43.0,-11.8,50.7";

// Une requête par type d'objet : les serveurs publics refusent les grosses requêtes.
const FILTRES = [
  '["shop"]',
  '["craft"]',
  '["amenity"~"^(bank|microfinance)$"]',
  '["amenity"="marketplace"]',
  '["office"="cooperative"]',
  '["building"="warehouse"]',
  '["industrial"]',
];
// La zone est découpée en quatre morceaux : des requêtes plus petites passent mieux sur les serveurs publics.
const TUILES = [
  "-25.9,43.0,-18.85,47.0",
  "-25.9,47.0,-18.85,50.7",
  "-18.85,43.0,-11.8,47.0",
  "-18.85,47.0,-11.8,50.7",
];
const requeteFiltre = (filtre, bbox) => `[out:json][timeout:180];(nwr${filtre}(${bbox}););out center tags;`;

const pause = (ms) => new Promise((r) => setTimeout(r, ms));

/** Essaie plusieurs serveurs Overpass. Chaque réponse doit contenir une liste `elements`. */
async function requeteOverpass(requete) {
  const erreurs = [];
  for (const url of SERVEURS_OVERPASS) {
    try {
      const resp = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: "data=" + encodeURIComponent(requete),
      });
      const texte = await resp.text();
      if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
      const json = JSON.parse(texte);
      if (!Array.isArray(json.elements)) {
        throw new Error(json.remark ? `message du serveur : ${json.remark}` : "réponse sans liste d'éléments");
      }
      console.info(`[osm] réponse de ${new URL(url).hostname} : ${json.elements.length} éléments`);
      return json.elements;
    } catch (e) {
      erreurs.push(`${new URL(url).hostname} : ${e.message}`);
      console.warn(`[osm] échec ${new URL(url).hostname} : ${e.message}`);
    }
  }
  throw new Error(`Overpass indisponible. ${erreurs.join(" | ")}`);
}

function typeOSM(tags) {
  if (tags.amenity === "marketplace") return "marche_communal";
  if (tags.amenity === "bank" || tags.amenity === "microfinance") return "finance";
  if (tags.office === "cooperative") return "cooperative";
  if (tags.craft) return "artisan";
  if (tags.building === "warehouse") return "entrepot";
  if (tags.industrial) return "transformation";
  if (tags.shop) return "commerce";
  return null;
}

async function recupererOSM(L) {
  const brut = [];
  for (const [filtre, bbox] of FILTRES.flatMap((f) => TUILES.map((t) => [f, t]))) {
    console.info(`[osm] requête ${filtre} (zone ${bbox})…`);
    const MAX_ESSAIS = 8;
    for (let essai = 1; essai <= MAX_ESSAIS; essai++) {
      try {
        brut.push(...(await requeteOverpass(requeteFiltre(filtre, bbox))));
        break;
      } catch (e) {
        if (essai === MAX_ESSAIS) {
          console.warn(`[osm] ${filtre} abandonné après ${MAX_ESSAIS} essais : les autres catégories sont conservées`);
          break;
        }
        console.warn(`[osm] nouvel essai dans 120 s (essai ${essai + 1}/${MAX_ESSAIS})`);
        await pause(120000);
      }
    }
    await pause(15000); // pause entre deux requêtes pour ménager les serveurs
  }

  // Un même objet peut appartenir à plusieurs filtres : on le garde une seule fois.
  const elements = [...new Map(brut.map((el) => [`${el.type}${el.id}`, el])).values()];

  const features = [];
  for (const el of elements) {
    const tags = el.tags ?? {};
    const type = typeOSM(tags);
    const lon = el.lon ?? el.center?.lon;
    const lat = el.lat ?? el.center?.lat;
    if (!type || !Number.isFinite(lon) || !Number.isFinite(lat)) continue;
    const geo = rattacher(lon, lat, L);
    features.push({
      type: "Feature",
      geometry: { type: "Point", coordinates: [lon, lat] },
      properties: {
        id: `osm-${el.type}-${el.id}`,
        type,
        nom: tags["name:fr"] ?? tags.name ?? null,
        activite: tags.shop ?? tags.craft ?? tags.amenity ?? tags.office ?? tags.building ?? tags.industrial ?? null,
        region: geo.region,
        district: geo.district,
        commune: geo.commune,
        source: "OpenStreetMap",
        date: AUJOURDHUI,
      },
    });
  }
  console.info(`[osm] ${features.length} points retenus sur ${elements.length} éléments`);
  return features;
}

/* ===================== CSV PAM ===================== */

/** Lecteur CSV minimal (guillemets gérés). */
function parserCSV(texte) {
  const lignes = [];
  let ligne = [], champ = "", guillemets = false;
  for (let i = 0; i < texte.length; i++) {
    const c = texte[i];
    if (guillemets) {
      if (c === '"' && texte[i + 1] === '"') { champ += '"'; i++; }
      else if (c === '"') guillemets = false;
      else champ += c;
    } else if (c === '"') guillemets = true;
    else if (c === ",") { ligne.push(champ); champ = ""; }
    else if (c === "\n") { ligne.push(champ); lignes.push(ligne); ligne = []; champ = ""; }
    else if (c !== "\r") champ += c;
  }
  if (champ || ligne.length) { ligne.push(champ); lignes.push(ligne); }
  return lignes;
}

async function traiterPAM(chemin, L) {
  const lignes = parserCSV(await readFile(chemin, "utf8"));
  const entetes = lignes[0].map((h) => h.trim().toLowerCase());
  const col = (...noms) => noms.map((n) => entetes.indexOf(n)).find((i) => i >= 0) ?? -1;

  const iDate = col("date"), iProd = col("commodity"), iUnit = col("unit"), iPrix = col("price"),
    iLat = col("latitude"), iLon = col("longitude"), iR = col("admin1"), iD = col("admin2"), iType = col("pricetype");
  if ([iDate, iProd, iPrix].includes(-1)) throw new Error("CSV PAM : colonnes date, commodity ou price introuvables");

  // Une ligne HXL (commençant par #) peut suivre les en-têtes : on l'ignore.
  const donnees = lignes.slice(1).filter((l) => l.length > 1 && !String(l[0]).startsWith("#"));

  // Moyenne mensuelle par produit et par commune (ou district / région à défaut).
  const groupes = new Map();
  let sansLieu = 0;
  for (const l of donnees) {
    if (iType >= 0 && l[iType] && !/retail|producer/i.test(l[iType])) continue;
    const prix = Number(l[iPrix]);
    if (!Number.isFinite(prix)) continue;
    const mois = String(l[iDate]).slice(0, 7);
    const lat = Number(l[iLat]), lon = Number(l[iLon]);
    let geo = Number.isFinite(lat) && Number.isFinite(lon) ? rattacher(lon, lat, L) : {};
    if (!geo.region && iR >= 0) geo.region = l[iR] || null;
    if (!geo.district && iD >= 0) geo.district = l[iD] || null;
    if (!geo.region) { sansLieu++; continue; }

    const produit = l[iProd];
    const unite = iUnit >= 0 ? l[iUnit] : null;
    const cle = [produit, unite, mois, geo.region, geo.district, geo.commune].join("|");
    if (!groupes.has(cle)) groupes.set(cle, { produit, unite, mois, region: geo.region, district: geo.district, commune: geo.commune ?? null, somme: 0, n: 0 });
    const g = groupes.get(cle);
    g.somme += prix; g.n++;
  }

  const lignesPrix = [...groupes.values()].map((g) => ({
    produit: g.produit,
    unite: g.unite,
    date: g.mois,
    prix: Math.round((g.somme / g.n) * 100) / 100,
    region: g.region,
    district: g.district,
    commune: g.commune,
    source: "PAM (WFP) – HDX",
  }));
  console.info(`[pam] ${lignesPrix.length} lignes mensuelles agrégées (${sansLieu} lignes sans lieu ignorées)`);
  return lignesPrix;
}

/* ===================== PROGRAMME ===================== */

async function main() {
  await mkdir(OUT, { recursive: true });
  const L = await chargerLimites();

  const features = await recupererOSM(L);
  const geojson = { type: "FeatureCollection", features };
  await writeFile(join(OUT, "Base_Economie.geojson"), JSON.stringify(geojson));
  console.info(`[écrit] ${join(OUT, "Base_Economie.geojson")}`);

  if (CSV_PAM) {
    const prix = await traiterPAM(CSV_PAM, L);
    await writeFile(join(OUT, "Prix_Marches.json"), JSON.stringify(prix));
    console.info(`[écrit] ${join(OUT, "Prix_Marches.json")}`);
  } else {
    console.info("[pam] aucun CSV fourni : Prix_Marches.json non généré");
  }

  const sansRegion = features.filter((f) => !f.properties.region).length;
  console.info(`[contrôle] points hors région connue : ${sansRegion} / ${features.length}`);
}

main().catch((e) => {
  console.error("Échec :", e.message);
  process.exit(1);
});
