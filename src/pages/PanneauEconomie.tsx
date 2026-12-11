import { useEffect, useMemo, useState } from "react";
import type React from "react";
import { BarChart, Bar, LineChart, Line, XAxis, YAxis, Tooltip, CartesianGrid, ResponsiveContainer } from "recharts";
import { Building2, Sprout, ShoppingBasket, Factory } from "lucide-react";
import type { ZoneSel } from "./PanneauIndicateurs";
import type { Lang } from "./territoireTexts";

/* ================= TYPES ================= */

interface Feat {
  type: "Feature";
  geometry: { type: "Point"; coordinates: [number, number] };
  properties: Record<string, any>;
}

interface PrixRow {
  produit: string;
  unite?: string;
  date: string; // "AAAA-MM"
  prix: number | string;
  region?: string;
  district?: string;
  commune?: string;
  source?: string;
}

type Txt = Record<string, string>;

/* ================= TEXTES ================= */

const T: Record<"fr" | "en", Txt> = {
  fr: {
    kpiEnt: "Entreprises & établissements", kpiProd: "Producteurs agricoles", kpiMarch: "Marchés recensés", kpiFil: "Filières",
    unavailable: "Données indisponibles", notFilled: "Non renseigné", choose: "Choisissez une région, un district ou une commune.",
    b1: "Activités économiques", b2: "Agriculture et filières", b3: "Marchés et commercialisation", b4: "Infrastructures économiques",
    entreprises: "Entreprises", commerces: "Commerces", artisans: "Artisans", coops: "Coopératives",
    surface: "Superficie (ha)", production: "Production (t)", pointsCollecte: "Points de collecte", produits: "Produits",
    transfo: "Transformation", entrepots: "Entrepôts", finances: "Finance", logistique: "Logistique",
    listEtab: "Établissements recensés", selectProduct: "Produit", source: "Source", date: "Date",
    c1: "Activités par district", c2: "Producteurs par filière", c3: "Production par filière", c5: "Infrastructures par district",
    priceTrend: "Évolution des prix",
  },
  en: {
    kpiEnt: "Businesses & establishments", kpiProd: "Agricultural producers", kpiMarch: "Markets recorded", kpiFil: "Value chains",
    unavailable: "Data unavailable", notFilled: "Not filled in", choose: "Choose a region, a district or a commune.",
    b1: "Economic activities", b2: "Agriculture and value chains", b3: "Markets and trade", b4: "Economic infrastructure",
    entreprises: "Businesses", commerces: "Shops", artisans: "Craftspeople", coops: "Cooperatives",
    surface: "Area (ha)", production: "Production (t)", pointsCollecte: "Collection points", produits: "Products",
    transfo: "Processing", entrepots: "Warehouses", finances: "Finance", logistique: "Logistics",
    listEtab: "Recorded establishments", selectProduct: "Product", source: "Source", date: "Date",
    c1: "Activities by district", c2: "Producers by value chain", c3: "Production by value chain", c5: "Infrastructure by district",
    priceTrend: "Price trend",
  },
};

/* ================= OUTILS ================= */

const cache = new Map<string, unknown>();

function useJSON<T>(url: string) {
  const [data, setData] = useState<T | null>(() => (cache.has(url) ? (cache.get(url) as T) : null));
  const [error, setError] = useState(false);
  useEffect(() => {
    if (cache.has(url)) { setData(cache.get(url) as T); return; }
    let cancelled = false;
    fetch(url)
      .then((r) => { if (!r.ok) throw new Error(url); return r.json() as Promise<T>; })
      .then((d) => { cache.set(url, d); if (!cancelled) setData(d); })
      .catch(() => { if (!cancelled) setError(true); });
    return () => { cancelled = true; };
  }, [url]);
  return { data, error };
}

const norm = (s?: string | null): string =>
  String(s ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]/g, "");

const numOrNull = (list: Feat[], key: string): number | null => {
  const vals = list.map((f) => Number(f.properties?.[key])).filter((v) => Number.isFinite(v));
  return vals.length ? vals.reduce((a, b) => a + b, 0) : null;
};

const dedupe = (features: Feat[]): Feat[] => {
  const seen = new Set<string>();
  return features.filter((f) => {
    const p = f.properties ?? {};
    const k = String(p.id ?? `${p.type}|${p.nom}|${p.commune}`);
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
};

const fmt = (v: number | null | undefined, t: Txt): string =>
  v === null || v === undefined ? t.unavailable : Number(v).toLocaleString("fr-FR");

/* ================= COMPOSANTS ================= */

function Kpi({ label, value }: { label: string; value: string }) {
  return (
    <div style={styles.kpi}>
      <div style={styles.kpiLabel}>{label}</div>
      <div style={styles.kpiValue}>{value}</div>
    </div>
  );
}

function Card({ icon, title, children }: { icon: React.ReactNode; title: string; children: React.ReactNode }) {
  return (
    <div style={styles.card}>
      <div style={styles.cardTitle}>{icon}<span>{title}</span></div>
      {children}
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div style={styles.stat}>
      <span style={styles.statLabel}>{label}</span>
      <span style={styles.statValue}>{value}</span>
    </div>
  );
}

function MiniBar({ data, t, unit = "" }: { data: { name: string; value: number | null }[]; t: Txt; unit?: string }) {
  const clean = data.filter((d): d is { name: string; value: number } => d.value !== null && Number.isFinite(d.value));
  if (!clean.length) return <div style={styles.noData}>{t.unavailable}</div>;
  return (
    <div style={{ width: "100%", height: 170 }}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={clean} margin={{ top: 4, right: 8, left: 0, bottom: 30 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
          <XAxis dataKey="name" tick={{ fontSize: 10, fill: "var(--text-2)" }} angle={-30} textAnchor="end" interval={0} />
          <YAxis tick={{ fontSize: 10, fill: "var(--text-2)" }} />
          <Tooltip formatter={(v) => `${Number(v).toLocaleString("fr-FR")} ${unit}`} />
          <Bar dataKey="value" fill="#16a34a" radius={[4, 4, 0, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

/* ================= PANNEAU ================= */

export default function PanneauEconomie({ zone, lang }: { zone: ZoneSel; lang: Lang }) {
  const t: Txt = T[lang === "en" ? "en" : "fr"];
  // Tous les hooks sont appelés avant le retour conditionnel ci-dessous (règle des hooks).
  const [produitChoisi, setProduitChoisi] = useState("");

  const { data: geo, error: geoError } = useJSON<{ features: Feat[] }>("/data/Base_Economie.geojson");
  const { data: prixData } = useJSON<PrixRow[]>("/data/Prix_Marches.json");

  const all = useMemo<Feat[]>(() => dedupe(geo?.features ?? []), [geo]);
  const prix = useMemo<PrixRow[]>(() => (Array.isArray(prixData) ? prixData : []), [prixData]);

  // Même périmètre que la zone sélectionnée dans la barre du haut (région, district ou commune).
  const dansZone = (p?: { region?: string; district?: string; commune?: string }) =>
    !!p &&
    (!zone.region || norm(p.region) === norm(zone.region)) &&
    (!zone.district || norm(p.district) === norm(zone.district)) &&
    (!zone.commune || norm(p.commune) === norm(zone.commune));

  const filtered = useMemo(() => all.filter((f) => dansZone(f.properties)), [all, zone.region, zone.district, zone.commune]); // eslint-disable-line react-hooks/exhaustive-deps
  const prixZone = useMemo(() => prix.filter((p) => dansZone(p)), [prix, zone.region, zone.district, zone.commune]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!zone.niveau) return <p className="at-note">{t.choose}</p>;

  const byType = (...types: string[]): Feat[] => filtered.filter((f) => types.includes(f.properties?.type));

  /* --- Bandeau --- */
  const etabs = byType("entreprise", "commerce", "artisan", "cooperative", "transformation", "finance", "logistique");
  const producteurs = byType("producteur");
  const marches = byType("marche_communal", "marche_regional");
  const filieres = [...new Set(filtered.map((f) => f.properties?.filiere).filter(Boolean))] as string[];

  const nbProducteurs = producteurs.length ? (numOrNull(producteurs, "producteurs") ?? producteurs.length) : null;
  const nbFilieres = filieres.length || null;

  /* --- Bloc 1 --- */
  const activitesParDistrict = (() => {
    const key = zone.district || zone.commune ? "commune" : "district";
    const counts: Record<string, number> = {};
    byType("entreprise", "commerce", "artisan", "cooperative").forEach((f) => {
      const k = f.properties?.[key] ?? "—";
      counts[k] = (counts[k] || 0) + 1;
    });
    return Object.entries(counts).map(([name, value]) => ({ name, value }));
  })();

  /* --- Bloc 2 --- */
  const surface = numOrNull(producteurs, "superficie_ha");
  const production = numOrNull(filtered, "production_t");
  const parFiliere = filieres.map((nom) => {
    const pts = filtered.filter((f) => f.properties?.filiere === nom);
    return { name: nom, producteurs: numOrNull(pts, "producteurs") ?? pts.length, production: numOrNull(pts, "production_t") };
  });

  /* --- Bloc 3 --- */
  const produits = [...new Set(prixZone.map((p) => p.produit))].sort();
  const produitActif = produitChoisi && produits.includes(produitChoisi) ? produitChoisi : produits[0] ?? "";
  const serie = prixZone
    .filter((p) => p.produit === produitActif)
    .sort((a, b) => a.date.localeCompare(b.date))
    .map((p) => ({ name: p.date, value: Number(p.prix) }));
  const dernierPrix = produits.map((nom) => {
    const s = prixZone.filter((p) => p.produit === nom).sort((a, b) => b.date.localeCompare(a.date));
    return { name: nom, value: s[0] ? Number(s[0].prix) : null, unite: s[0]?.unite, date: s[0]?.date, source: s[0]?.source };
  });

  /* --- Bloc 4 --- */
  const infraParDistrict = (() => {
    const counts: Record<string, number> = {};
    byType("transformation", "entrepot", "finance", "logistique").forEach((f) => {
      const k = f.properties?.district ?? "—";
      counts[k] = (counts[k] || 0) + 1;
    });
    return Object.entries(counts).map(([name, value]) => ({ name, value }));
  })();

  const n = (type: string) => byType(type).length || null;

  return (
    <div className="ec-panel" style={styles.panel}>
      <style>{CSS}</style>

      {geoError && <div style={styles.error}>{t.unavailable}</div>}

      <div className="ec-kpis">
        <Kpi label={t.kpiEnt} value={fmt(etabs.length || null, t)} />
        <Kpi label={t.kpiProd} value={fmt(nbProducteurs, t)} />
        <Kpi label={t.kpiMarch} value={fmt(marches.length || null, t)} />
        <Kpi label={t.kpiFil} value={fmt(nbFilieres, t)} />
      </div>

      <Card icon={<Building2 size={18} />} title={t.b1}>
        <div className="ec-grid">
          <Stat label={t.entreprises} value={fmt(n("entreprise"), t)} />
          <Stat label={t.commerces} value={fmt(n("commerce"), t)} />
          <Stat label={t.artisans} value={fmt(n("artisan"), t)} />
          <Stat label={t.coops} value={fmt(n("cooperative"), t)} />
        </div>
        <div style={styles.subTitle}>{t.c1}</div>
        <MiniBar data={activitesParDistrict} t={t} />
        {etabs.length > 0 && (
          <div style={styles.list}>
            <div style={styles.subTitle}>{t.listEtab} ({etabs.length})</div>
            {etabs.slice(0, 40).map((f, i) => (
              <div key={i} style={styles.listRow}>
                <span style={{ fontWeight: 700 }}>{f.properties?.nom ?? t.notFilled}</span>
                <span style={{ color: "var(--text-3)" }}>{f.properties?.activite ?? t.notFilled} · {f.properties?.commune ?? t.notFilled}</span>
              </div>
            ))}
          </div>
        )}
      </Card>

      <Card icon={<Sprout size={18} />} title={t.b2}>
        <div className="ec-grid">
          <Stat label={t.kpiProd} value={fmt(nbProducteurs, t)} />
          <Stat label={t.kpiFil} value={fmt(nbFilieres, t)} />
          <Stat label={t.surface} value={fmt(surface, t)} />
          <Stat label={t.production} value={fmt(production, t)} />
        </div>
        <div style={styles.subTitle}>{t.c2}</div>
        <MiniBar data={parFiliere.map((x) => ({ name: x.name, value: x.producteurs }))} t={t} />
        <div style={styles.subTitle}>{t.c3}</div>
        <MiniBar data={parFiliere.map((x) => ({ name: x.name, value: x.production }))} t={t} unit="t" />
      </Card>

      <Card icon={<ShoppingBasket size={18} />} title={t.b3}>
        <div className="ec-grid">
          <Stat label={t.kpiMarch} value={fmt(marches.length || null, t)} />
          <Stat label={t.pointsCollecte} value={fmt(n("collecte"), t)} />
          <Stat label={t.produits} value={fmt(produits.length || null, t)} />
        </div>
        {produits.length > 0 ? (
          <>
            <div style={styles.subTitle}>
              {t.selectProduct} :{" "}
              <select style={styles.select} value={produitActif} onChange={(e) => setProduitChoisi(e.target.value)}>
                {produits.map((p) => <option key={p} value={p}>{p}</option>)}
              </select>
            </div>
            {serie.length > 1 ? (
              <div style={{ width: "100%", height: 170 }}>
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={serie}>
                    <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                    <XAxis dataKey="name" tick={{ fontSize: 10, fill: "var(--text-2)" }} />
                    <YAxis tick={{ fontSize: 10, fill: "var(--text-2)" }} />
                    <Tooltip />
                    <Line type="monotone" dataKey="value" stroke="#16a34a" strokeWidth={2} dot={false} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            ) : <div style={styles.noData}>{t.unavailable}</div>}
            <div style={styles.list}>
              {dernierPrix.map((r) => (
                <div key={r.name} style={styles.listRow}>
                  <span>{r.name}</span>
                  <span style={{ fontWeight: 700 }}>
                    {r.value === null ? t.unavailable : `${r.value.toLocaleString("fr-FR")} ${r.unite ?? ""}`}
                    {r.value !== null && (
                      <span style={{ fontWeight: 400, color: "var(--text-3)" }}> · {r.date ?? t.notFilled} · {r.source ?? t.notFilled}</span>
                    )}
                  </span>
                </div>
              ))}
            </div>
          </>
        ) : <div style={styles.noData}>{t.unavailable}</div>}
      </Card>

      <Card icon={<Factory size={18} />} title={t.b4}>
        <div className="ec-grid">
          <Stat label={t.entrepots} value={fmt(n("entrepot"), t)} />
          <Stat label={t.transfo} value={fmt(n("transformation"), t)} />
          <Stat label={t.finances} value={fmt(n("finance"), t)} />
          <Stat label={t.logistique} value={fmt(n("logistique"), t)} />
        </div>
        <div style={styles.subTitle}>{t.c5}</div>
        <MiniBar data={infraParDistrict} t={t} />
      </Card>
    </div>
  );
}

/* ================= CSS & STYLES (variables du thème) ================= */

const CSS = `
.ec-panel{display:flex;flex-direction:column;gap:8px;min-width:0}
.ec-kpis{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}
.ec-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px;margin-bottom:8px}
@media (min-width:1100px){ .ec-grid{grid-template-columns:repeat(4,minmax(0,1fr))} }
@media (prefers-reduced-motion:reduce){ .ec-panel *{transition:none !important;animation:none !important} }
`;

const styles: Record<string, React.CSSProperties> = {
  panel: { color: "var(--text)", fontFamily: "Inter, system-ui, sans-serif" },
  error: { padding: 8, borderRadius: 8, background: "var(--surface-3)", color: "var(--text-2)", fontSize: 12 },
  kpi: { background: "var(--surface-3)", borderRadius: 10, padding: 10, textAlign: "center", minWidth: 0 },
  kpiLabel: { fontSize: 11, fontWeight: 700, color: "var(--text-2)" },
  kpiValue: { fontSize: 20, fontWeight: 800, color: "var(--title-green)", marginTop: 2 },
  card: { background: "var(--surface)", borderRadius: 10, padding: 10, minWidth: 0, border: "1px solid var(--border-soft)" },
  cardTitle: { display: "flex", alignItems: "center", gap: 8, fontWeight: 800, color: "var(--title-green)", marginBottom: 8 },
  stat: { background: "var(--surface-3)", borderRadius: 8, padding: "6px 8px", display: "flex", flexDirection: "column", gap: 2, minWidth: 0 },
  statLabel: { fontSize: 10, color: "var(--text-3)" },
  statValue: { fontSize: 15, fontWeight: 800 },
  subTitle: { fontSize: 11, fontWeight: 700, margin: "8px 0 4px", color: "var(--text-2)" },
  noData: { fontSize: 12, color: "var(--text-3)", padding: "12px 0", textAlign: "center" },
  list: { display: "flex", flexDirection: "column", gap: 4, maxHeight: 200, overflowY: "auto", marginTop: 6 },
  listRow: { display: "flex", justifyContent: "space-between", gap: 8, fontSize: 12, padding: "4px 6px", borderBottom: "1px solid var(--border-soft)", flexWrap: "wrap" },
  select: { padding: "4px 8px", borderRadius: 8, border: "1px solid var(--border)", background: "var(--surface)", color: "var(--text)", fontSize: 12 },
};
