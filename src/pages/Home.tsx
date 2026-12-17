import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { useLanguage } from "../context/LanguageContext";
import {
  BookOpen,
  Phone,
  Leaf,
  Wallet,
  HeartHandshake,
  Landmark,
  Rocket,
  X,
} from "lucide-react";

import { text } from "./homeText"; // ton objet `text`, inchangé
import "./Home.css";

const LANGS = ["mg", "fr", "en", "de"];

// Chaque module ouvre une page existante du menu latéral.
const ROUTES = {
  paddi: "/dashboard",
  environnement: "/dashboard/analyse-feux",
  cadre: "/dashboard/analyse-territoriale/environnement",
  societe: "/dashboard/analyse-social",
  economie: "/dashboard/analyse-economie",
  projets: "/dashboard/zones-brulees",
};

// Fichier GeoJSON des régions (dans public/data/, servi à /data/)
const REGION_GEOJSON = "/data/24_Region_114_district_Mada.geojson";
// Filtre : ne garder que les régions, pas les 114 districts.
// Hypothèse (convention OpenStreetMap) : admin_level 4 = région. À adapter si ton fichier diffère.
const REGION_FILTER = (p) =>
  String(p.admin_type ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .toLowerCase() === "region";
// Propriété affichée comme nom de région (jamais @id)
const REGION_NAME_PROP = "name";

// Fonds de carte (comme sur les autres pages, sans CartoCDN)
const BASEMAPS = {
  topo: {
    label: "Topographie",
    url: "https://server.arcgisonline.com/ArcGIS/rest/services/World_Topo_Map/MapServer/tile/{z}/{y}/{x}",
    attribution: "Tiles © Esri",
    maxZoom: 18,
  },
  satellite: {
    label: "Satellite",
    url: "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
    attribution: "Tiles © Esri",
    maxZoom: 18,
  },
  osm: {
    label: "OpenStreetMap",
    url: "https://tile.openstreetmap.org/{z}/{x}/{y}.png",
    attribution: "© OpenStreetMap",
    maxZoom: 19,
  },
};

// Emprise approximative de Madagascar [[sud, ouest], [nord, est]]
const MADA_BOUNDS = [
  [-25.8, 42.9],
  [-11.8, 50.9],
];

// Lit une variable CSS du thème (les couleurs de la carte suivent le thème)
function cssVar(name, fallback) {
  const v = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  return v || fallback;
}

// Nom affiché : uniquement la propriété name (jamais @id)
function regionName(feature) {
  const p = feature.properties || {};
  return p[REGION_NAME_PROP] ?? "Région";
}

function MadagascarMap({ region, onSelect, basemap }) {
  const elRef = useRef(null);
  const mapRef = useRef(null);
  const tileRef = useRef(null);
  const geoRef = useRef(null);
  const [loadError, setLoadError] = useState(null);

  // Refs pour que les callbacks Leaflet voient toujours la dernière valeur
  const selectRef = useRef(onSelect);
  const regionRef = useRef(region);
  selectRef.current = onSelect;
  regionRef.current = region;

  const styleFor = (feature) => {
    const selected = regionName(feature) === regionRef.current;
    return selected
      ? {
          color: cssVar("--sel-stroke", "#ffb400"),
          weight: 3,
          fillColor: cssVar("--region-fill-sel", "#ffb400"),
          fillOpacity: 0.55,
        }
      : {
          color: cssVar("--region-stroke", "#ffffff"),
          weight: 1.2,
          fillColor: cssVar("--region-fill", "#0b46ad"),
          fillOpacity: 0.3,
        };
  };

  // Initialisation de la carte et des régions
  useEffect(() => {
    const map = L.map(elRef.current, {
      zoomControl: false,
      attributionControl: true,
      minZoom: 5,
      maxZoom: 10,
      maxBounds: L.latLngBounds(MADA_BOUNDS).pad(0.25),
    });
    map.fitBounds(MADA_BOUNDS, { padding: [10, 10] });
    L.control.zoom({ position: "bottomright" }).addTo(map);
    mapRef.current = map;

    // Le conteneur change de taille (layout, rotation) : Leaflet doit recalculer
    const ro = new ResizeObserver(() => map.invalidateSize());
    ro.observe(elRef.current);

    let cancelled = false;
    fetch(REGION_GEOJSON)
      .then((r) => {
        if (!r.ok) throw new Error(`fichier introuvable (HTTP ${r.status})`);
        return r.json();
      })
      .then((data) => {
        if (cancelled) return;
        const regions = {
          ...data,
          features: (data.features || []).filter((f) => REGION_FILTER(f.properties || {})),
        };
        if (regions.features.length === 0) {
          throw new Error("aucune région après le filtre (vérifie REGION_FILTER / admin_level)");
        }
        const layer = L.geoJSON(regions, {
          style: styleFor,
          onEachFeature: (feature, lyr) => {
            const name = regionName(feature);
            lyr.bindTooltip(name, { sticky: true, className: "region-tip" });
            lyr.on({
              mouseover: () => lyr.setStyle({ fillOpacity: 0.55 }),
              mouseout: () => layer.resetStyle(lyr),
              click: () => {
                selectRef.current(name);
                map.fitBounds(lyr.getBounds(), { padding: [30, 30], maxZoom: 8 });
              },
            });
          },
        }).addTo(map);
        geoRef.current = layer;
        map.invalidateSize();
      })
      .catch((err) => {
        console.error("Carte des régions :", err);
        if (!cancelled) setLoadError(err.message);
      });

    return () => {
      cancelled = true;
      ro.disconnect();
      map.remove();
      mapRef.current = null;
      tileRef.current = null;
      geoRef.current = null;
    };
  }, []);

  // Changement du fond de carte
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (tileRef.current) map.removeLayer(tileRef.current);
    const b = BASEMAPS[basemap];
    tileRef.current = L.tileLayer(b.url, {
      attribution: b.attribution,
      maxZoom: b.maxZoom,
    }).addTo(map);
  }, [basemap]);

  // Mise en évidence de la région sélectionnée
  useEffect(() => {
    regionRef.current = region;
    geoRef.current?.setStyle(styleFor);
  }, [region]);

  return (
    <>
      <div ref={elRef} className="map-el" role="region" aria-label="Carte de Madagascar" />
      {loadError && (
        <div className="map-error" role="alert">
          Carte des régions indisponible : {loadError}.
          <br />
          Vérifie le fichier <code>public/data/madagascar-regions.geojson</code>.
        </div>
      )}
    </>
  );
}

export default function Home() {
  const { lang, setLang } = useLanguage();
  const t = text[lang];
  const navigate = useNavigate();

  const [region, setRegion] = useState(null);
  const [basemap, setBasemap] = useState("topo");

  const open = (module) => {
    const known = module in ROUTES;
    navigate(known ? ROUTES[module] : "/dashboard", {
      state: { module: known ? module : "paddi" },
    });
  };

  // Le libellé central ouvre le tableau de bord PADDI, pour la région choisie le cas échéant
  const openPaddi = () => {
    navigate(ROUTES.paddi, {
      state: region ? { module: "paddi", region } : { module: "paddi" },
    });
  };

  // Les 5 modules sont disposés comme les îles éparses de Madagascar (position schématique, en %)
  const islands = [
    { key: "cadre", cls: "cadre", Icon: Landmark, label: t.cadre, x: 6, y: 68, labelPos: "top" },
    { key: "societe", cls: "soc", Icon: HeartHandshake, label: t.soc, x: 14, y: 74, labelPos: "bottom" },
    { key: "economie", cls: "eco", Icon: Wallet, label: t.eco, x: 32, y: 48, labelPos: "bottom" },
    { key: "environnement", cls: "env", Icon: Leaf, label: t.env, x: 56, y: 20, labelPos: "bottom" },
    { key: "projets", cls: "proj", Icon: Rocket, label: t.projet, x: 92, y: 40, labelPos: "bottom" },
  ];

  return (
    <div className="home-page">
      <div className="stage">
        <header className="home-header">
          <h1 className="home-title">
            <span>{t.title1}</span> <span>{t.title2}</span>
          </h1>

          <div className="lang" role="group" aria-label="Langue">
            {LANGS.map((code) => (
              <button
                key={code}
                type="button"
                className={lang === code ? "active" : ""}
                aria-pressed={lang === code}
                onClick={() => setLang(code)}
              >
                {code.toUpperCase()}
              </button>
            ))}
          </div>
        </header>

        <article className="info-card">
          <div className="info-header">
            <div className="info-icon" aria-hidden="true">i</div>
            <h2>{t.presentation}</h2>
          </div>

          <p>{t.p1}</p>
          <p>{t.p2}</p>
          <ul className="info-list">
            {t.territories.map((item, i) => (
              <li key={i}>{item}</li>
            ))}
          </ul>
          <p>{t.p3}</p>
          <p>{t.p4}</p>
          <ul className="info-list">
            {t.features.map((item, i) => (
              <li key={i}>{item}</li>
            ))}
          </ul>
          <p>{t.p5}</p>
          <p>{t.p6}</p>
          <p className="bold">{t.p7}</p>
        </article>

        <section className="map-wrap">
          <MadagascarMap region={region} onSelect={setRegion} basemap={basemap} />

          <div className="paddi-wrap">
            <button
              type="button"
              className={`paddi-badge ${region ? "is-region" : ""}`}
              onClick={openPaddi}
              aria-live="polite"
            >
              {region ?? "PADDI"}
            </button>
            {region && (
              <button
                type="button"
                className="region-clear"
                onClick={() => setRegion(null)}
                aria-label="Retour à PADDI"
              >
                <X aria-hidden="true" />
              </button>
            )}
          </div>

          <div className="basemaps" role="group" aria-label="Fond de carte">
            {Object.entries(BASEMAPS).map(([key, b]) => (
              <button
                key={key}
                type="button"
                className={basemap === key ? "active" : ""}
                aria-pressed={basemap === key}
                onClick={() => setBasemap(key)}
              >
                {b.label}
              </button>
            ))}
          </div>
        </section>

        <footer className="home-footer">
          <nav className="islands" aria-label="Modules">
            <div className="sea" aria-hidden="true" />
            {islands.map(({ key, cls, Icon, label, x, y, labelPos }) => (
              <button
                key={key}
                type="button"
                className={`island ${cls} label-${labelPos}`}
                style={{ left: `${x}%`, top: `${y}%` }}
                onClick={() => open(key)}
              >
                <Icon strokeWidth={2.2} aria-hidden="true" />
                <span>{label}</span>
              </button>
            ))}
          </nav>

          <div className="bottoms">
            <button type="button" className="bottom guide" onClick={() => open("guide")}>
              <BookOpen aria-hidden="true" />
              <strong>{t.guide}</strong>
            </button>
            <button type="button" className="bottom contact" onClick={() => open("contact")}>
              <Phone aria-hidden="true" />
              <strong>{t.contact}</strong>
            </button>
          </div>
        </footer>
      </div>
    </div>
  );
}
