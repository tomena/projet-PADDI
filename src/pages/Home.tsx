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
import bgImg from "../assets/home-bg.png"; // fond environnemental derrière les textes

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

// Fichier GeoJSON (dans public/data/, servi à /data/)
const REGION_GEOJSON = "/data/24_Region_114_district_Mada.geojson";
// Ne garder que les régions : admin_type = « région » (insensible à la casse et aux accents)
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
};

// Emprise de la carte [[sud, ouest], [nord, est]] : Madagascar + mer autour
const MAP_BOUNDS = [
  [-26.5, 38.8],
  [-10.8, 55.5],
];

// Position géographique de chaque module, en pleine mer, autour de l'île [lat, lng]
const ANCHORS = {
  environnement: [-13.2, 43.4], // nord-ouest, canal du Mozambique (nord)
  societe: [-18.4, 40.4], // canal du Mozambique
  economie: [-24.9, 42.4], // sud-ouest
  cadre: [-16.6, 52.8], // océan Indien (est)
  projets: [-22.6, 52.4], // océan Indien (sud-est)
};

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

function MadagascarMap({ region, onSelect, basemap, islands, onOpen }) {
  const elRef = useRef(null);
  const mapRef = useRef(null);
  const tileRef = useRef(null);
  const geoRef = useRef(null);
  const [loadError, setLoadError] = useState(null);
  const [pos, setPos] = useState({});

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
      maxBounds: L.latLngBounds(MAP_BOUNDS).pad(0.2),
    });
    map.fitBounds(MAP_BOUNDS, { padding: [8, 8] });
    L.control.zoom({ position: "topright" }).addTo(map);
    mapRef.current = map;

    // Place chaque module à sa position géographique (recalculée à chaque déplacement)
    const project = () => {
      const size = map.getSize();
      const next = {};
      const m = 28; // marge : le bouton reste entièrement visible
      for (const [key, [lat, lng]] of Object.entries(ANCHORS)) {
        const p = map.latLngToContainerPoint([lat, lng]);
        next[key] = {
          x: Math.min(Math.max(p.x, m), size.x - m),
          y: Math.min(Math.max(p.y, m), size.y - m),
        };
      }
      setPos(next);
    };
    map.on("move zoom resize", project);
    project();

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
          throw new Error("aucune région après le filtre (vérifie admin_type)");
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
      map.off("move zoom resize", project);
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

      {islands.map(({ key, cls, Icon, label }) => {
        const p = pos[key];
        if (!p) return null;
        return (
          <button
            key={key}
            type="button"
            className={`island ${cls}`}
            style={{ left: p.x, top: p.y }}
            onClick={() => onOpen(key)}
          >
            <Icon strokeWidth={2.2} aria-hidden="true" />
            <span>{label}</span>
          </button>
        );
      })}

      {loadError && (
        <div className="map-error" role="alert">
          Carte des régions indisponible : {loadError}.
          <br />
          Vérifie le fichier <code>public/data/24_Region_114_district_Mada.geojson</code>.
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

  // Les 5 modules, placés en mer autour de Madagascar (voir ANCHORS)
  const islands = [
    { key: "cadre", cls: "cadre", Icon: Landmark, label: t.cadre },
    { key: "projets", cls: "proj", Icon: Rocket, label: t.projet },
    { key: "societe", cls: "soc", Icon: HeartHandshake, label: t.soc },
    { key: "economie", cls: "eco", Icon: Wallet, label: t.eco },
    { key: "environnement", cls: "env", Icon: Leaf, label: t.env },
  ];

  return (
    <div
      className="home-page"
      style={{
        backgroundImage: `linear-gradient(var(--veil-top), var(--veil-bottom)), url(${bgImg})`,
      }}
    >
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
          <MadagascarMap
            region={region}
            onSelect={setRegion}
            basemap={basemap}
            islands={islands}
            onOpen={open}
          />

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
