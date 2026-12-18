// Données de pauvreté et de croissance par région (INSTAT), partagées entre l'accueil et l'analyse territoriale.
import { useEffect, useRef, useState, type RefObject } from "react";
import L from "leaflet";

export type Couche = "aucune" | "pauvrete" | "croissance";

export type EntreePauvrete = {
  nom: string;
  pauvrete: number | null;
  urbain: number | null;
  rural: number | null;
  rang: number | null;
  egalite: boolean;
  croissance: number | null;
};
export type DonneesPauvrete = { moyenneNationale: number; nbRangs: number; regions: EntreePauvrete[] };
export type IndexPauvrete = { index: Map<string, EntreePauvrete>; liste: EntreePauvrete[]; moyenne: number; nbRangs: number };

export const URL_PAUVRETE = "/data/pauvrete_regions.json";
const URL_REGIONS = "/data/24_Region_114_district_Mada.geojson";

/** Clé de jointure : sans accents, apostrophes, tirets ni espaces. « Atsimo-Atsinanana » = « Atsimo Atsinanana ». */
export const cleRegion = (s: string) =>
  s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-zA-Z]/g, "").toLowerCase();

export function indexerPauvrete(d: DonneesPauvrete): IndexPauvrete {
  const index = new Map<string, EntreePauvrete>();
  d.regions.forEach((r) => index.set(cleRegion(r.nom), r));
  const liste = d.regions.filter((r) => r.pauvrete != null).sort((a, b) => (b.pauvrete ?? 0) - (a.pauvrete ?? 0));
  return { index, liste, moyenne: d.moyenneNationale, nbRangs: d.nbRangs };
}

export const PALETTE: Record<Exclude<Couche, "aucune">, { seuils: number[]; couleurs: string[]; unite: string; titre: string }> = {
  pauvrete: {
    seuils: [60, 75, 85, 92],
    couleurs: ["#fde68a", "#fdba74", "#f97316", "#dc2626", "#7f1d1d"],
    unite: "% de pauvres",
    titre: "Taux de pauvreté (EPM 2021-2022)",
  },
  croissance: {
    seuils: [2.5, 3, 3.5, 4],
    couleurs: ["#e0f2fe", "#7dd3fc", "#38bdf8", "#0284c7", "#075985"],
    unite: "% par an",
    titre: "Croissance démographique (TCAM 1993-2018)",
  },
};

export const COUCHES: { key: Couche; label: string }[] = [
  { key: "aucune", label: "Aucune" },
  { key: "pauvrete", label: "Pauvreté" },
  { key: "croissance", label: "Croissance" },
];

/** Couleur d'une région selon la couche ; gris si la donnée manque. */
export function couleurCouche(couche: Couche, e: EntreePauvrete | undefined): string | null {
  if (couche === "aucune") return null;
  const valeur = !e ? null : couche === "pauvrete" ? e.pauvrete : e.croissance;
  if (valeur == null) return "#9ca3af";
  const p = PALETTE[couche];
  const k = p.seuils.findIndex((s) => valeur < s);
  return p.couleurs[k === -1 ? p.seuils.length : k];
}

let CHARGE: Promise<IndexPauvrete> | null = null;
export function chargerPauvrete(): Promise<IndexPauvrete> {
  if (!CHARGE) {
    CHARGE = fetch(URL_PAUVRETE)
      .then((r) => {
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        return r.json();
      })
      .then((j: DonneesPauvrete) => indexerPauvrete(j))
      .catch((e) => {
        CHARGE = null;
        throw e;
      });
  }
  return CHARGE;
}

const estRegion = (p: Record<string, unknown> = {}) =>
  String(p.admin_type ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim().toLowerCase() === "region";

/**
 * Dessine la couche régionale (pauvreté ou croissance) sous les limites de la carte.
 * À appeler dans le composant de la carte ; ne fait rien si `actif` est faux.
 */
export function usePauvreteCouche(mapRef: RefObject<L.Map | null>, couche: Couche, actif: boolean) {
  const [index, setIndex] = useState<IndexPauvrete | null>(null);
  const couchRef = useRef<L.GeoJSON | null>(null);

  useEffect(() => {
    chargerPauvrete().then(setIndex).catch(() => setIndex(null));
  }, []);

  useEffect(() => {
    couchRef.current?.remove();
    couchRef.current = null;
    const map = mapRef.current;
    if (!actif || couche === "aucune" || !map || !index) return;

    let annule = false;
    fetch(URL_REGIONS)
      .then((r) => r.json())
      .then((j) => {
        const m = mapRef.current;
        if (annule || !m) return;
        const feats = (j.features ?? []).filter((f: any) => estRegion(f.properties ?? {}));
        if (!m.getPane("pauvrete")) m.createPane("pauvrete").style.zIndex = "420";
        couchRef.current = L.geoJSON(feats, {
          pane: "pauvrete",
          style: (f) => ({
            color: "#ffffff",
            weight: 1,
            fillColor: couleurCouche(couche, index.index.get(cleRegion(String(f?.properties?.name ?? "")))) ?? "#9ca3af",
            fillOpacity: 0.7,
          }),
          onEachFeature: (f, layer) => {
            const nom = String(f.properties?.name ?? "");
            const e = index.index.get(cleRegion(nom));
            const v = couche === "pauvrete" ? e?.pauvrete : e?.croissance;
            const unite = couche === "pauvrete" ? " %" : " %/an";
            layer.bindTooltip(`${nom} : ${v != null ? v.toLocaleString("fr-FR") + unite : "non disponible"}`, { sticky: true });
          },
        }).addTo(m);
      })
      .catch(() => {});

    return () => {
      annule = true;
      couchRef.current?.remove();
      couchRef.current = null;
    };
  }, [mapRef, couche, actif, index]);

  return index;
}

/** Sélecteur Aucune / Pauvreté / Croissance. Utilise les classes de l'analyse territoriale. */
export function SelecteurCouche({ couche, onChange }: { couche: Couche; onChange: (c: Couche) => void }) {
  return (
    <div className="at-seg" role="group" aria-label="Couche de couleur">
      {COUCHES.map((c) => (
        <button key={c.key} type="button" aria-pressed={couche === c.key} onClick={() => onChange(c.key)}>
          {c.label}
        </button>
      ))}
    </div>
  );
}

/** Légende de la couche choisie, dans le style du bloc de carte de l'analyse. */
export function LegendePauvrete({ couche }: { couche: Exclude<Couche, "aucune"> }) {
  const p = PALETTE[couche];
  const libelles = [`< ${p.seuils[0]}`, ...p.seuils.slice(1).map((s, i) => `${p.seuils[i]}–${s}`), `≥ ${p.seuils[p.seuils.length - 1]}`];
  return (
    <div className="at-ctl at-legend" aria-label={p.titre}>
      <strong>{p.titre}</strong>
      <div style={{ display: "flex", height: 10, borderRadius: 5, overflow: "hidden" }}>
        {p.couleurs.map((c, i) => <i key={i} style={{ flex: 1, background: c }} title={libelles[i]} />)}
      </div>
      <span style={{ display: "flex", justifyContent: "space-between" }}>
        <span>{libelles[0]}</span>
        <span>{libelles[libelles.length - 1]}</span>
      </span>
      <span>{p.unite} · gris : non disponible</span>
    </div>
  );
}
