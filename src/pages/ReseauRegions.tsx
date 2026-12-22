import { useEffect, type RefObject } from "react";
import L from "leaflet";

/**
 * Chef-lieu de chaque région : [latitude, longitude].
 * Les clés doivent être identiques au champ "name" du GeoJSON des régions.
 * Coordonnées approximatives : à vérifier avant mise en production.
 */
export const CHEFS_LIEUX: Record<string, [number, number]> = {
  "Analamanga": [-18.8792, 47.5079],
  "Vakinankaratra": [-19.8659, 47.0333],
  "Itasy": [-18.95, 46.9],
  "Bongolava": [-18.7667, 46.05],
  "Haute Matsiatra": [-21.4536, 47.0857],
  "Amoron'i Mania": [-20.5333, 47.25],
  "Vatovavy": [-21.2167, 48.3333],
  "Fitovinany": [-22.1333, 48.0167],
  "Atsimo-Atsinanana": [-22.8167, 47.8333],
  "Atsinanana": [-18.1496, 49.4023],
  "Alaotra-Mangoro": [-17.8333, 48.4167],
  "Analanjirofo": [-17.3667, 49.4],
  "Sava": [-14.2667, 50.1667],
  "Diana": [-12.2787, 49.2917],
  "Sofia": [-14.8833, 47.9833],
  "Boeny": [-15.7167, 46.3167],
  "Betsiboka": [-16.95, 46.8167],
  "Melaky": [-18.0667, 44.0333],
  "Menabe": [-20.2833, 44.2833],
  "Atsimo-Andrefana": [-23.35, 43.6833],
  "Androy": [-25.1667, 46.0833],
  "Anosy": [-25.0322, 46.9833],
  "Ihorombe": [-22.4, 46.1167],
};

const VOISINS = 3; // chaque chef-lieu est relié à ses 3 plus proches voisins
const PAS_MS = 120; // délai de propagation entre deux chefs-lieux voisins
const DUREE_MS = 900; // durée d'un éclat sur un nœud
const DUREE_VIE_MS = 3000; // durée de vie totale d'une propagation

type Propagation = { origine: number; debut: number };

type Props = {
  mapRef: RefObject<L.Map | null>;
  pret: boolean;
  regionsRef: RefObject<Map<string, L.Polygon>>;
};

/** Nombre de sauts minimum entre chaque paire de nœuds (parcours en largeur). */
function distancesEntreNoeuds(adj: number[][]): number[][] {
  return adj.map((_, depart) => {
    const d = adj.map(() => Infinity);
    d[depart] = 0;
    const file = [depart];
    for (let k = 0; k < file.length; k++) {
      const u = file[k];
      for (const v of adj[u]) {
        if (d[v] === Infinity) {
          d[v] = d[u] + 1;
          file.push(v);
        }
      }
    }
    return d;
  });
}

/** Extrait les anneaux (listes de sommets) d'un polygone Leaflet, simple ou multiple. */
function anneauxDe(x: unknown): L.LatLng[][] {
  if (!Array.isArray(x) || x.length === 0) return [];
  if (x[0] instanceof L.LatLng) return [x as L.LatLng[]];
  return x.flatMap(anneauxDe);
}

/** Test de rayon : le point est-il dans l'anneau ? */
function dansAnneau(p: L.LatLng, anneau: L.LatLng[]): boolean {
  let dedans = false;
  for (let i = 0, j = anneau.length - 1; i < anneau.length; j = i++) {
    const a = anneau[i];
    const b = anneau[j];
    if (
      a.lat > p.lat !== b.lat > p.lat &&
      p.lng < ((b.lng - a.lng) * (p.lat - a.lat)) / (b.lat - a.lat) + a.lng
    ) {
      dedans = !dedans;
    }
  }
  return dedans;
}

/**
 * Réseau des chefs-lieux dessiné sur un canevas posé par-dessus la carte.
 * Au survol d'une région, une propagation part de son chef-lieu et se diffuse
 * le long du réseau, avec un anneau qui s'agrandit sur chaque nœud touché.
 */
export default function ReseauRegions({ mapRef, pret, regionsRef }: Props) {
  useEffect(() => {
    const map = mapRef.current;
    const couches = regionsRef.current;
    if (!pret || !map || !couches) return;

    const noms = Object.keys(CHEFS_LIEUX).filter((n) => couches.has(n));
    const index = new Map(noms.map((n, i) => [n, i]));
    const points = noms.map((n) => L.latLng(CHEFS_LIEUX[n][0], CHEFS_LIEUX[n][1]));

    // Liaisons : chaque point vers ses plus proches voisins (dans les deux sens)
    const voisins = points.map(() => new Set<number>());
    points.forEach((p, i) => {
      points
        .map((q, j) => ({ j, d: i === j ? Infinity : Math.hypot(p.lat - q.lat, p.lng - q.lng) }))
        .sort((a, b) => a.d - b.d)
        .slice(0, VOISINS)
        .forEach(({ j }) => {
          voisins[i].add(j);
          voisins[j].add(i);
        });
    });
    const adj = voisins.map((s) => [...s]);
    const aretes: [number, number][] = [];
    adj.forEach((vs, i) => vs.forEach((j) => { if (i < j) aretes.push([i, j]); }));
    const sauts = distancesEntreNoeuds(adj);

    // Canevas au-dessus de la carte, sans interaction souris
    const canvas = document.createElement("canvas");
    canvas.setAttribute("aria-hidden", "true");
    Object.assign(canvas.style, {
      position: "absolute",
      inset: "0",
      width: "100%",
      height: "100%",
      pointerEvents: "none",
      zIndex: "450",
    });
    map.getContainer().appendChild(canvas);
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      canvas.remove();
      return;
    }

    let propagations: Propagation[] = [];
    let courant = -1;
    let rafId = 0;

    /** Intensité (0 à 1) d'un nœud à l'instant t, due à toutes les propagations. */
    const intensite = (noeud: number, t: number): number => {
      let max = 0;
      for (const p of propagations) {
        const delai = sauts[p.origine][noeud];
        if (!Number.isFinite(delai)) continue;
        const age = t - p.debut - delai * PAS_MS;
        if (age < 0 || age > DUREE_MS) continue;
        max = Math.max(max, 1 - age / DUREE_MS);
      }
      return max;
    };

    const dessiner = (t: number) => {
      const taille = map.getSize();
      const dpr = window.devicePixelRatio || 1;
      if (canvas.width !== taille.x * dpr || canvas.height !== taille.y * dpr) {
        canvas.width = taille.x * dpr;
        canvas.height = taille.y * dpr;
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, taille.x, taille.y);

      // Couleurs du thème (définies dans .home et .home.dark)
      const style = getComputedStyle(canvas);
      const couleurVert = style.getPropertyValue("--vert").trim() || "#1f6b47";
      const couleurSel = style.getPropertyValue("--sel").trim() || "#e8a317";

      const ecran = points.map((p) => map.latLngToContainerPoint(p));
      const activite = noms.map((_, i) => intensite(i, t));

      // Liaisons : faibles au repos, éclairées quand une extrémité s'active
      ctx.strokeStyle = couleurVert;
      ctx.lineWidth = 1.2;
      for (const [i, j] of aretes) {
        ctx.globalAlpha = 0.25 + 0.6 * Math.max(activite[i], activite[j]);
        ctx.beginPath();
        ctx.moveTo(ecran[i].x, ecran[i].y);
        ctx.lineTo(ecran[j].x, ecran[j].y);
        ctx.stroke();
      }

      // Chefs-lieux : anneau qui s'agrandit puis point qui s'allume
      ecran.forEach((p, i) => {
        const a = activite[i];
        if (a > 0) {
          ctx.globalAlpha = a * 0.8;
          ctx.strokeStyle = couleurSel;
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.arc(p.x, p.y, 6 + (1 - a) * 26, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.globalAlpha = 0.8 + 0.2 * a;
        ctx.fillStyle = a > 0.05 ? couleurSel : couleurVert;
        ctx.beginPath();
        ctx.arc(p.x, p.y, 3 + 3 * a, 0, Math.PI * 2);
        ctx.fill();
      });
      ctx.globalAlpha = 1;
    };

    const boucle = (t: number) => {
      propagations = propagations.filter((p) => t - p.debut < DUREE_VIE_MS);
      dessiner(t);
      rafId = propagations.length ? requestAnimationFrame(boucle) : 0;
    };

    const relancer = () => {
      if (!rafId) rafId = requestAnimationFrame(boucle);
    };

    /** Index de la région sous le point, ou -1. */
    const regionSous = (p: L.LatLng): number => {
      for (const [nom, couche] of couches) {
        const i = index.get(nom);
        if (i === undefined || !couche.getBounds().contains(p)) continue;
        if (anneauxDe(couche.getLatLngs()).some((a) => dansAnneau(p, a))) return i;
      }
      return -1;
    };

    const surDeplacement = (e: L.LeafletMouseEvent) => {
      const i = regionSous(e.latlng);
      if (i === courant) return;
      courant = i;
      if (i >= 0) {
        propagations.push({ origine: i, debut: performance.now() });
        relancer();
      }
    };

    const quitter = () => {
      courant = -1;
    };

    const redessiner = () => dessiner(performance.now());

    map.on("mousemove", surDeplacement);
    map.on("mouseout", quitter);
    map.on("move zoom resize", redessiner);
    redessiner();

    return () => {
      cancelAnimationFrame(rafId);
      map.off("mousemove", surDeplacement);
      map.off("mouseout", quitter);
      map.off("move zoom resize", redessiner);
      canvas.remove();
    };
  }, [pret, mapRef, regionsRef]);

  return null;
}
