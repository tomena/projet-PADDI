import React, { useEffect, useMemo, useState } from "react";
import { MapContainer, TileLayer, ScaleControl, GeoJSON, CircleMarker, Popup, useMap, useMapEvents } from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import {
  BarChart, Bar, LineChart, Line, XAxis, YAxis, Tooltip, CartesianGrid, ResponsiveContainer,
} from "recharts";
import { Building2, Sprout, Factory, ShoppingBasket, RefreshCw } from "lucide-react";
import { useLanguage } from "../context/LanguageContext";

/* ================= TYPES ================= */

type Lang = "fr" | "en" | "mg" | "de";
type Txt = Record<string, string>;

/** Point GeoJSON issu de Base_Economie.geojson */
interface Feat {
  type: "Feature";
  geometry: { type: "Point"; coordinates: [number, number] };
  properties: Record<string, any>;
}

/** Ligne de Prix_Marches.json */
interface PrixRow {
  produit: string;
  unite?: string;
  date: string; // "AAAA-MM"
  prix: number | string;
  region?: string;
  district?: string;
  commune?: string;
  source?: string;
}

interface Layer { id: string; color: string }
type GroupKey = "activites" | "agriculture" | "marches" | "infra";
type BasemapKey = "topo" | "sat" | "osm";

/* ================= TRADUCTIONS ================= */
const T: Record<Lang, Txt> = {
  fr: {
    title: "ÉCONOMIE", region: "Région", district: "District", commune: "Commune", all: "Toutes",
    basemap: "Fond de carte", topo: "Topographie", sat: "Satellite", osm: "OpenStreetMap",
    kpiEnt: "Entreprises & établissements", kpiProd: "Producteurs agricoles", kpiMarch: "Marchés recensés", kpiFil: "Filières",
    unavailable: "Données indisponibles", notFilled: "Non renseigné", source: "Source", date: "Date",
    b1: "Activités économiques", b2: "Agriculture et filières", b3: "Marchés et commercialisation", b4: "Infrastructures économiques",
    entreprises: "Entreprises", commerces: "Commerces", artisans: "Artisans", coops: "Coopératives",
    surface: "Superficie (ha)", production: "Production (t)", pointsCollecte: "Points de collecte", produits: "Produits commercialisés",
    transfo: "Unités de transformation", entrepots: "Entrepôts / stockage", finances: "Institutions financières", logistique: "Infrastructures logistiques",
    listEtab: "Établissements recensés", layers: "Couches", chooseGroup: "Thème", noLayer: "Aucune couche active",
    g1: "Activités économiques", g2: "Agriculture et filières", g3: "Marchés et prix", g4: "Infrastructures économiques",
    l_entreprise: "Entreprises", l_commerce: "Commerces", l_artisan: "Artisans", l_cooperative: "Coopératives",
    l_producteur: "Producteurs agricoles", l_zone_production: "Zones de production", l_filiere: "Filières agricoles",
    l_marche_communal: "Marchés communaux", l_marche_regional: "Marchés régionaux", l_collecte: "Points de collecte",
    l_transformation: "Unités de transformation", l_entrepot: "Entrepôts et stockage", l_finance: "Institutions financières", l_logistique: "Infrastructures logistiques",
    c1: "Activités par district", c2: "Producteurs par filière", c3: "Production par filière", c4: "Évolution des prix", c5: "Infrastructures par district",
    selectProduct: "Produit", fiche: "Fiche", category: "Catégorie", mainActivity: "Activité principale",
    coords: "Coordonnées", clusterCount: "éléments à cet endroit", reset: "Réinitialiser",
  },
  en: {
    title: "ECONOMY", region: "Region", district: "District", commune: "Commune", all: "All",
    basemap: "Basemap", topo: "Topography", sat: "Satellite", osm: "OpenStreetMap",
    kpiEnt: "Businesses & establishments", kpiProd: "Agricultural producers", kpiMarch: "Markets recorded", kpiFil: "Value chains",
    unavailable: "Data unavailable", notFilled: "Not filled in", source: "Source", date: "Date",
    b1: "Economic activities", b2: "Agriculture and value chains", b3: "Markets and trade", b4: "Economic infrastructure",
    entreprises: "Businesses", commerces: "Shops", artisans: "Craftspeople", coops: "Cooperatives",
    surface: "Area (ha)", production: "Production (t)", pointsCollecte: "Collection points", produits: "Products traded",
    transfo: "Processing units", entrepots: "Warehouses / storage", finances: "Financial institutions", logistique: "Logistics infrastructure",
    listEtab: "Recorded establishments", layers: "Layers", chooseGroup: "Theme", noLayer: "No active layer",
    g1: "Economic activities", g2: "Agriculture and value chains", g3: "Markets and prices", g4: "Economic infrastructure",
    l_entreprise: "Businesses", l_commerce: "Shops", l_artisan: "Craftspeople", l_cooperative: "Cooperatives",
    l_producteur: "Agricultural producers", l_zone_production: "Production zones", l_filiere: "Agricultural value chains",
    l_marche_communal: "Communal markets", l_marche_regional: "Regional markets", l_collecte: "Collection points",
    l_transformation: "Processing units", l_entrepot: "Warehouses and storage", l_finance: "Financial institutions", l_logistique: "Logistics infrastructure",
    c1: "Activities by district", c2: "Producers by value chain", c3: "Production by value chain", c4: "Price trends", c5: "Infrastructure by district",
    selectProduct: "Product", fiche: "Details", category: "Category", mainActivity: "Main activity",
    coords: "Coordinates", clusterCount: "items at this location", reset: "Reset",
  },
  mg: {
    title: "TOEKARENA", region: "Faritra", district: "Distrika", commune: "Kaominina", all: "Rehetra",
    basemap: "Fototra", topo: "Topografia", sat: "Satelita", osm: "OpenStreetMap",
    kpiEnt: "Orinasa sy fitsarana", kpiProd: "Mpamokatra fambolena", kpiMarch: "Tsena voarakitra", kpiFil: "Rojo",
    unavailable: "Tsy misy angona", notFilled: "Tsy voatanisa", source: "Loharano", date: "Daty",
    b1: "Asa ara-toekarena", b2: "Fambolena sy rojo", b3: "Tsena sy varotra", b4: "Fotodrafitrasa ara-toekarena",
    entreprises: "Orinasa", commerces: "Varotra", artisans: "Mpanao asa tanana", coops: "Fikambanana",
    surface: "Velarana (ha)", production: "Famokarana (t)", pointsCollecte: "Toerana fangonana", produits: "Vokatra varotra",
    transfo: "Toeram-panodinana", entrepots: "Trano fitehirizana", finances: "Fikambanam-bola", logistique: "Fitaterana",
    listEtab: "Fitsarana voarakitra", layers: "Sosona", chooseGroup: "Lohahevitra", noLayer: "Tsy misy sosona",
    g1: "Asa ara-toekarena", g2: "Fambolena sy rojo", g3: "Tsena sy vidiny", g4: "Fotodrafitrasa ara-toekarena",
    l_entreprise: "Orinasa", l_commerce: "Varotra", l_artisan: "Mpanao asa tanana", l_cooperative: "Fikambanana",
    l_producteur: "Mpamokatra fambolena", l_zone_production: "Faritra famokarana", l_filiere: "Rojo fambolena",
    l_marche_communal: "Tsena kaominina", l_marche_regional: "Tsena isam-paritra", l_collecte: "Toerana fangonana",
    l_transformation: "Toeram-panodinana", l_entrepot: "Trano fitehirizana", l_finance: "Fikambanam-bola", l_logistique: "Fitaterana",
    c1: "Asa isaky ny distrika", c2: "Mpamokatra isaky ny rojo", c3: "Famokarana isaky ny rojo", c4: "Fivoaran'ny vidiny", c5: "Fotodrafitrasa isaky ny distrika",
    selectProduct: "Vokatra", fiche: "Antontan-taratra", category: "Sokajy", mainActivity: "Asa lehibe",
    coords: "Faritra", clusterCount: "singa eto", reset: "Averina",
  },
  de: {
    title: "WIRTSCHAFT", region: "Region", district: "Distrikt", commune: "Gemeinde", all: "Alle",
    basemap: "Kartenhintergrund", topo: "Topografie", sat: "Satellit", osm: "OpenStreetMap",
    kpiEnt: "Unternehmen & Betriebe", kpiProd: "Agrarproduzenten", kpiMarch: "Erfasste Märkte", kpiFil: "Wertschöpfungsketten",
    unavailable: "Daten nicht verfügbar", notFilled: "Nicht ausgefüllt", source: "Quelle", date: "Datum",
    b1: "Wirtschaftliche Aktivitäten", b2: "Landwirtschaft und Ketten", b3: "Märkte und Handel", b4: "Wirtschaftliche Infrastruktur",
    entreprises: "Unternehmen", commerces: "Handel", artisans: "Handwerk", coops: "Genossenschaften",
    surface: "Fläche (ha)", production: "Produktion (t)", pointsCollecte: "Sammelstellen", produits: "Gehandelte Produkte",
    transfo: "Verarbeitungseinheiten", entrepots: "Lager / Speicher", finances: "Finanzinstitute", logistique: "Logistikinfrastruktur",
    listEtab: "Erfasste Betriebe", layers: "Ebenen", chooseGroup: "Thema", noLayer: "Keine aktive Ebene",
    g1: "Wirtschaftliche Aktivitäten", g2: "Landwirtschaft und Ketten", g3: "Märkte und Preise", g4: "Wirtschaftliche Infrastruktur",
    l_entreprise: "Unternehmen", l_commerce: "Handel", l_artisan: "Handwerk", l_cooperative: "Genossenschaften",
    l_producteur: "Agrarproduzenten", l_zone_production: "Produktionszonen", l_filiere: "Agrarketten",
    l_marche_communal: "Kommunale Märkte", l_marche_regional: "Regionale Märkte", l_collecte: "Sammelstellen",
    l_transformation: "Verarbeitungseinheiten", l_entrepot: "Lager und Speicher", l_finance: "Finanzinstitute", l_logistique: "Logistikinfrastruktur",
    c1: "Aktivitäten nach Distrikt", c2: "Produzenten nach Kette", c3: "Produktion nach Kette", c4: "Preisentwicklung", c5: "Infrastruktur nach Distrikt",
    selectProduct: "Produkt", fiche: "Details", category: "Kategorie", mainActivity: "Haupttätigkeit",
    coords: "Koordinaten", clusterCount: "Elemente an dieser Stelle", reset: "Zurücksetzen",
  },
};

/* ================= GROUPES DE COUCHES ================= */
// Chaque valeur de `type` d'un point GeoJSON correspond à l'id d'une couche.
const GROUPS: Record<GroupKey, { label: string; layers: Layer[] }> = {
  activites: { label: "g1", layers: [
    { id: "entreprise", color: "#2563eb" }, { id: "commerce", color: "#16a34a" },
    { id: "artisan", color: "#f59e0b" }, { id: "cooperative", color: "#8b5cf6" }] },
  agriculture: { label: "g2", layers: [
    { id: "producteur", color: "#22c55e" }, { id: "zone_production", color: "#84cc16" }, { id: "filiere", color: "#14b8a6" }] },
  marches: { label: "g3", layers: [
    { id: "marche_communal", color: "#0ea5e9" }, { id: "marche_regional", color: "#0369a1" }, { id: "collecte", color: "#f97316" }] },
  infra: { label: "g4", layers: [
    { id: "transformation", color: "#ef4444" }, { id: "entrepot", color: "#a16207" },
    { id: "finance", color: "#7c3aed" }, { id: "logistique", color: "#475569" }] },
};
const ALL_LAYERS: Layer[] = Object.values(GROUPS).flatMap((g) => g.layers);
const colorOf = (type?: string): string => ALL_LAYERS.find((l) => l.id === type)?.color ?? "#64748b";

// Fonds : Topographie, Satellite, OpenStreetMap (pas de CartoCDN : clé API requise)
const BASEMAPS: Record<BasemapKey, { url: string; attr: string }> = {
  topo: { url: "https://server.arcgisonline.com/ArcGIS/rest/services/World_Topo_Map/MapServer/tile/{z}/{y}/{x}", attr: "© Esri" },
  sat: { url: "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}", attr: "© Esri" },
  osm: { url: "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", attr: "© OpenStreetMap" },
};

/* ================= OUTILS ================= */
const norm = (s?: string | null): string =>
  String(s ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]/g, "");

const uniqSorted = (arr: (string | undefined | null)[]): string[] =>
  [...new Set(arr.filter((v): v is string => Boolean(v)))].sort((a, b) => a.localeCompare(b, "fr"));

const numOrNull = (list: Feat[], key: string): number | null => {
  const vals = list.map((f) => Number(f.properties?.[key])).filter((v) => Number.isFinite(v));
  return vals.length ? vals.reduce((a, b) => a + b, 0) : null;
};

const dedupe = (features: Feat[]): Feat[] => {
  const seen = new Set<string>();
  return features.filter((f) => {
    const p = f.properties ?? {};
    const k = String(p.id ?? `${p.type}|${p.nom}|${p.commune}`);
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
};

const fmt = (v: number | null | undefined, t: Txt): string =>
  v === null || v === undefined ? t.unavailable : Number(v).toLocaleString("fr-FR");

function useJSON<T>(url: string) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState(false);
  useEffect(() => {
    let cancelled = false;
    fetch(url)
      .then((r) => { if (!r.ok) throw new Error(url); return r.json() as Promise<T>; })
      .then((d) => { if (!cancelled) setData(d); })
      .catch(() => { if (!cancelled) setError(true); });
    return () => { cancelled = true; };
  }, [url]);
  return { data, error };
}

/* ================= CARTE : OUTILS ================= */

// Recadre la carte sur les points filtrés (ou sur le territoire sélectionné).
function FitTo({ bounds }: { bounds: L.LatLngBounds | null }) {
  const map = useMap();
  useEffect(() => {
    if (bounds && bounds.isValid()) map.fitBounds(bounds, { padding: [20, 20], maxZoom: 11 });
  }, [bounds, map]);
  return null;
}

// Regroupement simple par grille : la taille des cellules dépend du zoom.
function Clusters({ points, t }: { points: Feat[]; t: Txt }) {
  const map = useMap();
  const [zoom, setZoom] = useState<number>(map.getZoom());
  useMapEvents({ zoomend: () => setZoom(map.getZoom()) });

  const clusters = useMemo(() => {
    const cell = 0.5 / Math.pow(2, Math.max(0, zoom - 6));
    const bins = new Map<string, Feat[]>();
    points.forEach((f) => {
      const [lng, lat] = f.geometry.coordinates;
      const key = `${Math.floor(lat / cell)}|${Math.floor(lng / cell)}`;
      if (!bins.has(key)) bins.set(key, []);
      bins.get(key)!.push(f);
    });
    return [...bins.values()];
  }, [points, zoom]);

  return (
    <>
      {clusters.map((items, i) => {
        const n = items.length;
        const lat = items.reduce((s, f) => s + f.geometry.coordinates[1], 0) / n;
        const lng = items.reduce((s, f) => s + f.geometry.coordinates[0], 0) / n;
        const radius = n > 1 ? Math.min(9 + Math.log2(n) * 3, 22) : 7;
        return (
          <CircleMarker key={i} center={[lat, lng]} radius={radius}
            pathOptions={{ color: "#fff", weight: 1, fillColor: colorOf(items[0].properties?.type), fillOpacity: 0.9 }}>
            <Popup>
              {n === 1 ? <Fiche f={items[0]} t={t} /> : (
                <div style={{ fontSize: 12, maxHeight: 180, overflowY: "auto" }}>
                  <strong>{n} {t.clusterCount}</strong>
                  <ul style={{ margin: "6px 0 0", paddingLeft: 16 }}>
                    {items.slice(0, 15).map((f, j) => <li key={j}>{f.properties?.nom ?? t.notFilled}</li>)}
                  </ul>
                </div>
              )}
            </Popup>
          </CircleMarker>
        );
      })}
    </>
  );
}

function Fiche({ f, t }: { f: Feat; t: Txt }) {
  const p = f.properties ?? {};
  const [lng, lat] = f.geometry.coordinates;
  const row = (label: string, value?: string | null) => (
    <div style={{ display: "flex", gap: 6, fontSize: 12, marginTop: 3 }}>
      <span style={{ fontWeight: 700, minWidth: 90 }}>{label}</span>
      <span>{value ?? t.notFilled}</span>
    </div>
  );
  return (
    <div style={{ minWidth: 200 }}>
      <div style={{ fontWeight: 800, marginBottom: 4 }}>{p.nom ?? t.notFilled}</div>
      {row(t.category, t[`l_${p.type}`] ?? p.type)}
      {row(t.mainActivity, p.activite)}
      {row(t.region, p.region)}
      {row(t.district, p.district)}
      {row(t.commune, p.commune)}
      {row(t.coords, `${lat.toFixed(4)}, ${lng.toFixed(4)}`)}
      {p.source && row(t.source, p.source)}
      {p.date && row(t.date, p.date)}
    </div>
  );
}

/* ================= COMPOSANTS D'AFFICHAGE ================= */

function Kpi({ label, value }: { label: string; value: string }) {
  return (
    <div style={styles.kpi}>
      <div style={styles.kpiLabel}>{label}</div>
      <div style={styles.kpiValue}>{value}</div>
    </div>
  );
}

function Card({ icon, title, children }: { icon: React.ReactNode; title: string; children: React.ReactNode }) {
  return (
    <div style={styles.card}>
      <div style={styles.cardTitle}>{icon}<span>{title}</span></div>
      {children}
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div style={styles.stat}>
      <span style={styles.statLabel}>{label}</span>
      <span style={styles.statValue}>{value}</span>
    </div>
  );
}

function MiniBar({ data, t, unit = "" }: { data: { name: string; value: number | null }[]; t: Txt; unit?: string }) {
  const clean = data.filter((d): d is { name: string; value: number } => d.value !== null && Number.isFinite(d.value));
  if (!clean.length) return <div style={styles.noData}>{t.unavailable}</div>;
  return (
    <div style={{ width: "100%", height: 180 }}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={clean} margin={{ top: 4, right: 8, left: 0, bottom: 30 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
          <XAxis dataKey="name" tick={{ fontSize: 10, fill: "var(--text-2)" }} angle={-30} textAnchor="end" interval={0} />
          <YAxis tick={{ fontSize: 10, fill: "var(--text-2)" }} />
          <Tooltip formatter={(v) => `${Number(v).toLocaleString("fr-FR")} ${unit}`} />
          <Bar dataKey="value" fill="#16a34a" radius={[4, 4, 0, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

/* ================= PAGE ================= */

export default function EconomiePage() {
  const { lang } = useLanguage();
  const t: Txt = T[(lang as Lang) in T ? (lang as Lang) : "fr"];

  const [region, setRegion] = useState("");
  const [district, setDistrict] = useState("");
  const [commune, setCommune] = useState("");
  const [group, setGroup] = useState<GroupKey>("activites");
  const [activeLayers, setActiveLayers] = useState<Set<string>>(
    () => new Set(GROUPS.activites.layers.map((l) => l.id))
  );
  const [basemap, setBasemap] = useState<BasemapKey>("topo");
  const [product, setProduct] = useState("");

  const { data: geo, error: geoError } = useJSON<{ features: Feat[] }>("/data/Base_Economie.geojson");
  const { data: prixData } = useJSON<PrixRow[]>("/data/Prix_Marches.json");
  const { data: regionsGeo } = useJSON<{ features: any[] }>("/data/24_Region_114_district_Mada.geojson");

  const all = useMemo<Feat[]>(() => dedupe(geo?.features ?? []), [geo]);
  const prix = useMemo<PrixRow[]>(() => (Array.isArray(prixData) ? prixData : []), [prixData]);

  /* --- Filtres dépendants : chaque niveau ne propose que ce qui existe au-dessus --- */
  const regions = useMemo(() => uniqSorted(all.map((f) => f.properties?.region)), [all]);
  const districts = useMemo(
    () => uniqSorted(all.filter((f) => !region || f.properties?.region === region).map((f) => f.properties?.district)),
    [all, region]
  );
  const communes = useMemo(
    () => uniqSorted(all.filter((f) =>
      (!region || f.properties?.region === region) && (!district || f.properties?.district === district)
    ).map((f) => f.properties?.commune)),
    [all, region, district]
  );

  const inTerritory = (p?: { region?: string; district?: string; commune?: string }) =>
    (!region || p?.region === region) && (!district || p?.district === district) && (!commune || p?.commune === commune);

  const filtered = useMemo(() => all.filter((f) => inTerritory(f.properties)), [all, region, district, commune]);
  const prixFiltres = useMemo(() => prix.filter((p) => inTerritory(p)), [prix, region, district, commune]);

  const byType = (...types: string[]): Feat[] => filtered.filter((f) => types.includes(f.properties?.type));

  /* --- Bandeau --- */
  const etabs = byType("entreprise", "commerce", "artisan", "cooperative", "transformation", "finance", "logistique");
  const producteurs = byType("producteur");
  const marches = byType("marche_communal", "marche_regional");
  const filieres = uniqSorted(filtered.map((f) => f.properties?.filiere));

  const nbProducteurs: number | null = producteurs.length
    ? (numOrNull(producteurs, "producteurs") ?? producteurs.length)
    : null;
  const nbFilieres: number | null = filieres.length ? filieres.length : null;

  /* --- Bloc 1 : activités --- */
  const bloc1 = {
    entreprises: byType("entreprise").length || null,
    commerces: byType("commerce").length || null,
    artisans: byType("artisan").length || null,
    coops: byType("cooperative").length || null,
  };
  const activitesParDistrict = useMemo(() => {
    const key = region ? "district" : "region";
    const counts: Record<string, number> = {};
    byType("entreprise", "commerce", "artisan", "cooperative").forEach((f) => {
      const k = f.properties?.[key] ?? "—";
      counts[k] = (counts[k] || 0) + 1;
    });
    return Object.entries(counts).map(([name, value]) => ({ name, value }));
  }, [filtered, region]); // eslint-disable-line react-hooks/exhaustive-deps

  /* --- Bloc 2 : agriculture --- */
  const surface = numOrNull(producteurs, "superficie_ha");
  const production = numOrNull(filtered, "production_t");
  const parFiliere = useMemo(() => filieres.map((nom) => {
    const pts = filtered.filter((f) => f.properties?.filiere === nom);
    return {
      name: nom,
      producteurs: numOrNull(pts, "producteurs") ?? pts.length,
      production: numOrNull(pts, "production_t"),
    };
  }), [filtered, filieres]);

  /* --- Bloc 3 : marchés et prix --- */
  const pointsCollecte = byType("collecte").length || null;
  const produits = uniqSorted(prixFiltres.map((p) => p.produit));
  const produitActif = product && produits.includes(product) ? product : produits[0] ?? "";
  const serieProduit = useMemo(() => prixFiltres
    .filter((p) => p.produit === produitActif)
    .sort((a, b) => a.date.localeCompare(b.date)), [prixFiltres, produitActif]);
  const dernierPrix = useMemo(() => produits.map((nom) => {
    const s = prixFiltres.filter((p) => p.produit === nom).sort((a, b) => b.date.localeCompare(a.date));
    return { name: nom, value: s[0] ? Number(s[0].prix) : null, unite: s[0]?.unite, date: s[0]?.date, source: s[0]?.source };
  }), [prixFiltres, produits]);

  /* --- Bloc 4 : infrastructures --- */
  const infra = {
    entrepots: byType("entrepot").length || null,
    transfo: byType("transformation").length || null,
    finances: byType("finance").length || null,
    logistique: byType("logistique").length || null,
  };
  const infraParDistrict = useMemo(() => {
    const counts: Record<string, number> = {};
    byType("transformation", "entrepot", "finance", "logistique").forEach((f) => {
      const k = f.properties?.district ?? "—";
      counts[k] = (counts[k] || 0) + 1;
    });
    return Object.entries(counts).map(([name, value]) => ({ name, value }));
  }, [filtered]); // eslint-disable-line react-hooks/exhaustive-deps

  /* --- Carte --- */
  const visiblePoints = useMemo(
    () => filtered.filter((f) => activeLayers.has(f.properties?.type)),
    [filtered, activeLayers]
  );

  // Contour de la région sélectionnée, si on le retrouve dans le fichier administratif.
  const regionOutline = useMemo(() => {
    if (!region || !regionsGeo?.features) return null;
    const feats = regionsGeo.features.filter((f) => norm(f.properties?.name).includes(norm(region)));
    return feats.length ? { type: "FeatureCollection", features: feats } : null;
  }, [region, regionsGeo]);

  const fitBounds = useMemo<L.LatLngBounds | null>(() => {
    if (visiblePoints.length) {
      const b = L.geoJSON({ type: "FeatureCollection", features: visiblePoints } as any).getBounds();
      if (b.isValid()) return b;
    }
    if (regionOutline) return L.geoJSON(regionOutline as any).getBounds();
    return null;
  }, [visiblePoints, regionOutline]);

  const toggleLayer = (id: string) => setActiveLayers((prev) => {
    const next = new Set(prev);
    if (next.has(id)) next.delete(id); else next.add(id);
    return next;
  });

  const switchGroup = (g: GroupKey) => {
    setGroup(g);
    setActiveLayers(new Set(GROUPS[g].layers.map((l) => l.id)));
  };

  const resetFilters = () => { setRegion(""); setDistrict(""); setCommune(""); };

  return (
    <div className="ec-page" style={styles.page}>
      <style>{CSS}</style>

      {/* ============ EN-TÊTE & FILTRES ============ */}
      <div className="ec-header" style={styles.header}>
        <h1 style={styles.title}>{t.title}</h1>
        <div className="ec-filters" style={styles.filters}>
          {([
            { label: t.region, value: region, set: (v: string) => { setRegion(v); setDistrict(""); setCommune(""); }, opts: regions },
            { label: t.district, value: district, set: (v: string) => { setDistrict(v); setCommune(""); }, opts: districts },
            { label: t.commune, value: commune, set: (v: string) => setCommune(v), opts: communes },
          ]).map((f) => (
            <div key={f.label} style={styles.filterGroup}>
              <label style={styles.filterLabel}>{f.label}</label>
              <select style={styles.select} value={f.value} onChange={(e) => f.set(e.target.value)}>
                <option value="">{t.all}</option>
                {f.opts.map((o) => <option key={o} value={o}>{o}</option>)}
              </select>
            </div>
          ))}
          <button type="button" onClick={resetFilters} style={styles.resetBtn}>
            <RefreshCw size={14} /> {t.reset}
          </button>
        </div>
      </div>

      {geoError && <div style={styles.error}>{t.unavailable}</div>}

      {/* ============ BANDEAU ============ */}
      <div className="ec-kpis">
        <Kpi label={t.kpiEnt} value={fmt(etabs.length || null, t)} />
        <Kpi label={t.kpiProd} value={fmt(nbProducteurs, t)} />
        <Kpi label={t.kpiMarch} value={fmt(marches.length || null, t)} />
        <Kpi label={t.kpiFil} value={fmt(nbFilieres, t)} />
      </div>

      <div className="ec-layout">
        {/* ============ COLONNE GAUCHE ============ */}
        <div className="ec-left">
          <Card icon={<Building2 size={20} />} title={t.b1}>
            <div className="ec-grid">
              <Stat label={t.entreprises} value={fmt(bloc1.entreprises, t)} />
              <Stat label={t.commerces} value={fmt(bloc1.commerces, t)} />
              <Stat label={t.artisans} value={fmt(bloc1.artisans, t)} />
              <Stat label={t.coops} value={fmt(bloc1.coops, t)} />
            </div>
            <div style={styles.subTitle}>{t.c1}</div>
            <MiniBar data={activitesParDistrict} t={t} />
            <EtabList items={etabs} t={t} />
          </Card>

          <Card icon={<Sprout size={20} />} title={t.b2}>
            <div className="ec-grid">
              <Stat label={t.kpiProd} value={fmt(nbProducteurs, t)} />
              <Stat label={t.kpiFil} value={fmt(nbFilieres, t)} />
              <Stat label={t.surface} value={fmt(surface, t)} />
              <Stat label={t.production} value={fmt(production, t)} />
            </div>
            <div style={styles.subTitle}>{t.c2}</div>
            <MiniBar data={parFiliere.map((x) => ({ name: x.name, value: x.producteurs }))} t={t} />
            <div style={styles.subTitle}>{t.c3}</div>
            <MiniBar data={parFiliere.map((x) => ({ name: x.name, value: x.production }))} t={t} unit="t" />
          </Card>

          <Card icon={<ShoppingBasket size={20} />} title={t.b3}>
            <div className="ec-grid">
              <Stat label={t.kpiMarch} value={fmt(marches.length || null, t)} />
              <Stat label={t.pointsCollecte} value={fmt(pointsCollecte, t)} />
              <Stat label={t.produits} value={fmt(produits.length || null, t)} />
            </div>
            {produits.length > 0 ? (
              <>
                <div style={styles.subTitle}>
                  {t.selectProduct} :{" "}
                  <select style={styles.select} value={produitActif} onChange={(e) => setProduct(e.target.value)}>
                    {produits.map((p) => <option key={p} value={p}>{p}</option>)}
                  </select>
                </div>
                {serieProduit.length > 1 ? (
                  <div style={{ width: "100%", height: 180 }}>
                    <ResponsiveContainer width="100%" height="100%">
                      <LineChart data={serieProduit.map((p) => ({ name: p.date, value: Number(p.prix) }))}>
                        <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                        <XAxis dataKey="name" tick={{ fontSize: 10, fill: "var(--text-2)" }} />
                        <YAxis tick={{ fontSize: 10, fill: "var(--text-2)" }} />
                        <Tooltip />
                        <Line type="monotone" dataKey="value" stroke="#16a34a" strokeWidth={2} dot={false} />
                      </LineChart>
                    </ResponsiveContainer>
                  </div>
                ) : <div style={styles.noData}>{t.unavailable}</div>}
                <PriceTable rows={dernierPrix} t={t} />
              </>
            ) : <div style={styles.noData}>{t.unavailable}</div>}
          </Card>

          <Card icon={<Factory size={20} />} title={t.b4}>
            <div className="ec-grid">
              <Stat label={t.entrepots} value={fmt(infra.entrepots, t)} />
              <Stat label={t.transfo} value={fmt(infra.transfo, t)} />
              <Stat label={t.finances} value={fmt(infra.finances, t)} />
              <Stat label={t.logistique} value={fmt(infra.logistique, t)} />
            </div>
            <div style={styles.subTitle}>{t.c5}</div>
            <MiniBar data={infraParDistrict} t={t} />
          </Card>
        </div>

        {/* ============ COLONNE DROITE : CARTE ============ */}
        <div className="ec-right">
          <div style={styles.mapControls}>
            <select style={styles.select} value={group} onChange={(e) => switchGroup(e.target.value as GroupKey)} aria-label={t.chooseGroup}>
              {(Object.keys(GROUPS) as GroupKey[]).map((key) => <option key={key} value={key}>{t[GROUPS[key].label]}</option>)}
            </select>
            <select style={styles.select} value={basemap} onChange={(e) => setBasemap(e.target.value as BasemapKey)} aria-label={t.basemap}>
              <option value="topo">{t.topo}</option>
              <option value="sat">{t.sat}</option>
              <option value="osm">{t.osm}</option>
            </select>
          </div>
          <div style={styles.layerChips}>
            {GROUPS[group].layers.map((l) => {
              const on = activeLayers.has(l.id);
              return (
                <button key={l.id} type="button" onClick={() => toggleLayer(l.id)}
                  style={{ ...styles.chip, borderColor: l.color, background: on ? l.color : "transparent", color: on ? "#fff" : "var(--text)" }}>
                  {t[`l_${l.id}`]}
                </button>
              );
            })}
          </div>

          <div className="ec-map" style={styles.mapCard}>
            <MapContainer center={[-18.8792, 47.5079]} zoom={6} style={{ width: "100%", height: "100%" }}>
              <TileLayer key={basemap} url={BASEMAPS[basemap].url} attribution={BASEMAPS[basemap].attr} />
              <ScaleControl position="bottomleft" imperial={false} />
              {regionOutline && (
                <GeoJSON key={`ct-${region}`} data={regionOutline as any}
                  style={{ color: "#14532d", weight: 2, dashArray: "4 4", fillOpacity: 0 }} />
              )}
              <Clusters key={`${[...activeLayers].join(",")}-${region}-${district}-${commune}`} points={visiblePoints} t={t} />
              <FitTo bounds={fitBounds} />
            </MapContainer>
            <MapLegend layers={GROUPS[group].layers.filter((l) => activeLayers.has(l.id))} t={t} />
          </div>
        </div>
      </div>
    </div>
  );
}

/* ================= SOUS-COMPOSANTS ================= */

function EtabList({ items, t }: { items: Feat[]; t: Txt }) {
  if (!items.length) return <div style={styles.noData}>{t.unavailable}</div>;
  return (
    <div style={styles.list}>
      <div style={styles.subTitle}>{t.listEtab} ({items.length})</div>
      {items.slice(0, 50).map((f, i) => (
        <div key={i} style={styles.listRow}>
          <span style={{ fontWeight: 700 }}>{f.properties?.nom ?? t.notFilled}</span>
          <span style={{ color: "var(--text-3)" }}>
            {f.properties?.activite ?? t.notFilled} · {f.properties?.commune ?? t.notFilled}
          </span>
        </div>
      ))}
    </div>
  );
}

function PriceTable({ rows, t }: { rows: { name: string; value: number | null; unite?: string; date?: string; source?: string }[]; t: Txt }) {
  const clean = rows.filter((r) => r.value !== null);
  if (!clean.length) return null;
  return (
    <div style={styles.list}>
      {clean.map((r) => (
        <div key={r.name} style={styles.listRow}>
          <span>{r.name}</span>
          <span style={{ fontWeight: 700 }}>
            {(r.value as number).toLocaleString("fr-FR")} {r.unite ?? ""}
            <span style={{ fontWeight: 400, color: "var(--text-3)" }}> · {r.date ?? t.notFilled} · {r.source ?? t.notFilled}</span>
          </span>
        </div>
      ))}
    </div>
  );
}

function MapLegend({ layers, t }: { layers: Layer[]; t: Txt }) {
  if (!layers.length) return <div style={styles.legend}>{t.noLayer}</div>;
  return (
    <div style={styles.legend}>
      <strong>{t.layers}</strong>
      {layers.map((l) => (
        <div key={l.id} style={styles.legendRow}>
          <span style={{ ...styles.legendDot, background: l.color }} />
          {t[`l_${l.id}`]}
        </div>
      ))}
    </div>
  );
}

/* ================= CSS RESPONSIVE ================= */
const CSS = `
.ec-page{width:100%;max-width:2200px;margin:0 auto}
.ec-layout{display:grid;grid-template-columns:minmax(0,2fr) minmax(0,1fr);gap:8px;align-items:start}
.ec-left{display:flex;flex-direction:column;gap:8px;min-width:0}
.ec-right{position:sticky;top:8px;display:flex;flex-direction:column;gap:6px;min-width:0;height:calc(100vh - 90px);min-height:440px}
.ec-map{flex:1;min-height:0;position:relative;border:1px solid var(--border);border-radius:8px;overflow:hidden;isolation:isolate}
.ec-kpis{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px;margin:8px 0}
.ec-grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:6px;margin-bottom:8px}
@media (max-width:1100px){
  .ec-layout{grid-template-columns:minmax(0,1fr)}
  .ec-right{position:static;height:auto}
  .ec-map{flex:none;height:clamp(320px,60vh,600px)}
}
@media (max-width:820px){ .ec-kpis,.ec-grid{grid-template-columns:repeat(2,minmax(0,1fr))} }
@media (max-width:640px){
  .ec-header{flex-direction:column;align-items:stretch !important}
  .ec-filters{width:100%}
  .ec-filters select{width:100%;font-size:16px}
}
@media (prefers-reduced-motion:reduce){*{transition:none !important;animation:none !important}}
`;

/* ================= STYLES (variables du thème) ================= */
const styles: Record<string, React.CSSProperties> = {
  page: { padding: "2px 4px", display: "flex", flexDirection: "column", fontFamily: "Inter, system-ui, sans-serif", boxSizing: "border-box", color: "var(--text)" },
  header: { display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 10, marginBottom: 4 },
  title: { margin: 0, fontSize: "clamp(16px, 2.2vw, 22px)", fontWeight: 800, color: "var(--title-green)" },
  filters: { display: "flex", gap: 10, flexWrap: "wrap", alignItems: "flex-end" },
  filterGroup: { display: "flex", flexDirection: "column", gap: 4 },
  filterLabel: { fontSize: 11, fontWeight: 700, color: "var(--title-green)" },
  select: { padding: "6px 10px", borderRadius: 8, border: "1px solid var(--border)", background: "var(--surface)", color: "var(--text)", fontWeight: 600, fontSize: 12, minWidth: 120 },
  resetBtn: { display: "inline-flex", alignItems: "center", gap: 6, padding: "6px 10px", borderRadius: 8, border: "1px solid var(--border)", background: "var(--surface)", color: "var(--text)", fontSize: 12, fontWeight: 600, cursor: "pointer" },
  error: { padding: 8, borderRadius: 8, background: "var(--surface-3)", color: "var(--text-2)", fontSize: 12 },
  kpi: { background: "var(--surface-3)", borderRadius: 10, padding: 10, textAlign: "center", minWidth: 0 },
  kpiLabel: { fontSize: 11, fontWeight: 700, color: "var(--text-2)" },
  kpiValue: { fontSize: 20, fontWeight: 800, color: "var(--title-green)", marginTop: 2 },
  card: { background: "var(--surface)", borderRadius: 10, padding: 10, minWidth: 0, border: "1px solid var(--border-soft)" },
  cardTitle: { display: "flex", alignItems: "center", gap: 8, fontWeight: 800, color: "var(--title-green)", marginBottom: 8 },
  stat: { background: "var(--surface-3)", borderRadius: 8, padding: "6px 8px", display: "flex", flexDirection: "column", gap: 2, minWidth: 0 },
  statLabel: { fontSize: 10, color: "var(--text-3)" },
  statValue: { fontSize: 15, fontWeight: 800 },
  subTitle: { fontSize: 11, fontWeight: 700, margin: "8px 0 4px", color: "var(--text-2)" },
  noData: { fontSize: 12, color: "var(--text-3)", padding: "12px 0", textAlign: "center" },
  list: { display: "flex", flexDirection: "column", gap: 4, maxHeight: 220, overflowY: "auto", marginTop: 6 },
  listRow: { display: "flex", justifyContent: "space-between", gap: 8, fontSize: 12, padding: "4px 6px", borderBottom: "1px solid var(--border-soft)", flexWrap: "wrap" },
  mapControls: { display: "flex", gap: 6, flexWrap: "wrap" },
  layerChips: { display: "flex", gap: 6, flexWrap: "wrap" },
  chip: { padding: "3px 10px", borderRadius: 999, border: "1px solid", fontSize: 11, fontWeight: 700, cursor: "pointer" },
  mapCard: { display: "flex", flexDirection: "column" },
  legend: { position: "absolute", bottom: 28, right: 8, zIndex: 999, background: "var(--surface)", color: "var(--text)", padding: "8px 10px", borderRadius: 8, boxShadow: "0 1px 5px rgba(0,0,0,0.2)", fontSize: 12, display: "flex", flexDirection: "column", gap: 4, maxWidth: "50%" },
  legendRow: { display: "flex", alignItems: "center", gap: 6 },
  legendDot: { width: 10, height: 10, borderRadius: "50%", display: "inline-block" },
};
