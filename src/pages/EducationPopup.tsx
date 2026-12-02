/**
 * EducationPopup.tsx — ouvre EducationIndicateurs dans une fenêtre (même style que la fenêtre des orientations).
 * Échap, clic sur le fond ou bouton ✕ pour fermer. Le défilement de la page est bloqué pendant l'ouverture.
 * v2 : transmet aussi le district (CISCO) et la commune, pour que la fenêtre descende jusqu'au niveau choisi.
 */
import { useEffect, useRef } from "react";
import EducationIndicateurs from "./EducationIndicateurs";

export default function EducationPopup({
  ouvert, onFermer, region, district, commune, niveauZone, lang,
}: {
  ouvert: boolean;
  onFermer: () => void;
  region: string | null;
  district?: string | null;
  commune?: string | null;
  niveauZone: "ADM1" | "ADM2" | "ADM3" | "parcelle" | null;
  lang: string;
}) {
  const fermerRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!ouvert) return;
    const opener = document.activeElement as HTMLElement | null;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    fermerRef.current?.focus();
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") onFermer(); };
    window.addEventListener("keydown", key);
    return () => {
      window.removeEventListener("keydown", key);
      document.body.style.overflow = prev;
      opener?.focus?.();
    };
  }, [ouvert, onFermer]);

  if (!ouvert) return null;
  const en = lang === "en";

  return (
    <div className="at-ov" onMouseDown={(e) => { if (e.target === e.currentTarget) onFermer(); }}>
      <div className="at-modal" role="dialog" aria-modal="true" aria-label={en ? "Education" : "Éducation"}>
        <header className="at-mh" style={{ justifyContent: "flex-end", padding: "10px 12px 0", borderBottom: 0 }}>
          <button type="button" className="at-x" ref={fermerRef} onClick={onFermer} aria-label={en ? "Close" : "Fermer"}>✕</button>
        </header>
        <div className="at-mb">
          <EducationIndicateurs
            region={region}
            district={district ?? null}
            commune={commune ?? null}
            niveauZone={niveauZone}
            lang={lang}
          />
        </div>
      </div>
    </div>
  );
}
