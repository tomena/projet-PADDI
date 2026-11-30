// scripts/generer-perte-regions.mjs
//
// Calcule la perte annuelle GFW de chaque région (via POST /api/gfw-perte)
// et écrit public/data/perte_regions.json.
//
// Usage (depuis la racine du projet, Node 18+) :
//   node scripts/generer-perte-regions.mjs
//
// Le script reprend là où il s'est arrêté : les régions déjà présentes dans
// le fichier ne sont pas recalculées. Ensuite, committer public/data/perte_regions.json.

import { readFile, writeFile } from "node:fs/promises";

const API = "https://projet-paddi.vercel.app/api/gfw-perte";
const SOURCE = "public/data/24_Region_114_district_Mada.geojson";
const SORTIE = "public/data/perte_regions.json";
const PAUSE_MS = 1500; // pour ne pas surcharger l'API GFW

// Même règle que dans la page Déforestation : niveau 4 = région (les districts sont au niveau 6)
const estRegion = (p) => {
  const niveau = String(p?.admin_leve ?? p?.admin_level ?? "");
  if (niveau) return niveau === "4";
  return String(p?.admin_type ?? "").toLowerCase().startsWith("reg");
};

let sortie = { seuil: 30, genere: null, regions: {} };
try {
  sortie = JSON.parse(await readFile(SORTIE, "utf8"));
} catch {
  console.log("Pas de fichier existant : création.");
}

const geo = JSON.parse(await readFile(SOURCE, "utf8"));
const regions = geo.features.filter((f) => estRegion(f.properties));
console.log(`${regions.length} régions trouvées.`);

for (const f of regions) {
  const nom = String(f.properties.name);

  if (sortie.regions[nom]) {
    console.log(`- ${nom} : déjà calculée`);
    continue;
  }

  const rep = await fetch(API, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ geometry: f.geometry }),
  });

  if (!rep.ok) {
    console.error(`! ${nom} : erreur ${rep.status}, on passe à la suivante`);
    continue;
  }

  const { annees } = await rep.json();
  sortie.regions[nom] = annees;
  sortie.genere = new Date().toISOString();

  // sauvegarde après chaque région : une interruption ne perd rien
  await writeFile(SORTIE, JSON.stringify(sortie, null, 2), "utf8");
  console.log(`✓ ${nom} : ${annees.length} années`);

  await new Promise((r) => setTimeout(r, PAUSE_MS));
}

console.log(`Terminé. ${Object.keys(sortie.regions).length} régions dans ${SORTIE}.`);
