import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { AlertTriangle, X } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';

// Clé commune à toutes les pages : la fenêtre ne s'affiche qu'une fois par session
const CLE = 'si-ddi-donnees-fictives-vu';

const TXT: Record<string, { titre: string; texte: string; ok: string }> = {
  fr: {
    titre: 'Données fictives',
    texte: 'Les données de cette section sont encore fictives (démonstration). Elles ne reflètent pas la réalité.',
    ok: 'Compris',
  },
  mg: {
    titre: 'Angona fanehoana ihany',
    texte: 'Ny angona eto amin’ity pejy ity dia fanehoana ihany ka tsy mampiseho ny zava-misy.',
    ok: 'Azoko',
  },
  en: {
    titre: 'Fictitious data',
    texte: 'The data in this section are still fictitious (demonstration). They do not reflect reality.',
    ok: 'Got it',
  },
  de: {
    titre: 'Fiktive Daten',
    texte: 'Die Daten in diesem Bereich sind noch fiktiv (Demonstration). Sie spiegeln nicht die Realität wider.',
    ok: 'Verstanden',
  },
};

export default function AvertissementDonneesFictives() {
  const ctx: any = useLanguage();
  const lang: string = ctx?.lang ?? ctx?.language ?? ctx?.locale ?? 'fr';
  const t = TXT[lang] || TXT.fr;

  const [ouvert, setOuvert] = useState(false);

  // Au montage : affiche la fenêtre seulement si elle n'a pas encore été vue dans cette session
  useEffect(() => {
    try {
      if (!sessionStorage.getItem(CLE)) {
        sessionStorage.setItem(CLE, '1');
        setOuvert(true);
      }
    } catch {
      setOuvert(true);
    }
  }, []);

  const fermer = () => setOuvert(false);

  // Fermeture avec la touche Échap
  useEffect(() => {
    if (!ouvert) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOuvert(false); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [ouvert]);

  if (!ouvert) return null;

  // Portail vers <body> : la fenêtre reste au-dessus de toute la page, même dans le conteneur .bc
  return createPortal(
    <div
      onClick={fermer}
      style={{
        position: 'fixed', inset: 0, background: 'rgba(15,23,42,.55)',
        display: 'grid', placeItems: 'center', zIndex: 10000, padding: 16,
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="fictif-titre"
        onClick={(e) => e.stopPropagation()}
        style={{
          width: 'min(420px, 100%)', background: 'var(--surface, #fff)', color: 'var(--ink, #0f172a)',
          borderRadius: 16, padding: '20px 22px', border: '1px solid rgba(127,127,127,.25)',
          boxShadow: '0 20px 50px rgba(0,0,0,.3)', fontFamily: 'system-ui, -apple-system, sans-serif',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'flex-start', gap: 12 }}>
          <div style={{
            flex: 'none', width: 36, height: 36, borderRadius: 10, display: 'grid', placeItems: 'center',
            background: 'rgba(245,158,11,.15)', color: '#d97706',
          }}>
            <AlertTriangle size={20} />
          </div>
          <div style={{ flex: 1, minWidth: 0 }}>
            <h2 id="fictif-titre" style={{ margin: 0, fontSize: 16, fontWeight: 800 }}>{t.titre}</h2>
            <p style={{ margin: '6px 0 0', fontSize: 13.5, lineHeight: 1.5, opacity: 0.85 }}>{t.texte}</p>
          </div>
          <button
            onClick={fermer}
            aria-label={t.ok}
            style={{ flex: 'none', border: 0, background: 'transparent', color: 'inherit', cursor: 'pointer', padding: 4 }}
          >
            <X size={18} />
          </button>
        </div>
        <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 18 }}>
          <button
            onClick={fermer}
            autoFocus
            style={{
              padding: '8px 18px', borderRadius: 10, border: 0, cursor: 'pointer',
              background: '#15803d', color: '#fff', fontSize: 13, fontWeight: 700,
            }}
          >
            {t.ok}
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}
