// src/lib/alias.ts
// Noms différents d'un même lieu : le premier de chaque groupe sert de forme de référence.
// Ajoute ici d'autres groupes quand un nom du filtre ne correspond pas à celui de la donnée.
const GROUPES: string[][] = [
  ["Tôlanaro", "Taolagnaro", "Taolanaro", "Tolagnaro"],
  ["Boeny", "Boeni"],
  ["Toliara I", "Toliary-I"],
  ["Ambato Boeny", "Ambato Boeni", "Ambato-Boeni", "AmbatoBoeni", "AmbatoBoeny"],
  ["Marovoay", "Marosakoa"],
];

const brut = (s: unknown) =>
  String(s ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();

const TABLE = new Map<string, string>();
GROUPES.forEach((g) => {
  const ref = brut(g[0]);
  g.forEach((nom) => TABLE.set(brut(nom), ref));
});

/** Normalise un nom (sans accents, sans casse) puis le ramène à sa forme de référence. */
export const norm = (s: unknown) => {
  const b = brut(s);
  return TABLE.get(b) ?? b;
};
