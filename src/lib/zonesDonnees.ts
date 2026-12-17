/**
 * zonesDonnees.ts (v2) — lecture unique de public/data/zones_intervention.geojson.
 * Utilisé par la page « Zones d'intervention » et par le panneau « Projet de développement »
 * de l'Analyse territoriale : les deux pages lisent exactement les mêmes données.
 *
 * Nouveautés par rapport à la v1 :
 * - Dates et statut : lus sur chaque entrée (properties.debut, properties.fin, properties.statut),
 *   avec repli sur les valeurs au niveau du projet (tableau « projets » du fichier).
 * - cle() passe par norm() de lib/alias.ts : les noms d'alias (ex. « Ambato Boeni » et
 *   « Ambato Boeny », « Marosakoa » et « Marovoay ») deviennent identiques dans toutes les pages.
 */

import { norm } from "./alias";

export const DATA_URL = "/data/zones_intervention.geojson";

export type TypeProjet = "environnement" | "developpement";
export type TypeActivite = "restauration" | "reboisement" | "autre";
export type Activite = { type: TypeActivite; titre: string; annee?: number; surface_ha?: number };
export type Secteur = { id: string; nom: string };

/* Dates au format AAAA-MM ou AAAA-MM-JJ ; statut en texte libre (« en cours », « terminé », « suspendu »…) */
export type Infos = { debut?: string; fin?: string; statut?: string };

export type ProjetMeta = {
  id: string;
  nom: string;
  alias: string[];
  type: TypeProjet;
  secteurs: string[];
} & Infos;

/* Une ligne = une zone d'intervention (commune, district ou région) d'un projet */
export type Ligne = {
  projetId: string;
  projet: string;
  type: TypeProjet;
  secteurs: string[];
  region: string;
  district?: string;
  commune?: string;
  activites: Activite[];
  mbv_ha?: number;
} & Infos;

export type Donnees = { projets: ProjetMeta[]; lignes: Ligne[]; secteurs: Secteur[] };

/**
 * Clé de comparaison : noms normalisés (accents, casse, ponctuation) et alias ramenés à leur forme
 * de référence (voir lib/alias.ts). Les espaces sont retirés pour que « Ambato Boeny » et
 * « AmbatoBoeny » donnent la même clé.
 */
export const cle = (s: string): string => norm(s).replace(/\s+/g, "");

/** Texte optionnel : chaîne non vide, sinon undefined. */
const texte = (v: unknown): string | undefined =>
  typeof v === "string" && v.trim() !== "" ? v.trim() : undefined;

export function construireDonnees(geo: any): Donnees {
  const projets: ProjetMeta[] = ((geo.projets ?? []) as any[]).map((p) => ({
    id: String(p.id),
    nom: String(p.nom),
    alias: (p.alias ?? []) as string[],
    type: p.type as TypeProjet,
    secteurs: ((p.secteurs ?? (p.type ? [p.type] : [])) as string[]).map(String),
    debut: texte(p.debut),
    fin: texte(p.fin),
    statut: texte(p.statut),
  }));
  const parId = new Map(projets.map((p) => [p.id, p]));
  const secteurs: Secteur[] =
    (geo.secteurs as Secteur[] | undefined) ??
    [...new Set(projets.flatMap((p) => p.secteurs))].map((id) => ({ id, nom: id }));

  return {
    projets,
    secteurs,
    lignes: ((geo.features ?? []) as any[]).map((f): Ligne => {
      const p = f.properties ?? {};
      const pid = String(p.projet_id);
      const meta = parId.get(pid);
      return {
        projetId: pid,
        projet: String(p.projet),
        type: (meta?.type ?? p.type) as TypeProjet,
        secteurs: meta?.secteurs ?? [],
        region: String(p.region),
        district: texte(p.district),
        commune: texte(p.commune),
        activites: (p.activites ?? []) as Activite[],
        mbv_ha: p.mbv_ha ?? undefined,
        /* Entrée d'abord, puis niveau du projet si l'entrée n'en a pas */
        debut: texte(p.debut) ?? meta?.debut,
        fin: texte(p.fin) ?? meta?.fin,
        statut: texte(p.statut) ?? meta?.statut,
      };
    }),
  };
}

/** Charge et transforme le fichier. Lance une erreur si le fichier est absent. */
export async function chargerDonnees(): Promise<Donnees> {
  const r = await fetch(DATA_URL, { cache: "no-store" });
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  return construireDonnees(await r.json());
}
