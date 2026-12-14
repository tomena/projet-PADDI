/**
 * Source unique pour les points économiques : couleurs, libellés, chargement des données
 * et filtre de zone. Utilisé par la couche de carte (CoucheEconomie), la légende (LegendeEco)
 * et le panneau (PanneauEconomie). Ainsi, la légende ne peut plus diverger de la carte.
 */

export type ZoneLieu = { region?: string | null; district?: string | null; commune?: string | null };

/** Couleur et libellé de chaque type de point. Ajouter un type ici le fait apparaître partout. */
export const TYPES_ECO: Record<string, { couleur: string; libelle: string }> = {
  entreprise: { couleur: "#2563eb", libelle: "Entreprise" },
  commerce: { couleur: "#16a34a", libelle: "Commerce" },
  artisan: { couleur: "#f59e0b", libelle: "Artisan" },
  cooperative: { couleur: "#8b5cf6", libelle: "Coopérative" },
  producteur: { couleur: "#22c55e", libelle: "Producteur agricole" },
  zone_production: { couleur: "#84cc16", libelle: "Zone de production" },
  filiere: { couleur: "#14b8a6", libelle: "Filière agricole" },
  marche_communal: { couleur: "#0ea5e9", libelle: "Marché communal" },
  marche_regional: { couleur: "#0369a1", libelle: "Marché régional" },
  collecte: { couleur: "#f97316", libelle: "Point de collecte" },
  transformation: { couleur: "#ef4444", libelle: "Unité de transformation" },
  entrepot: { couleur: "#a16207", libelle: "Entrepôt / stockage" },
  finance: { couleur: "#7c3aed", libelle: "Institution financière" },
  logistique: { couleur: "#475569", libelle: "Infrastructure logistique" },
};

export const COULEUR_INCONNUE = "#64748b";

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
