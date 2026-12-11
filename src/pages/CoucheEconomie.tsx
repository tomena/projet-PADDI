import { useEffect } from "react";
import type { MutableRefObject } from "react";
import L from "leaflet";

/**
 * Points économiques sur la carte partagée d'Analyse territoriale.
 * Actif uniquement sur l'onglet Économie. Les points suivent la zone sélectionnée
 * (région, district, commune) et sont retirés proprement en changeant d'onglet.
 */

type Zone = { region: string | null; district: string | null; commune: string | null };

const COULEURS: Record<string, string> = {
  entreprise: "#2563eb", commerce: "#16a34a", artisan: "#f59e0b", cooperative: "#8b5cf6",
  producteur: "#22c55e", zone_production: "#84cc16", filiere: "#14b8a6",
  marche_communal: "#0ea5e9", marche_regional: "#0369a1", collecte: "#f97316",
  transformation: "#ef4444", entrepot: "#a16207", finance: "#7c3aed", logistique: "#475569",
};

const LIBELLES: Record<string, string> = {
  entreprise: "Entreprise", commerce: "Commerce", artisan: "Artisan", cooperative: "Coopérative",
  producteur: "Producteur agricole", zone_production: "Zone de production", filiere: "Filière agricole",
  marche_communal: "Marché communal", marche_regional: "Marché régional", collecte: "Point de collecte",
  transformation: "Unité de transformation", entrepot: "Entrepôt / stockage", finance: "Institution financière",
  logistique: "Infrastructure logistique",
};

const norm = (s?: string | null): string =>
  String(s ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]/g, "");

const esc = (s: unknown): string =>
  String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c] as string));

// Fichier chargé une seule fois, partagé entre les rendus.
let CACHE: Promise<any[]> | null = null;
function charger(): Promise<any[]> {
  if (!CACHE) {
    CACHE = fetch("/data/Base_Economie.geojson")
      .then((r) => { if (!r.ok) throw new Error("Base_Economie"); return r.json(); })
      .then((j) => (Array.isArray(j?.features) ? j.features : []))
      .catch((e) => { CACHE = null; throw e; });
  }
  return CACHE;
}

export function useEconomieMap(mapRef: MutableRefObject<L.Map | null>, zone: Zone, actif: boolean) {
  const { region, district, commune } = zone;

  useEffect(() => {
    const m = mapRef.current;
    if (!actif || !m) return;

    let annule = false;
    let groupe: L.LayerGroup | null = null;

    if (!m.getPane("eco")) m.createPane("eco").style.zIndex = "470";

    charger()
      .then((features: any[]) => {
        if (annule) return;
        const dansZone = (p: any) =>
          (!region || norm(p?.region) === norm(region)) &&
          (!district || norm(p?.district) === norm(district)) &&
          (!commune || norm(p?.commune) === norm(commune));

        groupe = L.layerGroup();
        features
          .filter((f) => dansZone(f?.properties) && Array.isArray(f?.geometry?.coordinates))
          .forEach((f) => {
            const p = f.properties ?? {};
            const [lng, lat] = f.geometry.coordinates;
            L.circleMarker([lat, lng], {
              pane: "eco",
              radius: 5,
              color: "#fff",
              weight: 1,
              fillColor: COULEURS[p.type] ?? "#64748b",
              fillOpacity: 0.92,
            })
              .bindPopup(
                `<div style="font:13px/1.5 system-ui"><strong>${esc(p.nom ?? "—")}</strong><br/>` +
                `${esc(LIBELLES[p.type] ?? p.type)}` +
                (p.activite ? `<br/>${esc(p.activite)}` : "") +
                (p.commune ? `<br/>${esc(p.commune)}` : "") +
                `</div>`
              )
              .addTo(groupe!);
          });
        groupe.addTo(m);
      })
      .catch((e) => console.error("[économie] points :", e));

    return () => {
      annule = true;
      groupe?.remove();
    };
  }, [mapRef, region, district, commune, actif]);
}
