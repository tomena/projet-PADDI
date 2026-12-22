import { useEffect, type RefObject } from "react";
import L from "leaflet";
import type { Feature, FeatureCollection } from "geojson";

/** Fichier placé dans public/data/ */
const URL_ROUTES = "/data/RN.geojson";

/** Numéros des routes nationales affichées */
const ROUTES_RETENUES = ["2", "4", "6", "7"];

const COULEUR_ROUTE = "#dc2626"; // rouge
const EPAISSEUR = 2.5;
const EPAISSEUR_SURVOL = 4.5;

type ProprietesRoute = {
  ref?: string;
};

type Props = {
  mapRef: RefObject<L.Map | null>;
  pret: boolean;
};

// Le fichier n'est lu qu'une seule fois, même si le composant est recréé
let cacheRoutes: Promise<FeatureCollection> | null = null;
const chargerRoutes = (): Promise<FeatureCollection> => {
  if (!cacheRoutes) {
    cacheRoutes = fetch(URL_ROUTES).then((r) => {
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      return r.json() as Promise<FeatureCollection>;
    });
    cacheRoutes.catch(() => (cacheRoutes = null));
  }
  return cacheRoutes;
};

/** Numéro de la route retenue (« 2 », « 4 », « 6 », « 7 »), ou null si elle n'est pas retenue. */
const numeroRetenu = (ref?: string): string | null => {
  for (const morceau of (ref ?? "").split(";")) {
    const m = morceau.trim().match(/^RN\s*(\d+)[ab]?$/i);
    if (m && ROUTES_RETENUES.includes(m[1])) return m[1];
  }
  return null;
};

/**
 * Routes nationales dessinées par Leaflet, sous le canevas des chefs-lieux.
 * Tracé rouge ; au survol, la route s'épaissit et affiche seulement son numéro (« RN 7 »).
 */
export default function RoutesNationales({ mapRef, pret }: Props) {
  useEffect(() => {
    const map = mapRef.current;
    if (!pret || !map) return;

    let annule = false;
    let couche: L.GeoJSON | null = null;

    // Mention obligatoire des données OpenStreetMap (licence ODbL)
    const attribution = "© OpenStreetMap contributors";
    map.attributionControl?.addAttribution(attribution);

    chargerRoutes()
      .then((data) => {
        if (annule) return;
        const features = (data.features as Feature[]).filter(
          (f) => numeroRetenu((f.properties as ProprietesRoute | null)?.ref) !== null,
        );

        couche = L.geoJSON({ type: "FeatureCollection", features } as FeatureCollection, {
          style: { color: COULEUR_ROUTE, weight: EPAISSEUR, opacity: 0.9 },
          onEachFeature: (f, layer) => {
            const numero = numeroRetenu((f.properties as ProprietesRoute | null)?.ref);
            layer.bindTooltip(`RN ${numero ?? ""}`.trim(), {
              sticky: true,
              className: "region-tip",
            });
            layer.on("mouseover", () => (layer as L.Path).setStyle({ weight: EPAISSEUR_SURVOL }));
            layer.on("mouseout", () => (layer as L.Path).setStyle({ weight: EPAISSEUR }));
          },
        }).addTo(map);
      })
      .catch((err: Error) => {
        console.warn(`Routes nationales indisponibles : ${err.message}`);
      });

    return () => {
      annule = true;
      couche?.remove();
      map.attributionControl?.removeAttribution(attribution);
    };
  }, [pret, mapRef]);

  return null;
}
