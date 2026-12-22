import { useEffect, type RefObject } from "react";
import L from "leaflet";
import type { Feature, FeatureCollection } from "geojson";

/** Fichier placé dans public/data/ */
const URL_ROUTES = "/data/RN.geojson";

/** Numéros des routes nationales affichées */
const ROUTES_RETENUES = ["2", "4", "6", "7"];

const EPAISSEUR = 2.5;
const EPAISSEUR_SURVOL = 4.5;

type ProprietesRoute = {
  ref?: string;
  name?: string;
  from?: string;
  to?: string;
};

type Props = {
  mapRef: RefObject<L.Map | null>;
  pret: boolean;
  dark: boolean;
};

// Le fichier n'est lu qu'une seule fois, même si le composant est recréé
let cacheRoutes: Promise<FeatureCollection> | null = null;
const chargerRoutes = (): Promise<FeatureCollection> => {
  if (!cacheRoutes) {
    cacheRoutes = fetch(URL_ROUTES)
      .then((r) => {
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        return r.json() as Promise<FeatureCollection>;
      });
    cacheRoutes.catch(() => (cacheRoutes = null));
  }
  return cacheRoutes;
};

/** Vrai si la référence (ex. « RN 2 », « RN 7;RN 7a ») contient une route retenue. */
const estRetenue = (ref?: string): boolean =>
  (ref ?? "").split(";").some((morceau) => {
    const m = morceau.trim().match(/^RN\s*(\d+)[ab]?$/i);
    return !!m && ROUTES_RETENUES.includes(m[1]);
  });

/**
 * Routes nationales dessinées par Leaflet, sous le canevas des chefs-lieux.
 * Au survol, la route s'épaissit et affiche son numéro et ses extrémités.
 */
export default function RoutesNationales({ mapRef, pret, dark }: Props) {
  useEffect(() => {
    const map = mapRef.current;
    if (!pret || !map) return;

    let annule = false;
    let couche: L.GeoJSON | null = null;

    // Couleur du thème : encre foncée en clair, claire en sombre
    const couleur =
      getComputedStyle(map.getContainer()).getPropertyValue("--ink").trim() ||
      (dark ? "#e3edf2" : "#13232e");

    // Mention obligatoire des données OpenStreetMap (licence ODbL)
    map.attributionControl?.addAttribution("© OpenStreetMap contributors");

    chargerRoutes()
      .then((data) => {
        if (annule) return;
        const features = (data.features as Feature[]).filter((f) =>
          estRetenue((f.properties as ProprietesRoute | null)?.ref),
        );

        couche = L.geoJSON({ type: "FeatureCollection", features } as FeatureCollection, {
          style: { color: couleur, weight: EPAISSEUR, opacity: 0.85 },
          onEachFeature: (f, layer) => {
            const p = (f.properties ?? {}) as ProprietesRoute;
            const trajet = p.from || p.to ? ` : ${p.from ?? "?"} → ${p.to ?? "?"}` : "";
            layer.bindTooltip(`${p.ref ?? "Route nationale"}${trajet}`, {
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
      map.attributionControl?.removeAttribution("© OpenStreetMap contributors");
    };
  }, [pret, mapRef, dark]);

  return null;
}
