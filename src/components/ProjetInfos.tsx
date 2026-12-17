/**
 * ProjetInfos.tsx — dates et statut d'un projet, pour la fenêtre de mise à jour des zones d'intervention.
 *
 * Les dates et le statut sont enregistrés sur chaque entrée (feature) du projet, dans les champs
 * « debut », « fin » et « statut ». C'est ce que lit le panneau « Projet de développement ».
 *
 * Format des dates : mois saisi (AAAA-MM), compatible avec fmtMois() du panneau.
 */
import { useMemo } from "react";

export type Statut = "" | "cours" | "termine" | "suspendu";
export type Infos = { debut: string; fin: string; statut: Statut };

export const INFOS_VIDES: Infos = { debut: "", fin: "", statut: "" };

const STATUTS: { v: Statut; label: string }[] = [
  { v: "", label: "Non renseigné" },
  { v: "cours", label: "En cours" },
  { v: "termine", label: "Terminé" },
  { v: "suspendu", label: "Suspendu" },
];

type Entree = { properties: Record<string, any> };

/** Lit les dates et le statut d'un projet (première valeur renseignée parmi ses entrées). */
export function infosDepuis(entrees: Entree[], projetId: string): Infos {
  const props = entrees.map((e) => e.properties).filter((p) => p?.projet_id === projetId);
  const lire = (k: string) => (props.map((p) => p[k]).find((v) => typeof v === "string" && v) ?? "") as string;
  const s = lire("statut");
  return {
    debut: lire("debut"),
    fin: lire("fin"),
    statut: (["cours", "termine", "suspendu"].includes(s) ? s : "") as Statut,
  };
}

/** Écrit les dates et le statut sur toutes les entrées du projet. Les autres entrées ne changent pas. */
export function appliquerInfos<T extends Entree>(entrees: T[], projetId: string, infos: Infos): T[] {
  return entrees.map((e) =>
    e.properties?.projet_id !== projetId
      ? e
      : {
          ...e,
          properties: {
            ...e.properties,
            debut: infos.debut || null,
            fin: infos.fin || null,
            statut: infos.statut || null,
          },
        }
  );
}

/** Message d'erreur si les infos sont incohérentes, sinon null. */
export function validerInfos(i: Infos): string | null {
  if (i.debut && i.fin && i.fin < i.debut) return "La date de fin est antérieure à la date de début.";
  if (i.statut === "termine" && !i.fin) return "Un projet terminé doit avoir une date de fin.";
  return null;
}

export default function ProjetInfos({
  nomProjet,
  value,
  onChange,
}: {
  nomProjet: string;
  value: Infos;
  onChange: (v: Infos) => void;
}) {
  const erreur = useMemo(() => validerInfos(value), [value]);

  return (
    <fieldset className="pi">
      <legend>Dates et statut · {nomProjet}</legend>

      <div className="pi-grille">
        <label>
          <span>Début</span>
          <input
            type="month"
            value={value.debut}
            max={value.fin || undefined}
            onChange={(e) => onChange({ ...value, debut: e.target.value })}
          />
        </label>

        <label>
          <span>Fin</span>
          <input
            type="month"
            value={value.fin}
            min={value.debut || undefined}
            onChange={(e) => onChange({ ...value, fin: e.target.value })}
          />
        </label>

        <label>
          <span>Statut</span>
          <select value={value.statut} onChange={(e) => onChange({ ...value, statut: e.target.value as Statut })}>
            {STATUTS.map((s) => (
              <option key={s.v} value={s.v}>{s.label}</option>
            ))}
          </select>
        </label>
      </div>

      {erreur && <p className="pi-erreur" role="alert">{erreur}</p>}

      <style>{CSS}</style>
    </fieldset>
  );
}

const CSS = `
.pi{border:1px solid var(--border,#d8d4c8);border-radius:12px;padding:10px 12px 12px;margin:0;min-width:0;background:var(--surface,#fff);color:var(--text,#1c2822);font-family:inherit}
.pi legend{font-size:12.5px;font-weight:600;padding:0 6px;color:var(--text-2,#4a5850)}
.pi-grille{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px}
.pi label{display:flex;flex-direction:column;gap:4px;min-width:0}
.pi label span{font-size:11px;font-weight:600;text-transform:uppercase;letter-spacing:.04em;color:var(--text-3,#7a867f)}
.pi input,.pi select{width:100%;padding:7px 8px;border:1px solid var(--border,#d8d4c8);border-radius:8px;background:var(--surface-2,#f1efe8);color:var(--text,#1c2822);font:inherit;font-size:13px}
.pi input:focus-visible,.pi select:focus-visible{outline:2px solid var(--accent,#1f6f50);outline-offset:1px}
.pi-erreur{margin:8px 0 0;font-size:12.5px;color:#b23a2e;border-left:3px solid #b23a2e;padding:4px 8px;background:rgba(178,58,46,.08);border-radius:0 6px 6px 0}
@media (max-width:460px){.pi-grille{grid-template-columns:1fr}}
`;
