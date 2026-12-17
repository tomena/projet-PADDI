/** Région choisie, partagée entre l'accueil et l'Analyse territoriale (durée de l'onglet). */
const CLE = "siddi_region";

export function lireRegion(): string | null {
  try {
    return sessionStorage.getItem(CLE);
  } catch {
    return null;
  }
}

export function memoriserRegion(nom: string | null) {
  try {
    if (nom) sessionStorage.setItem(CLE, nom);
    else sessionStorage.removeItem(CLE);
  } catch {
    /* stockage indisponible : on ignore */
  }
}
