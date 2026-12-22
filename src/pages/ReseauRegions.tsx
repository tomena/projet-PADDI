import { useEffect, useRef, type RefObject } from "react";
import L from "leaflet";

type ChefLieu = {
  ville: string;
  lat: number;
  lng: number;
  /** Chef-lieu de province : affiché plus grand */
  province?: boolean;
};

/**
 * Chef-lieu de chaque région.
 * Les clés doivent être identiques au champ "name" du GeoJSON des régions.
 * Coordonnées approximatives : à vérifier avant mise en production.
 */
export const CHEFS_LIEUX: Record<string, ChefLieu> = {
  "Analamanga": { ville: "Antananarivo", lat: -18.8792, lng: 47.5079, province: true },
  "Vakinankaratra": { ville: "Antsirabe", lat: -19.8659, lng: 47.0333 },
  "Itasy": { ville: "Miarinarivo", lat: -18.95, lng: 46.9 },
  "Bongolava": { ville: "Tsiroanomandidy", lat: -18.7667, lng: 46.05 },
  "Haute Matsiatra": { ville: "Fianarantsoa", lat: -21.4536, lng: 47.0857, province: true },
  "Matsiatra Ambony": { ville: "Fianarantsoa", lat: -21.4536, lng: 47.0857, province: true },
  "Amoron'i Mania": { ville: "Ambositra", lat: -20.5333, lng: 47.25 },
  "Vatovavy": { ville: "Mananjary", lat: -21.2167, lng: 48.3333 },
  "Fitovinany": { ville: "Manakara", lat: -22.1333, lng: 48.0167 },
  "Atsimo-Atsinanana": { ville: "Farafangana", lat: -22.8167, lng: 47.8333 },
  "Atsinanana": { ville: "Toamasina", lat: -18.1496, lng: 49.4023, province: true },
  "Alaotra-Mangoro": { ville: "Ambatondrazaka", lat: -17.8333, lng: 48.4167 },
  "Analanjirofo": { ville: "Fenoarivo Atsinanana", lat: -17.3667, lng: 49.4 },
  "Ambatosoa": { ville: "Maroantsetra", lat: -15.4333, lng: 49.7333 },
  "Sava": { ville: "Sambava", lat: -14.2667, lng: 50.1667 },
  "Diana": { ville: "Diego-Suarez", lat: -12.2787, lng: 49.2917, province: true },
  "Sofia": { ville: "Antsohihy", lat: -14.8833, lng: 47.9833 },
  "Boeny": { ville: "Mahajanga", lat: -15.7167, lng: 46.3167, province: true },
  "Betsiboka": { ville: "Maevatanana", lat: -16.95, lng: 46.8167 },
  "Melaky": { ville: "Maintirano", lat: -18.0667, lng: 44.0333 },
  "Menabe": { ville: "Morondava", lat: -20.2833, lng: 44.2833 },
  "Atsimo-Andrefana": { ville: "Toliara", lat: -23.35, lng: 43.6833, province: true },
  "Androy": { ville: "Ambovombe", lat: -25.1667, lng: 46.0833 },
  "Anosy": { ville: "Tolagnaro", lat: -25.0322, lng: 46.9833 },
  "Ihorombe": { ville: "Ihosy", lat: -22.4, lng: 46.1167 },
};

const COULEUR_CHOISIE = "#dc2626"; // rouge : point et nom du chef-lieu de la région choisie
const DUREE_ECLAT_MS = 700; // durée de l'anneau au survol
const PERIODE_CLIGNOTEMENT_MS = 1000; // période du clignotement

type Eclat = { origine: number; debut: number };

type Props = {
  mapRef: RefObject<L.Map | null>;
  pret: boolean;
  regionsRef: RefObject<Map<string, L.Polygon>>;
  region: string | null;
};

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
 * Chefs-lieux dessinés sur un canevas posé par-dessus la carte.
 * - Tous les chefs-lieux clignotent en or en permanence, faible amplitude, phases décalées.
 * - Les chefs-lieux de province sont plus grands, avec un contour blanc.
 * - Région choisie : son chef-lieu clignote en rouge, forte amplitude, et son nom s'affiche sans fond.
 * - Survol d'une région : anneau d'éclat et nom du chef-lieu dans une étiquette.
 */
export default function ReseauRegions({ mapRef, pret, regionsRef, region }: Props) {
  const regionRef = useRef(region);
  regionRef.current = region;

  useEffect(() => {
    const map = mapRef.current;
    const couches = regionsRef.current;
    if (!pret || !map || !couches) return;

    const noms = Object.keys(CHEFS_LIEUX).filter((n) => couches.has(n));
    const index = new Map(noms.map((n, i) => [n, i]));
    const points = noms.map((n) => L.latLng(CHEFS_LIEUX[n].lat, CHEFS_LIEUX[n].lng));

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

    let eclats: Eclat[] = [];
    let survol = -1;
    let rafId = 0;

    /** Étiquette avec fond, pour le survol. */
    const dessinerEtiquette = (texte: string, x: number, y: number, couleurFond: string, couleurTexte: string, couleurBord: string) => {
      ctx.font = "600 13px 'IBM Plex Sans', system-ui, sans-serif";
      const largeur = ctx.measureText(texte).width + 14;
      const hauteur = 22;
      ctx.globalAlpha = 0.95;
      ctx.fillStyle = couleurFond;
      ctx.fillRect(x, y - hauteur / 2, largeur, hauteur);
      ctx.strokeStyle = couleurBord;
      ctx.lineWidth = 1;
      ctx.strokeRect(x + 0.5, y - hauteur / 2 + 0.5, largeur - 1, hauteur - 1);
      ctx.globalAlpha = 1;
      ctx.fillStyle = couleurTexte;
      ctx.textBaseline = "middle";
      ctx.fillText(texte, x + 7, y);
    };

    /** Texte sans fond, avec un halo de la couleur de surface, comme le nom de région. */
    const dessinerTexteNu = (texte: string, x: number, y: number, couleurTexte: string, couleurHalo: string) => {
      ctx.font = "700 14px 'IBM Plex Sans', system-ui, sans-serif";
      ctx.textBaseline = "middle";
      ctx.globalAlpha = 1;
      ctx.shadowColor = couleurHalo;
      ctx.shadowBlur = 6;
      ctx.fillStyle = couleurTexte;
      ctx.fillText(texte, x, y);
      ctx.shadowBlur = 0;
      ctx.shadowColor = "transparent";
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
      const couleurOr = style.getPropertyValue("--sel").trim() || "#e8a317";
      const couleurSurface = style.getPropertyValue("--surface").trim() || "#ffffff";
      const couleurInk = style.getPropertyValue("--ink").trim() || "#13232e";
      const couleurLigne = style.getPropertyValue("--line").trim() || "#d5dee3";

      const ecran = points.map((p) => map.latLngToContainerPoint(p));
      const selection = regionRef.current ? index.get(regionRef.current) ?? -1 : -1;

      // Anneaux d'éclat au survol
      eclats = eclats.filter((e) => t - e.debut < DUREE_ECLAT_MS);
      for (const e of eclats) {
        const avancement = (t - e.debut) / DUREE_ECLAT_MS;
        const p = ecran[e.origine];
        ctx.globalAlpha = 1 - avancement;
        ctx.strokeStyle = couleurOr;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(p.x, p.y, 4 + avancement * 26, 0, Math.PI * 2);
        ctx.stroke();
      }

      // Chefs-lieux : clignotement permanent en or, agrandi pour les provinces, rouge si région choisie
      ecran.forEach((p, i) => {
        const chef = CHEFS_LIEUX[noms[i]];
        const phase = (Math.sin(((t / PERIODE_CLIGNOTEMENT_MS) + i * 0.13) * Math.PI * 2) + 1) / 2;
        const estChoisi = i === selection;
        const estProvince = chef.province === true;

        if (estChoisi) {
          // Clignotement rouge, forte amplitude
          ctx.globalAlpha = 0.2 + 0.8 * phase;
          ctx.fillStyle = COULEUR_CHOISIE;
          ctx.beginPath();
          ctx.arc(p.x, p.y, 4 + 12 * phase, 0, Math.PI * 2);
          ctx.fill();
        } else {
          // Clignotement or, faible amplitude ; plus grand pour les provinces
          const rayon = estProvince ? 6 + 3 * phase : 3 + 1.5 * phase;
          ctx.globalAlpha = 0.35 + 0.65 * phase;
          ctx.fillStyle = couleurOr;
          ctx.beginPath();
          ctx.arc(p.x, p.y, rayon, 0, Math.PI * 2);
          ctx.fill();
        }

        // Point fixe au centre
        ctx.globalAlpha = 1;
        if (estChoisi) {
          ctx.fillStyle = COULEUR_CHOISIE;
          ctx.beginPath();
          ctx.arc(p.x, p.y, 5, 0, Math.PI * 2);
          ctx.fill();
        } else if (estProvince) {
          // Contour blanc pour distinguer les chefs-lieux de province
          ctx.strokeStyle = "#ffffff";
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.arc(p.x, p.y, 4.5, 0, Math.PI * 2);
          ctx.stroke();
          ctx.fillStyle = couleurOr;
          ctx.beginPath();
          ctx.arc(p.x, p.y, 4.5, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.fillStyle = couleurOr;
          ctx.beginPath();
          ctx.arc(p.x, p.y, 3.5, 0, Math.PI * 2);
          ctx.fill();
        }
      });

      // Nom du chef-lieu de la région choisie : sans fond, couleur rouge
      if (selection >= 0) {
        const p = ecran[selection];
        dessinerTexteNu(CHEFS_LIEUX[noms[selection]].ville, p.x + 10, p.y + 14, COULEUR_CHOISIE, couleurSurface);
      }

      // Nom du chef-lieu au survol : étiquette avec fond
      if (survol >= 0) {
        const p = ecran[survol];
        dessinerEtiquette(CHEFS_LIEUX[noms[survol]].ville, p.x + 10, p.y - 14, couleurSurface, couleurInk, couleurLigne);
      }
      ctx.globalAlpha = 1;
    };

    const boucle = (t: number) => {
      dessiner(t);
      rafId = requestAnimationFrame(boucle);
    };
    rafId = requestAnimationFrame(boucle);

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
      if (i === survol) return;
      survol = i;
      if (i >= 0) eclats.push({ origine: i, debut: performance.now() });
    };

    const quitter = () => {
      survol = -1;
    };

    map.on("mousemove", surDeplacement);
    map.on("mouseout", quitter);

    return () => {
      cancelAnimationFrame(rafId);
      map.off("mousemove", surDeplacement);
      map.off("mouseout", quitter);
      canvas.remove();
    };
  }, [pret, mapRef, regionsRef]);

  return null;
}
