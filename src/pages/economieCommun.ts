/**
 * Source unique pour les points économiques : couleurs, libellés (fr, en, mg, de),
 * chargement des données et filtre de zone. Utilisé par la couche de carte (CoucheEconomie),
 * la légende (LegendeEco) et le panneau (PanneauEconomie).
 */

export const LANGUES = ["fr", "en", "mg", "de"] as const;
export type LangueEco = (typeof LANGUES)[number];

/** Langue reconnue, sinon français. */
export const langue = (lang?: string | null): LangueEco =>
  (LANGUES as readonly string[]).includes(lang ?? "") ? (lang as LangueEco) : "fr";

export type ZoneLieu = { region?: string | null; district?: string | null; commune?: string | null };

type Libelles = Record<LangueEco, string>;

/** Couleur et libellé de chaque type de point. Ajouter un type ici le fait apparaître partout. */
export const TYPES_ECO: Record<string, { couleur: string; libelle: Libelles }> = {
  entreprise: {
    couleur: "#2563eb",
    libelle: { fr: "Entreprise", en: "Business", mg: "Orinasa", de: "Unternehmen" },
  },
  commerce: {
    couleur: "#16a34a",
    libelle: { fr: "Commerce", en: "Shop", mg: "Varotra", de: "Geschäft" },
  },
  artisan: {
    couleur: "#f59e0b",
    libelle: { fr: "Artisan", en: "Craftsperson", mg: "Mpanao asa tanana", de: "Handwerker" },
  },
  cooperative: {
    couleur: "#8b5cf6",
    libelle: { fr: "Coopérative", en: "Cooperative", mg: "Koperativa", de: "Genossenschaft" },
  },
  producteur: {
    couleur: "#22c55e",
    libelle: { fr: "Producteur agricole", en: "Agricultural producer", mg: "Mpamboly", de: "Landwirtschaftlicher Erzeuger" },
  },
  zone_production: {
    couleur: "#84cc16",
    libelle: { fr: "Zone de production", en: "Production zone", mg: "Faritra famokarana", de: "Produktionszone" },
  },
  filiere: {
    couleur: "#14b8a6",
    libelle: { fr: "Filière agricole", en: "Agricultural value chain", mg: "Rojo fambolena", de: "Agrarische Wertschöpfungskette" },
  },
  marche_communal: {
    couleur: "#0ea5e9",
    libelle: { fr: "Marché communal", en: "Communal market", mg: "Tsena kaominina", de: "Gemeindemarkt" },
  },
  marche_regional: {
    couleur: "#0369a1",
    libelle: { fr: "Marché régional", en: "Regional market", mg: "Tsena faritra", de: "Regionalmarkt" },
  },
  collecte: {
    couleur: "#f97316",
    libelle: { fr: "Point de collecte", en: "Collection point", mg: "Toerana fangonana", de: "Sammelstelle" },
  },
  transformation: {
    couleur: "#ef4444",
    libelle: { fr: "Unité de transformation", en: "Processing unit", mg: "Toerana fanodinana", de: "Verarbeitungseinheit" },
  },
  entrepot: {
    couleur: "#a16207",
    libelle: { fr: "Entrepôt / stockage", en: "Warehouse / storage", mg: "Trano fitehirizana", de: "Lager / Lagerung" },
  },
  finance: {
    couleur: "#7c3aed",
    libelle: { fr: "Institution financière", en: "Financial institution", mg: "Fandraharahana vola", de: "Finanzinstitut" },
  },
  logistique: {
    couleur: "#475569",
    libelle: { fr: "Infrastructure logistique", en: "Logistics infrastructure", mg: "Fotodrafitrasa fitaterana", de: "Logistik-Infrastruktur" },
  },
};

export const COULEUR_INCONNUE = "#64748b";

/** Libellé d'un type dans la langue demandée (repli : type brut). */
export const libelleType = (type: string, lang?: string | null): string =>
  TYPES_ECO[type]?.libelle[langue(lang)] ?? type;

export const norm = (s?: string | null): string =>
  String(s ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]/g, "");

export const esc = (s: unknown): string =>
  String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c] as string));

/** Vrai si l'enregistrement appartient au lieu sélectionné (valeur absente = tout). */
export const dansLieu = (p: any, z: ZoneLieu): boolean =>
  !!p &&
  (!z.region || norm(p.region) === norm(z.region)) &&
  (!z.district || norm(p.district) === norm(z.district)) &&
  (!z.commune || norm(p.commune) === norm(z.commune));

// Fichier chargé une seule fois, partagé entre la carte, la légende et le panneau.
let CACHE: Promise<any[]> | null = null;

export function chargerEconomie(): Promise<any[]> {
  if (!CACHE) {
    CACHE = fetch("/data/Base_Economie.geojson")
      .then((r) => { if (!r.ok) throw new Error("Base_Economie"); return r.json(); })
      .then((j) => (Array.isArray(j?.features) ? j.features : []))
      .catch((e) => { CACHE = null; throw e; });
  }
  return CACHE;
}
