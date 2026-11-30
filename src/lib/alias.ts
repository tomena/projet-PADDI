// Noms différents d'un même lieu : le premier de chaque groupe sert de forme de référence.
const GROUPES: string[][] = [
  ["Tôlanaro", "Taolagnaro", "Taolanaro", "Tolagnaro"],
  // ajoute d'autres groupes ici, par exemple :
  // ["Boeny", "Boeni"],
];

const brut = (s: unknown) =>
  String(s ?? "")
    .normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();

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
