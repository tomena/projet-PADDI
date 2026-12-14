import { useEffect, useMemo, useState } from "react";
import type React from "react";
import {
  PieChart, Pie, Cell, Tooltip, BarChart, Bar, LineChart, Line,
  XAxis, YAxis, CartesianGrid, ResponsiveContainer,
} from "recharts";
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

/** Lieu sélectionné (région, district, commune). Une valeur absente signifie « tout ». */
export type ZoneLieu = { region?: string | null; district?: string | null; commune?: string | null };

/* ================= COULEURS PARTAGÉES AVEC LA CARTE ================= */

/**
 * Couleurs des points économiques. La couche de carte (CoucheEconomie) doit utiliser
 * ces mêmes valeurs pour que la légende corresponde aux points affichés.
 */
export const COULEURS_ECO = {
  entreprise: "#2563eb",
  commerce: "#16a34a",
  artisan: "#f59e0b",
  cooperative: "#7c3aed",
  marche: "#db2777",
  infrastructure: "#0891b2",
} as const;

type Categorie = { cle: string; types: string[]; couleur: string; fr: string; en: string };

/** Catégories de la légende : chacune regroupe les types de la base économique. */
export const LEGENDE_CATEGORIES: Categorie[] = [
  { cle: "entreprise", types: ["entreprise"], couleur: COULEURS_ECO.entreprise, fr: "Entreprises", en: "Businesses" },
  { cle: "commerce", types: ["commerce"], couleur: COULEURS_ECO.commerce, fr: "Commerces", en: "Shops" },
  { cle: "artisan", types: ["artisan"], couleur: COULEURS_ECO.artisan, fr: "Artisans", en: "Craftspeople" },
  { cle: "cooperative", types: ["cooperative"], couleur: COULEURS_ECO.cooperative, fr: "Coopératives", en: "Cooperatives" },
  { cle: "marche", types: ["marche_communal", "marche_regional"], couleur: COULEURS_ECO.marche, fr: "Marchés", en: "Markets" },
  {
    cle: "infrastructure",
    types: ["transformation", "entrepot", "finance", "logistique"],
    couleur: COULEURS_ECO.infrastructure,
    fr: "Infrastructures",
    en: "Infrastructure",
  },
];

/* ================= TEXTES ================= */

const T: Record<"fr" | "en", Txt> = {
  fr: {
    kpiEnt: "Entreprises & établissements", kpiMarch: "Marchés recensés",
    unavailable: "Données indisponibles", notFilled: "Non renseigné", choose: "Choisissez une région, un district ou une commune.",
    b1: "Activités économiques", b2: "Agriculture et filières", b3: "Marchés et commercialisation", b4: "Infrastructures économiques",
    entreprises: "Entreprises", commerces: "Commerces", artisans: "Artisans", coops: "Coopératives",
    surface: "Superficie (ha)", production: "Production (t)", pointsCollecte: "Points de collecte", produits: "Produits",
    kpiProd: "Producteurs agricoles", kpiFil: "Filières",
    transfo: "Transformation", entrepots: "Entrepôts", finances: "Finance", logistique: "Logistique",
    selectProduct: "Produit", total: "Total",
    c1: "Répartition par district", c2: "Producteurs par filière", c3: "Production par filière", c5: "Répartition par district",
    voirListe: "Voir la liste", fermer: "Fermer",
    listeTitre: "Établissements recensés", colNom: "Nom", colActivite: "Activité", colCommune: "Commune", colDistrict: "District",
    legende: "Points économiques",
  },
  en: {
    kpiEnt: "Businesses & establishments", kpiMarch: "Markets recorded",
    unavailable: "Data unavailable", notFilled: "Not filled in", choose: "Choose a region, a district or a commune.",
    b1: "Economic activities", b2: "Agriculture and value chains", b3: "Markets and trade", b4: "Economic infrastructure",
    entreprises: "Businesses", commerces: "Shops", artisans: "Craftspeople", coops: "Cooperatives",
    surface: "Area (ha)", production: "Production (t)", pointsCollecte: "Collection points", produits: "Products",
    kpiProd: "Agricultural producers", kpiFil: "Value chains",
    transfo: "Processing", entrepots: "Warehouses", finances: "Finance", logistique: "Logistics",
    selectProduct: "Product", total: "Total",
    c1: "Breakdown by district", c2: "Producers by value chain", c3: "Production by value chain", c5: "Breakdown by district",
    voirListe: "View list", fermer: "Close",
    listeTitre: "Recorded establishments", colNom: "Name", colActivite: "Activity", colCommune: "Commune", colDistrict: "District",
    legende: "Economic points",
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

/** Vrai si l'enregistrement appartient au lieu sélectionné. */
const dansLieu = (p: any, z: ZoneLieu): boolean =>
  !!p &&
  (!z.region || norm(p.region) === norm(z.region)) &&
  (!z.district || norm(p.district) === norm(z.district)) &&
  (!z.commune || norm(p.commune) === norm(z.commune));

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

const PALETTE = ["#16a34a", "#2563eb", "#f59e0b", "#db2777", "#7c3aed", "#0891b2", "#65a30d", "#ea580c"];

/* ================= COMPOSANTS ================= */

function Kpi({ label, value, t }: { label: string; value: number | null; t: Txt }) {
  return (
    <div style={styles.kpi}>
      <div style={styles.kpiLabel}>{label}</div>
      {value === null ? (
        <div style={styles.na}>{t.unavailable}</div>
      ) : (
        <div style={styles.kpiValue}>{value.toLocaleString("fr-FR")}</div>
      )}
    </div>
  );
}

function Card({ icon, title, action, children }: { icon: React.ReactNode; title: string; action?: React.ReactNode; children: React.ReactNode }) {
  return (
    <div style={styles.card}>
      <div style={styles.cardHead}>
        <div style={styles.cardTitle}>{icon}<span>{title}</span></div>
        {action}
      </div>
      {children}
    </div>
  );
}

function Stat({ label, value, t }: { label: string; value: number | null; t: Txt }) {
  return (
    <div style={styles.stat}>
      <span style={styles.statLabel}>{label}</span>
      {value === null ? (
        <span style={styles.na}>{t.unavailable}</span>
      ) : (
        <span style={styles.statValue}>{value.toLocaleString("fr-FR")}</span>
      )}
    </div>
  );
}

/** Donut avec total au centre et liste de valeurs en dessous. */
function Donut({ data, t }: { data: { name: string; value: number | null }[]; t: Txt }) {
  const clean = data.filter(
    (d): d is { name: string; value: number } => d.value !== null && Number.isFinite(d.value) && d.value > 0 && d.name !== "—",
  );
  if (!clean.length) return <div style={styles.noData}>{t.unavailable}</div>;
  const total = clean.reduce((s, d) => s + d.value, 0);
  return (
    <div className="ec-donut">
      <div className="ec-donut-chart">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={clean}
              dataKey="value"
              nameKey="name"
              innerRadius="60%"
              outerRadius="92%"
              paddingAngle={2}
              stroke="none"
              isAnimationActive={false}
            >
              {clean.map((_, i) => <Cell key={i} fill={PALETTE[i % PALETTE.length]} />)}
            </Pie>
            <Tooltip formatter={(v: any) => `${Number(v).toLocaleString("fr-FR")} (${Math.round((Number(v) / total) * 100)} %)`} />
          </PieChart>
        </ResponsiveContainer>
        <div className="ec-donut-center">
          <b>{total.toLocaleString("fr-FR")}</b>
          <span>{t.total}</span>
        </div>
      </div>
      <ul className="ec-donut-leg">
        {clean.map((d, i) => (
          <li key={d.name}>
            <i style={{ background: PALETTE[i % PALETTE.length] }} />
            <span>{d.name}</span>
            <b>{d.value.toLocaleString("fr-FR")}</b>
          </li>
        ))}
      </ul>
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
          <Tooltip formatter={(v: any) => `${Number(v).toLocaleString("fr-FR")} ${unit}`} />
          <Bar dataKey="value" fill="#16a34a" radius={[4, 4, 0, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

/** Pop-up « feuille » : en-tête, tableau à lignes de séparation, pied de page. */
function ListeEtablissements({
  rows, titre, sous, t, onClose,
}: { rows: Feat[]; titre: string; sous: string; t: Txt; onClose: () => void }) {
  useEffect(() => {
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [onClose]);

  return (
    <div className="ec-ov" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="ec-modal" role="dialog" aria-modal="true" aria-labelledby="ec-liste-titre">
        <header className="ec-mh">
          <div>
            <h2 id="ec-liste-titre">{titre}</h2>
            <p>{sous}</p>
          </div>
          <button type="button" className="ec-x" onClick={onClose} aria-label={t.fermer}>×</button>
        </header>

        <div className="ec-mb">
          <table className="ec-table">
            <thead>
              <tr>
                <th className="ec-num">#</th>
                <th>{t.colNom}</th>
                <th>{t.colActivite}</th>
                <th>{t.colCommune}</th>
                <th>{t.colDistrict}</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((f, i) => (
                <tr key={i}>
                  <td className="ec-num">{i + 1}</td>
                  <td className="ec-strong">{f.properties?.nom ?? t.notFilled}</td>
                  <td>{f.properties?.activite ?? t.notFilled}</td>
                  <td>{f.properties?.commune ?? t.notFilled}</td>
                  <td>{f.properties?.district ?? t.notFilled}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <footer className="ec-mf">
          <span>{t.total} : {rows.length}</span>
          <button type="button" className="ec-btn" onClick={onClose}>{t.fermer}</button>
        </footer>
      </div>
    </div>
  );
}

/* ================= LÉGENDE DYNAMIQUE (À AFFICHER DANS LA CARTE) ================= */

/**
 * Légende des points économiques. Elle ne liste que les catégories présentes dans le lieu
 * sélectionné, avec leur nombre, et se met à jour avec la sélection.
 * À placer dans le conteneur de la carte (position relative), onglet Économie.
 */
export function LegendeEco({ lang, zone }: { lang: string; zone: ZoneLieu }) {
  const t: Txt = T[lang === "en" ? "en" : "fr"];
  const { data: geo } = useJSON<{ features: Feat[] }>("/data/Base_Economie.geojson");

  const items = useMemo(() => {
    const feats = dedupe(geo?.features ?? []).filter((f) => dansLieu(f.properties, zone));
    return LEGENDE_CATEGORIES
      .map((c) => ({ ...c, n: feats.filter((f) => c.types.includes(f.properties?.type)).length }))
      .filter((c) => c.n > 0);
  }, [geo, zone.region, zone.district, zone.commune]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!items.length) return null;
  const en = lang === "en";

  return (
    <div className="ec-legend">
      <style>{CSS}</style>
      <strong>{t.legende}</strong>
      {items.map((c) => (
        <span key={c.cle}>
          <i style={{ background: c.couleur }} />
          <span className="ec-legend-nom">{en ? c.en : c.fr}</span>
          <b>{c.n.toLocaleString(en ? "en-US" : "fr-FR")}</b>
        </span>
      ))}
    </div>
  );
}

/* ================= PANNEAU ================= */

export default function PanneauEconomie({ zone, lang }: { zone: ZoneSel; lang: Lang }) {
  const t: Txt = T[lang === "en" ? "en" : "fr"];
  // Tous les hooks sont appelés avant le retour conditionnel ci-dessous (règle des hooks).
  const [produitChoisi, setProduitChoisi] = useState("");
  const [listeOuverte, setListeOuverte] = useState(false);

  const { data: geo, error: geoError } = useJSON<{ features: Feat[] }>("/data/Base_Economie.geojson");
  const { data: prixData } = useJSON<PrixRow[]>("/data/Prix_Marches.json");

  const all = useMemo<Feat[]>(() => dedupe(geo?.features ?? []), [geo]);
  const prix = useMemo<PrixRow[]>(() => (Array.isArray(prixData) ? prixData : []), [prixData]);

  // Même périmètre que la zone sélectionnée dans la barre du haut (région, district ou commune).
  const filtered = useMemo(() => all.filter((f) => dansLieu(f.properties, zone)), [all, zone.region, zone.district, zone.commune]); // eslint-disable-line react-hooks/exhaustive-deps
  const prixZone = useMemo(() => prix.filter((p) => dansLieu(p, zone)), [prix, zone.region, zone.district, zone.commune]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!zone.niveau) return <p className="at-note">{t.choose}</p>;

  const byType = (...types: string[]): Feat[] => filtered.filter((f) => types.includes(f.properties?.type));

  /* --- Bandeau --- */
  const etabs = byType("entreprise", "commerce", "artisan", "cooperative", "transformation", "finance", "logistique");
  const marches = byType("marche_communal", "marche_regional");

  /* --- Répartition par district (ou commune si un district est choisi) --- */
  const niveauDetail = zone.district || zone.commune ? "commune" : "district";
  const repartition = (...types: string[]) => {
    const counts: Record<string, number> = {};
    byType(...types).forEach((f) => {
      const k = f.properties?.[niveauDetail] ?? "—";
      counts[k] = (counts[k] || 0) + 1;
    });
    return Object.entries(counts).map(([name, value]) => ({ name, value }));
  };
  const activitesParDistrict = repartition("entreprise", "commerce", "artisan", "cooperative");
  const infraParDistrict = repartition("transformation", "entrepot", "finance", "logistique");
  const n = (type: string) => byType(type).length || null;

  /* --- Bloc Agriculture --- */
  const producteurs = byType("producteur");
  const nbProducteurs = producteurs.length ? (numOrNull(producteurs, "producteurs") ?? producteurs.length) : null;
  const filieres = [...new Set(filtered.map((f) => f.properties?.filiere).filter(Boolean))] as string[];
  const nbFilieres = filieres.length || null;
  const surface = numOrNull(producteurs, "superficie_ha");
  const production = numOrNull(filtered, "production_t");
  const parFiliere = filieres.map((nom) => {
    const pts = filtered.filter((f) => f.properties?.filiere === nom);
    return { name: nom, producteurs: numOrNull(pts, "producteurs") ?? pts.length, production: numOrNull(pts, "production_t") };
  });

  /* --- Bloc Marchés --- */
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

  const zoneNom = zone.commune || zone.district || zone.region || "";

  return (
    <div className="ec-panel" style={styles.panel}>
      <style>{CSS}</style>

      {geoError && <div style={styles.error}>{t.unavailable}</div>}

      <div className="ec-kpis">
        <Kpi label={t.kpiEnt} value={etabs.length || null} t={t} />
        <Kpi label={t.kpiMarch} value={marches.length || null} t={t} />
      </div>

      <div className="ec-duo">
        <Card
          icon={<Building2 size={18} />}
          title={t.b1}
          action={etabs.length > 0 ? (
            <button type="button" className="ec-link" onClick={() => setListeOuverte(true)}>{t.voirListe}</button>
          ) : null}
        >
          <div className="ec-grid">
            <Stat label={t.entreprises} value={n("entreprise")} t={t} />
            <Stat label={t.commerces} value={n("commerce")} t={t} />
            <Stat label={t.artisans} value={n("artisan")} t={t} />
            <Stat label={t.coops} value={n("cooperative")} t={t} />
          </div>
          <div style={styles.subTitle}>{t.c1}</div>
          <Donut data={activitesParDistrict} t={t} />
        </Card>

        <Card icon={<Factory size={18} />} title={t.b4}>
          <div className="ec-grid">
            <Stat label={t.entrepots} value={n("entrepot")} t={t} />
            <Stat label={t.transfo} value={n("transformation")} t={t} />
            <Stat label={t.finances} value={n("finance")} t={t} />
            <Stat label={t.logistique} value={n("logistique")} t={t} />
          </div>
          <div style={styles.subTitle}>{t.c5}</div>
          <Donut data={infraParDistrict} t={t} />
        </Card>
      </div>

      <Card icon={<ShoppingBasket size={18} />} title={t.b3}>
        <div className="ec-grid">
          <Stat label={t.kpiMarch} value={marches.length || null} t={t} />
          <Stat label={t.pointsCollecte} value={n("collecte")} t={t} />
          <Stat label={t.produits} value={produits.length || null} t={t} />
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
                    {r.value === null ? <span style={styles.na}>{t.unavailable}</span> : `${r.value.toLocaleString("fr-FR")} ${r.unite ?? ""}`}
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

      <Card icon={<Sprout size={18} />} title={t.b2}>
        <div className="ec-grid">
          <Stat label={t.kpiProd} value={nbProducteurs} t={t} />
          <Stat label={t.kpiFil} value={nbFilieres} t={t} />
          <Stat label={t.surface} value={surface} t={t} />
          <Stat label={t.production} value={production} t={t} />
        </div>
        <div style={styles.subTitle}>{t.c2}</div>
        <MiniBar data={parFiliere.map((x) => ({ name: x.name, value: x.producteurs }))} t={t} />
        <div style={styles.subTitle}>{t.c3}</div>
        <MiniBar data={parFiliere.map((x) => ({ name: x.name, value: x.production }))} t={t} unit="t" />
      </Card>

      {listeOuverte && (
        <ListeEtablissements
          rows={etabs}
          titre={`${t.listeTitre} (${etabs.length})`}
          sous={zoneNom}
          t={t}
          onClose={() => setListeOuverte(false)}
        />
      )}
    </div>
  );
}

/* ================= CSS & STYLES (variables du thème) ================= */

const CSS = `
.ec-panel{display:flex;flex-direction:column;gap:8px;min-width:0}
.ec-kpis{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}
.ec-duo{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;align-items:start}
.ec-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px;margin-bottom:8px}

.ec-donut{display:flex;flex-direction:column;align-items:center;gap:10px}
.ec-donut-chart{position:relative;width:130px;height:130px;flex:none}
.ec-donut-center{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;pointer-events:none}
.ec-donut-center b{font-size:16px;font-weight:800;color:var(--text)}
.ec-donut-center span{font-size:10px;color:var(--text-3)}
.ec-donut-leg{list-style:none;margin:0;padding:0;width:100%;display:flex;flex-direction:column;gap:4px;font-size:12px}
.ec-donut-leg li{display:flex;align-items:center;gap:8px;padding-bottom:4px;border-bottom:1px solid var(--border-soft)}
.ec-donut-leg i{width:10px;height:10px;border-radius:3px;flex:none}
.ec-donut-leg span{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.ec-donut-leg b{font-weight:700}

.ec-link{border:0;background:none;padding:0;color:var(--title-green);font:inherit;font-size:12px;font-weight:700;cursor:pointer;text-decoration:underline;white-space:nowrap}
.ec-link:focus-visible,.ec-x:focus-visible,.ec-btn:focus-visible{outline:2px solid var(--title-green);outline-offset:2px}

.ec-legend{position:absolute;left:10px;bottom:34px;z-index:1000;display:flex;flex-direction:column;gap:4px;min-width:150px;max-width:60%;padding:8px 10px;border-radius:9px;background:var(--surface);color:var(--text);border:1px solid var(--border-soft);box-shadow:0 2px 8px rgba(0,0,0,.25);font-size:12px}
.ec-legend strong{font-size:11.5px;margin-bottom:2px}
.ec-legend span{display:flex;align-items:center;gap:8px}
.ec-legend i{width:11px;height:11px;border-radius:50%;flex:none;box-shadow:inset 0 0 0 1px rgba(0,0,0,.25)}
.ec-legend-nom{flex:1;white-space:nowrap}
.ec-legend b{font-weight:700;font-variant-numeric:tabular-nums}

.ec-ov{position:fixed;inset:0;z-index:5000;display:grid;place-items:center;padding:16px;background:rgba(0,0,0,.45)}
.ec-modal{width:min(860px,100%);max-height:85dvh;display:flex;flex-direction:column;background:var(--surface);color:var(--text);border:1px solid var(--border);border-radius:14px;box-shadow:0 20px 60px rgba(0,0,0,.35);overflow:hidden}
.ec-mh{display:flex;justify-content:space-between;align-items:flex-start;gap:12px;padding:16px 20px;border-bottom:2px solid var(--border)}
.ec-mh h2{margin:0;font-size:18px;font-weight:800;color:var(--title-green)}
.ec-mh p{margin:4px 0 0;font-size:12.5px;color:var(--text-3)}
.ec-x{border:0;background:transparent;font-size:24px;line-height:1;color:var(--text-2);cursor:pointer;padding:0 4px}
.ec-mb{overflow:auto;flex:1;min-height:0}
.ec-table{width:100%;border-collapse:collapse;font-size:12.5px}
.ec-table thead th{position:sticky;top:0;z-index:1;background:var(--surface-3);text-align:left;font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:.04em;color:var(--text-2);padding:9px 12px;border-bottom:2px solid var(--border)}
.ec-table td{padding:8px 12px;border-bottom:1px solid var(--border-soft);vertical-align:middle}
.ec-table tbody tr:nth-child(even) td{background:rgba(127,127,127,.06)}
.ec-table tbody tr:hover td{background:rgba(127,127,127,.12)}
.ec-table .ec-num{width:44px;text-align:right;color:var(--text-3);font-variant-numeric:tabular-nums}
.ec-table .ec-strong{font-weight:700}
.ec-mf{display:flex;justify-content:space-between;align-items:center;gap:10px;padding:10px 20px;border-top:1px solid var(--border);font-size:12px;color:var(--text-3)}
.ec-btn{padding:6px 14px;border-radius:8px;border:1px solid var(--border);background:var(--surface);color:var(--text);font:inherit;font-size:13px;font-weight:600;cursor:pointer}

@media (max-width:720px){
  .ec-duo{grid-template-columns:1fr}
  .ec-ov{padding:0}
  .ec-modal{width:100%;max-height:100dvh;height:100dvh;border-radius:0;border:0}
  .ec-table th:nth-child(5),.ec-table td:nth-child(5){display:none}
}
@media (prefers-reduced-motion:reduce){ .ec-panel *{transition:none !important;animation:none !important} }
`;

const styles: Record<string, React.CSSProperties> = {
  panel: { color: "var(--text)", fontFamily: "Inter, system-ui, sans-serif" },
  error: { padding: 8, borderRadius: 8, background: "var(--surface-3)", color: "var(--text-2)", fontSize: 11 },
  kpi: { background: "var(--surface)", border: "1px solid var(--border-soft)", borderRadius: 10, padding: 12, textAlign: "center", minWidth: 0 },
  kpiLabel: { fontSize: 11, fontWeight: 700, color: "var(--text-2)" },
  kpiValue: { fontSize: 22, fontWeight: 800, color: "var(--title-green)", marginTop: 2 },
  card: { background: "var(--surface)", borderRadius: 10, padding: 10, minWidth: 0, border: "1px solid var(--border-soft)" },
  cardHead: { display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, marginBottom: 8, flexWrap: "wrap" },
  cardTitle: { display: "flex", alignItems: "center", gap: 8, fontWeight: 800, color: "var(--title-green)" },
  stat: { background: "var(--surface-3)", borderRadius: 8, padding: "6px 8px", display: "flex", flexDirection: "column", gap: 2, minWidth: 0 },
  statLabel: { fontSize: 10, color: "var(--text-3)" },
  statValue: { fontSize: 15, fontWeight: 800 },
  na: { fontSize: 10, fontWeight: 500, color: "var(--text-3)" },
  subTitle: { fontSize: 11, fontWeight: 700, margin: "8px 0 6px", color: "var(--text-2)" },
  noData: { fontSize: 11, color: "var(--text-3)", padding: "10px 0", textAlign: "center" },
  list: { display: "flex", flexDirection: "column", gap: 4, maxHeight: 200, overflowY: "auto", marginTop: 6 },
  listRow: { display: "flex", justifyContent: "space-between", gap: 8, fontSize: 12, padding: "4px 6px", borderBottom: "1px solid var(--border-soft)", flexWrap: "wrap" },
  select: { padding: "4px 8px", borderRadius: 8, border: "1px solid var(--border)", background: "var(--surface)", color: "var(--text)", fontSize: 12 },
};
