import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { useLanguage } from "../context/LanguageContext";
import { useTheme, ThemeToggle } from "../context/ThemeContext";
import {
  BookOpen, Phone, Leaf, Wallet, HeartHandshake, Landmark, Rocket,
  LayoutDashboard,
} from "lucide-react";
import { text } from "./homeText";
import { lireRegion, memoriserRegion } from "../lib/regionChoisie";
import "./Home.css";

const LANGS = ["mg", "fr", "en", "de"];

const ROUTES = {
  paddi: "/dashboard",
  environnement: "/dashboard/analyse-feux",
  cadre: "/dashboard/analyse-territoriale/environnement",
  societe: "/dashboard/analyse-social",
  economie: "/dashboard/analyse-economie",
  projets: "/dashboard/zones-brulees",
};

// Libellés propres à cette interface (à faire relire pour le malgache)
const UI = {
  fr: { dash: "Tableau de bord", modules: "Modules d'analyse", area: "Zone d'étude", all: "Madagascar (toutes les régions)", hint: "Choisissez une région sur la carte ou dans la liste.", topo: "Topographie", sat: "Satellite" },
  en: { dash: "Dashboard", modules: "Analysis modules", area: "Study area", all: "Madagascar (all regions)", hint: "Pick a region on the map or in the list.", topo: "Topography", sat: "Satellite" },
  de: { dash: "Dashboard", modules: "Analysemodule", area: "Untersuchungsgebiet", all: "Madagaskar (alle Regionen)", hint: "Wählen Sie eine Region auf der Karte oder in der Liste.", topo: "Topografie", sat: "Satellit" },
  mg: { dash: "Tabilao", modules: "Sehatra fandalinana", area: "Faritra dinihina", all: "Madagasikara (faritra rehetra)", hint: "Misafidiana faritra eo amin'ny sarintany na ao amin'ny lisitra.", topo: "Topografia", sat: "Zanabolana" },
};

const REGION_GEOJSON = "/data/24_Region_114_district_Mada.geojson";
const isRegion = (p = {}) =>
  String(p.admin_type ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim().toLowerCase() === "region";
const regionName = (f) => f.properties?.name ?? "Région";

const esri = (layer) =>
  `https://server.arcgisonline.com/ArcGIS/rest/services/${layer}/MapServer/tile/{z}/{y}/{x}`;
const BASEMAPS = { topo: esri("World_Topo_Map"), sat: esri("World_Imagery") };

const MADAGASCAR = [[-25.9, 43.0], [-11.8, 50.7]];

// Marges pour que l'île reste visible entre les panneaux flottants
const fitOptions = () => {
  const w = window.innerWidth;
  return w > 1100
    ? { paddingTopLeft: [250 + Math.min(420, Math.max(340, w * 0.28)), 70], paddingBottomRight: [20, 10] }
    : { padding: [10, 10] };
};

function MadagascarMap({ region, onSelect, onNames, basemap, dark }) {
  const elRef = useRef(null);
  const mapRef = useRef(null);
  const tileRef = useRef(null);
  const layersRef = useRef(new Map());
  const regionRef = useRef(region);
  const coordsRef = useRef(null);
  const labelRef = useRef(null);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState(null);
  regionRef.current = region;
  const darkRef = useRef(dark);
  darkRef.current = dark;

  const styleFor = (name) => {
    const selected = name === regionRef.current;
    const fill = darkRef.current ? "#60a5fa" : "#2563eb";
    return {
      color: selected ? "#e8a317" : "#ffffff",
      weight: selected ? 3 : 1,
      fillColor: selected ? "#e8a317" : fill,
      fillOpacity: selected ? 0.5 : 0.2,
    };
  };

  useEffect(() => {
    const map = L.map(elRef.current, { zoomControl: false, minZoom: 5, maxZoom: 12, zoomSnap: 0.25 });
    map.fitBounds(MADAGASCAR, fitOptions());
    L.control.zoom({ position: "bottomright" }).addTo(map);
    L.control.scale({ position: "bottomleft", imperial: false }).addTo(map);
    mapRef.current = map;

    map.on("mousemove", ({ latlng }) => {
      if (coordsRef.current) {
        coordsRef.current.textContent = `Lat ${latlng.lat.toFixed(4)}°  Lon ${latlng.lng.toFixed(4)}°`;
      }
    });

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
        const features = (data.features || []).filter((f) => isRegion(f.properties));
        if (!features.length) throw new Error("aucune région après le filtre (vérifiez admin_type)");
        L.geoJSON(features, {
          style: (f) => styleFor(regionName(f)),
          onEachFeature: (f, layer) => {
            const name = regionName(f);
            layersRef.current.set(name, layer);
            layer.bindTooltip(name, { sticky: true, className: "region-tip" });
            layer.on({
              mouseover: () => layer.setStyle({ fillOpacity: 0.55 }),
              mouseout: () => layer.setStyle(styleFor(name)),
              click: () => onSelect(name),
            });
          },
        }).addTo(map);
        onNames([...layersRef.current.keys()].sort((a, b) => a.localeCompare(b, "fr")));
        setReady(true);
      })
      .catch((err) => !cancelled && setError(err.message));

    return () => {
      cancelled = true;
      ro.disconnect();
      map.remove();
      mapRef.current = null;
      tileRef.current = null;
      layersRef.current.clear();
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    tileRef.current?.remove();
    tileRef.current = L.tileLayer(BASEMAPS[basemap], { attribution: "Tiles © Esri", maxZoom: 18 }).addTo(map);
  }, [basemap]);

  useEffect(() => {
    if (!ready) return;
    layersRef.current.forEach((layer, name) => layer.setStyle(styleFor(name)));
    const selected = layersRef.current.get(region);
    // Nom de la région choisie, affiché en permanence sur la carte
    labelRef.current?.remove();
    labelRef.current = selected
      ? L.tooltip({ permanent: true, direction: "center", className: "region-label" })
          .setLatLng(selected.getBounds().getCenter())
          .setContent(region)
          .addTo(mapRef.current)
      : null;
    mapRef.current.fitBounds(selected ? selected.getBounds() : MADAGASCAR, { ...fitOptions(), maxZoom: 8 });
  }, [region, ready, dark]);

  return (
    <>
      <div ref={elRef} className="map-el" role="region" aria-label="Carte de Madagascar" />
      <output ref={coordsRef} className="coords" />
      {error && <div className="map-error" role="alert">Carte des régions indisponible : {error}.</div>}
    </>
  );
}

export default function Home() {
  const { lang, setLang } = useLanguage();
  const t = text[lang];
  const ui = UI[lang] ?? UI.fr;
  const { theme } = useTheme();
  const dark = theme === "dark";
  const navigate = useNavigate();
  const [region, setRegion] = useState(lireRegion);
  useEffect(() => {
    memoriserRegion(region);
  }, [region]);
  const [names, setNames] = useState([]);
  const [basemap, setBasemap] = useState(dark ? "sat" : "topo");

  // Le fond suit le thème : clair = topographie, sombre = satellite
  useEffect(() => {
    setBasemap(dark ? "sat" : "topo");
  }, [dark]);

  // La région choisie accompagne chaque module ouvert
  const open = (key) => {
    const module = key in ROUTES ? key : "paddi";
    navigate(ROUTES[module], { state: region ? { module, region } : { module } });
  };

  const modules = [
    { key: "environnement", Icon: Leaf, label: t.env, color: "#3f9b63" },
    { key: "societe", Icon: HeartHandshake, label: t.soc, color: "#c0568a" },
    { key: "economie", Icon: Wallet, label: t.eco, color: "#c98d12" },
    { key: "cadre", Icon: Landmark, label: t.cadre, color: "#7c67c7" },
    { key: "projets", Icon: Rocket, label: t.projet, color: "#1b9aa6" },
  ];

  return (
    <div className={`home ${dark ? "dark" : ""}`}>
      <header className="topbar">
        <img className="logo" src={dark ? "/logo-paddi-sombre.svg" : "/logo-paddi.svg"} alt="SI.DDI" />
        <h1>{t.title1} {t.title2}</h1>
        <div className="actions">
          <ThemeToggle compact />
        <div className="segmented lang" role="group" aria-label="Langue">
          {LANGS.map((code) => (
            <button key={code} type="button" aria-pressed={lang === code} onClick={() => setLang(code)}>
              {code.toUpperCase()}
            </button>
          ))}
        </div>
        </div>
      </header>

      <nav className="rail" aria-label={ui.modules}>
        <h2>{ui.modules}</h2>
        <div className="modules">
          {modules.map(({ key, Icon, label, color }) => (
            <button key={key} type="button" className="module" style={{ "--c": color }} onClick={() => open(key)}>
              <Icon aria-hidden="true" />
              <span>{label}</span>
            </button>
          ))}
        </div>
        <div className="help">
          <button type="button" onClick={() => open("guide")}><BookOpen aria-hidden="true" />{t.guide}</button>
          <button type="button" onClick={() => open("contact")}><Phone aria-hidden="true" />{t.contact}</button>
        </div>
      </nav>

      <main className="workspace">
        <div className="toolbar">
          <label>
            {ui.area}
            <select value={region ?? ""} onChange={(e) => setRegion(e.target.value || null)}>
              <option value="">{ui.all}</option>
              {names.map((n) => <option key={n}>{n}</option>)}
            </select>
          </label>
          <div className="segmented" role="group">
            {Object.keys(BASEMAPS).map((key) => (
              <button key={key} type="button" aria-pressed={basemap === key} onClick={() => setBasemap(key)}>
                {ui[key]}
              </button>
            ))}
          </div>
        </div>
        <div className={`map-wrap ${basemap}`}>
          <MadagascarMap region={region} onSelect={setRegion} onNames={setNames} basemap={basemap} dark={dark} />
        </div>
      </main>

      <aside className="panel">
        <article>
          <h3>{t.presentation}</h3>
          <p>{t.p1}</p>
          <p>{t.p2}</p>
          <ul>{t.territories.map((item) => <li key={item}>{item}</li>)}</ul>
          <p>{t.p3}</p>
          <p>{t.p4}</p>
          <ul>{t.features.map((item) => <li key={item}>{item}</li>)}</ul>
          <p>{t.p5}</p>
          <p>{t.p6}</p>
          <p className="closing">{t.p7}</p>
        </article>
        <div className="selection" aria-live="polite">
          <h2>{region ?? "Madagascar"}</h2>
          <p>{ui.hint}</p>
          <button type="button" className="primary" onClick={() => open("paddi")}>
            <LayoutDashboard aria-hidden="true" />{region ? `${ui.dash} ${region}` : "PADDI"}
          </button>
        </div>
      </aside>
    </div>
  );
}
