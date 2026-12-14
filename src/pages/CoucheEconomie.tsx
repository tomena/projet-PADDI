import { useEffect } from "react";
import type { MutableRefObject } from "react";
import L from "leaflet";
import {
  TYPES_ECO, COULEUR_INCONNUE, ZoneLieu, dansLieu, esc, chargerEconomie, libelleType,
} from "./economieCommun";

/**
 * Points économiques sur la carte partagée d'Analyse territoriale.
 * Actif uniquement sur l'onglet Économie. Les points suivent la zone sélectionnée
 * (région, district, commune) et sont retirés proprement en changeant d'onglet.
 * Couleurs et libellés viennent de economieCommun.ts, comme la légende.
 */
export function useEconomieMap(
  mapRef: MutableRefObject<L.Map | null>,
  zone: ZoneLieu,
  actif: boolean,
  lang: string = "fr",
) {
  const { region, district, commune } = zone;

  useEffect(() => {
    const m = mapRef.current;
    if (!actif || !m) return;

    let annule = false;
    let groupe: L.LayerGroup | null = null;

    if (!m.getPane("eco")) m.createPane("eco").style.zIndex = "470";

    chargerEconomie()
      .then((features: any[]) => {
        if (annule) return;
        const lieu: ZoneLieu = { region, district, commune };

        groupe = L.layerGroup();
        features
          .filter((f) => dansLieu(f?.properties, lieu) && Array.isArray(f?.geometry?.coordinates))
          .forEach((f) => {
            const p = f.properties ?? {};
            const [lng, lat] = f.geometry.coordinates;
            const style = TYPES_ECO[p.type];
            L.circleMarker([lat, lng], {
              pane: "eco",
              radius: 5,
              color: "#fff",
              weight: 1,
              fillColor: style?.couleur ?? COULEUR_INCONNUE,
              fillOpacity: 0.92,
            })
              .bindPopup(
                `<div style="font:13px/1.5 system-ui"><strong>${esc(p.nom ?? "—")}</strong><br/>` +
                `${esc(libelleType(p.type, lang))}` +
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
  }, [mapRef, region, district, commune, actif, lang]);
}
