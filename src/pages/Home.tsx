import { useCallback, useEffect, useRef, useState, type CSSProperties } from "react";
import type { Feature } from "geojson";
import { useNavigate } from "react-router-dom";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { useLanguage } from "../context/LanguageContext";
import { useTheme, ThemeToggle } from "../context/ThemeContext";
import {
  BookOpen, Phone, Leaf, Wallet, HeartHandshake, Landmark, Rocket,
  LayoutDashboard, RotateCcw,
} from "lucide-react";
import { text } from "./homeText";
import { lireRegion, memoriserRegion } from "../lib/regionChoisie";
import "./Home.css";

// Contenu du panneau de texte selon la région choisie.
// Les clés doivent être identiques au champ "name" du GeoJSON.
type Contenu = { titre: string; blocs: (string | string[])[]; conclusion: string };
type Textes = (typeof text)[keyof typeof text];

const REGIONS: Record<string, Partial<Record<string, Contenu>>> = {
  // "Analamanga": {
  //   fr: {
  //     titre: "La région Analamanga",
  //     blocs: ["Un paragraphe.", ["Point 1", "Point 2"]],
  //     conclusion: "Phrase de conclusion.",
  //   },
  // },
};

// Sans contenu pour la région (ou la langue), on affiche la présentation générale
function contenuPour(t: Textes, region: string | null, lang: string): Contenu {
  return (region ? REGIONS[region]?.[lang] : undefined) ?? {
    titre: t.presentation,
    blocs: [t.p1, t.p2, t.territories, t.p3, t.p4, t.features, t.p5, t.p6],
    conclusion: t.p7,
  };
}

const LANGS = ["mg", "fr", "en", "de"];

const ROUTES: Record<string, string> = {
  paddi: "/dashboard",
  environnement: "/dashboard/analyse-feux",
  cadre: "/dashboard/analyse-territoriale/environnement",
  societe: "/dashboard/analyse-social",
  economie: "/dashboard/analyse-economie",
  projets: "/dashboard/zones-brulees",
};

// Libellés propres à cette interface (à faire relire pour le malgache)
const UI = {
  fr: { dash: "Tableau de bord", modules: "Modules d'analyse", area: "Zone d'étude", all: "Madagascar (toutes les régions)", hint: "Choisissez une région sur la carte ou dans la liste.", topo: "Topographie", sat: "Satellite", reset: "Réinitialiser" },
  en: { dash: "Dashboard", modules: "Analysis modules", area: "Study area", all: "Madagascar (all regions)", hint: "Pick a region on the map or in the list.", topo: "Topography", sat: "Satellite", reset: "Reset" },
  de: { dash: "Dashboard", modules: "Analysemodule", area: "Untersuchungsgebiet", all: "Madagaskar (alle Regionen)", hint: "Wählen Sie eine Region auf der Karte oder in der Liste.", topo: "Topografie", sat: "Satellit", reset: "Zurücksetzen" },
  mg: { dash: "Tabilao", modules: "Sehatra fandalinana", area: "Faritra dinihina", all: "Madagasikara (faritra rehetra)", hint: "Misafidiana faritra eo amin'ny sarintany na ao amin'ny lisitra.", topo: "Topografia", sat: "Zanabolana", reset: "Avereno" },
};

const REGION_GEOJSON = "/data/24_Region_114_district_Mada.geojson";
const isRegion = (p: Record<string, unknown> = {}) =>
  String(p.admin_type ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim().toLowerCase() === "region";
const regionName = (f?: Feature): string => f?.properties?.name ?? "Région";

const esri = (layer: string) =>
  `https://server.arcgisonline.com/ArcGIS/rest/services/${layer}/MapServer/tile/{z}/{y}/{x}`;
const BASEMAPS = {
  topo: esri("World_Topo_Map"),
  sat: esri("World_Imagery"),
};
const ATTRIBUTIONS: Record<keyof typeof BASEMAPS, string> = {
  topo: "Tiles © Esri",
  sat: "Tiles © Esri",
};

const MADAGASCAR: L.LatLngBoundsLiteral = [[-25.9, 43.0], [-11.8, 50.7]];

// Marges pour que l'île reste visible à droite des panneaux flottants
const fitOptions = (): L.FitBoundsOptions => {
  const w = window.innerWidth;
  return w > 1100
    ? { paddingTopLeft: [270 + Math.min(520, Math.max(400, w * 0.34)), 70], paddingBottomRight: [20, 10] }
    : { padding: [10, 10] };
};

type Fond = keyof typeof BASEMAPS;

type MapProps = {
  region: string | null;
  recadrage: number;
  onSelect: (name: string) => void;
  onNames: (names: string[]) => void;
  basemap: Fond;
  dark: boolean;
};

function MadagascarMap({ region, recadrage, onSelect, onNames, basemap, dark }: MapProps) {
  const elRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const tileRef = useRef<L.TileLayer | null>(null);
  const layersRef = useRef(new Map<string, L.Polygon>());
  const regionRef = useRef(region);
  const coordsRef = useRef<HTMLOutputElement>(null);
  const labelRef = useRef<L.Tooltip | null>(null);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState<string | null>(null);
  regionRef.current = region;
  const darkRef = useRef(dark);
  darkRef.current = dark;

  const styleFor = (name: string): L.PathOptions => {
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
    const el = elRef.current;
    if (!el) return;
    const map = L.map(el, { zoomControl: false, minZoom: 5, maxZoom: 12, zoomSnap: 0.25 });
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
    ro.observe(el);
    let cancelled = false;

    fetch(REGION_GEOJSON)
      .then((r) => {
        if (!r.ok) throw new Error(`fichier introuvable (HTTP ${r.status})`);
        return r.json();
      })
      .then((data) => {
        if (cancelled) return;
        const features = ((data.features || []) as Feature[]).filter((f) => isRegion(f.properties ?? {}));
        if (!features.length) throw new Error("aucune région après le filtre (vérifiez admin_type)");
        L.geoJSON(features, {
          style: (f) => styleFor(regionName(f)),
          onEachFeature: (f, couche) => {
            const layer = couche as L.Polygon;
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
      .catch((err: Error) => !cancelled && setError(err.message));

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
    if (!map) return;
    tileRef.current?.remove();
    tileRef.current = L.tileLayer(BASEMAPS[basemap], { attribution: ATTRIBUTIONS[basemap], maxZoom: 18 }).addTo(map);
  }, [basemap]);

  useEffect(() => {
    const map = mapRef.current;
    if (!ready || !map) return;
    layersRef.current.forEach((layer, name) => layer.setStyle(styleFor(name)));
    const selected = region ? layersRef.current.get(region) : undefined;
    // Nom de la région choisie, affiché en permanence sur la carte
    labelRef.current?.remove();
    labelRef.current = selected && region
      ? L.tooltip({ permanent: true, direction: "center", className: "region-label" })
          .setLatLng(selected.getBounds().getCenter())
          .setContent(region)
          .addTo(map)
      : null;
    map.fitBounds(selected ? selected.getBounds() : MADAGASCAR, { ...fitOptions(), maxZoom: 8 });
  }, [region, ready, dark, recadrage]);

  return (
    <>
      <div ref={elRef} className="map-el" role="region" aria-label="Carte de Madagascar" />
      <output ref={coordsRef} className="coords" />
      {error && <div className="map-error" role="alert">Carte des régions indisponible : {error}.</div>}
    </>
  );
}

// Pop-up d'information sur la région : texte d'introduction uniquement
const WIKI_DOMAINE: Record<string, string> = { fr: "fr", en: "en", de: "de", mg: "mg" };
const INFO_LABEL: Record<string, string> = { fr: "Informations", en: "Information", de: "Informationen", mg: "Vaovao" };
const FERMER_LABEL: Record<string, string> = { fr: "Fermer", en: "Close", de: "Schließen", mg: "Hidio" };
type WikiPage = { title: string; extract?: string };

function RegionPopup({ region, lang, onClose }: { region: string; lang: string; onClose: () => void }) {
  const [page, setPage] = useState<WikiPage | null>(null);
  const [etat, setEtat] = useState<"chargement" | "ok" | "erreur">("chargement");

  useEffect(() => {
    let annule = false;
    setEtat("chargement");
    setPage(null);
    const params = new URLSearchParams({
      action: "query",
      generator: "search",
      gsrsearch: `${region} région Madagascar`,
      gsrlimit: "1",
      prop: "extracts",
      exintro: "1",
      explaintext: "1",
      exsentences: "6",
      format: "json",
      origin: "*",
    });
    const domaine = WIKI_DOMAINE[lang] ?? "fr";
    fetch(`https://${domaine}.wikipedia.org/w/api.php?${params}`)
      .then((r) => {
        if (!r.ok) throw new Error("réponse invalide");
        return r.json();
      })
      .then((data) => {
        if (annule) return;
        const trouvee = Object.values(data?.query?.pages ?? {})[0] as WikiPage | undefined;
        if (!trouvee?.extract) throw new Error("article introuvable");
        setPage(trouvee);
        setEtat("ok");
      })
      .catch(() => {
        if (!annule) setEtat("erreur");
      });
    return () => {
      annule = true;
    };
  }, [region, lang]);

  // Fermeture avec la touche Échap
  useEffect(() => {
    const surToucheEchap = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", surToucheEchap);
    return () => window.removeEventListener("keydown", surToucheEchap);
  }, [onClose]);

  return (
    <div className="region-overlay" onClick={onClose}>
      <div className="region-popup" role="dialog" aria-modal="true" aria-label={region} onClick={(e) => e.stopPropagation()}>
        <div className="region-popup-head">
          <h2>{region}</h2>
          <button type="button" className="region-close" onClick={onClose} aria-label={FERMER_LABEL[lang] ?? FERMER_LABEL.fr}>×</button>
        </div>
        {etat === "chargement" && <p className="region-muted">…</p>}
        {etat === "erreur" && <p className="region-muted">Informations indisponibles pour le moment.</p>}
        {etat === "ok" && page && <p>{page.extract}</p>}
      </div>
    </div>
  );
}

export default function Home() {
  const { lang, setLang } = useLanguage();
  const t = text[lang as keyof typeof text];
  const ui = UI[lang as keyof typeof UI] ?? UI.fr;
  const { theme } = useTheme();
  const dark = theme === "dark";
  const navigate = useNavigate();
  const [region, setRegion] = useState<string | null>(lireRegion);
  useEffect(() => {
    memoriserRegion(region);
  }, [region]);
  const [names, setNames] = useState<string[]>([]);
  // La pop-up s'ouvre à chaque nouvelle région choisie (pas au premier affichage)
  const [popupOuvert, setPopupOuvert] = useState(false);
  const premierRendu = useRef(true);
  useEffect(() => {
    if (premierRendu.current) {
      premierRendu.current = false;
      return;
    }
    setPopupOuvert(region !== null);
  }, [region]);
  const fermerPopup = useCallback(() => setPopupOuvert(false), []);
  const [recadrage, setRecadrage] = useState(0);
  const [basemap, setBasemap] = useState<Fond>(dark ? "sat" : "topo");
  const contenu = contenuPour(t, region, lang);

  // Retour à Madagascar entier, même après un zoom manuel
  const reinitialiser = () => {
    setRegion(null);
    setRecadrage((n) => n + 1);
  };

  // Le fond suit le thème : clair = topographie, sombre = satellite
  useEffect(() => {
    setBasemap(dark ? "sat" : "topo");
  }, [dark]);

  // La région choisie accompagne chaque module ouvert
  const open = (key: string) => {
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
            <button key={key} type="button" className="module" style={{ "--c": color } as CSSProperties} onClick={() => open(key)}>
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
          <button type="button" className="reset" onClick={reinitialiser}>
            <RotateCcw aria-hidden="true" />{ui.reset}
          </button>
          <div className="segmented" role="group">
            {(Object.keys(BASEMAPS) as Fond[]).map((key) => (
              <button key={key} type="button" aria-pressed={basemap === key} onClick={() => setBasemap(key)}>
                {ui[key]}
              </button>
            ))}
          </div>
        </div>
        <div className={`map-wrap ${basemap}`}>
          <MadagascarMap region={region} recadrage={recadrage} onSelect={setRegion} onNames={setNames} basemap={basemap} dark={dark} />
        </div>
      </main>

      <aside className="panel">
        {/* key : le texte revient en haut à chaque changement de région */}
        {(!region || REGIONS[region]?.[lang]) && <article key={region ?? "tout"}>
          <h3>{contenu.titre}</h3>
          {contenu.blocs.map((bloc, i) =>
            Array.isArray(bloc)
              ? <ul key={i}>{bloc.map((item) => <li key={item}>{item}</li>)}</ul>
              : <p key={i}>{bloc}</p>
          )}
          <p className="closing">{contenu.conclusion}</p>
        </article>}
        <div className="selection" aria-live="polite">
          <h2>{region ?? "Madagascar"}</h2>
          <p>{ui.hint}</p>
          <button type="button" className="secondary" disabled={!region} onClick={() => setPopupOuvert(true)}>
            {INFO_LABEL[lang] ?? INFO_LABEL.fr}
          </button>
          <button type="button" className="primary" onClick={() => open("paddi")}>
            <LayoutDashboard aria-hidden="true" />{region ? `${ui.dash} ${region}` : "PADDI"}
          </button>
        </div>
      </aside>
      {region && popupOuvert && <RegionPopup region={region} lang={lang} onClose={fermerPopup} />}
    </div>
  );
}
