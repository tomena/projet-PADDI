/**
 * zonesDonnees.ts — lecture unique de public/data/zones_intervention.geojson.
 * Utilisé par la page « Zones d'intervention » et par le panneau « Projet de développement »
 * de l'Analyse territoriale : les deux pages lisent exactement les mêmes données.
 */

export const DATA_URL = "/data/zones_intervention.geojson";

export type TypeProjet = "environnement" | "developpement";
export type TypeActivite = "restauration" | "reboisement" | "autre";
export type Activite = { type: TypeActivite; titre: string; annee?: number; surface_ha?: number };
export type Secteur = { id: string; nom: string };
export type ProjetMeta = { id: string; nom: string; alias: string[]; type: TypeProjet; secteurs: string[] };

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
};

export type Donnees = { projets: ProjetMeta[]; lignes: Ligne[]; secteurs: Secteur[] };

/** Normalisation des noms (accents, casse, ponctuation) pour comparer sans erreur. */
export const cle = (s: string) =>
  s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]/g, "");

export function construireDonnees(geo: any): Donnees {
  const projets: ProjetMeta[] = ((geo.projets ?? []) as any[]).map((p) => ({
    id: String(p.id),
    nom: String(p.nom),
    alias: (p.alias ?? []) as string[],
    type: p.type as TypeProjet,
    secteurs: ((p.secteurs ?? (p.type ? [p.type] : [])) as string[]).map(String),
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
      return {
        projetId: pid,
        projet: String(p.projet),
        type: (parId.get(pid)?.type ?? p.type) as TypeProjet,
        secteurs: parId.get(pid)?.secteurs ?? [],
        region: String(p.region),
        district: p.district || undefined,
        commune: p.commune || undefined,
        activites: (p.activites ?? []) as Activite[],
        mbv_ha: p.mbv_ha ?? undefined,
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
