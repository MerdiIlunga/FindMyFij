'use client';

import { useState, useTransition } from 'react';
import { deleteFijAction } from '@/app/admin/fij/actions';
import styles from './FijAdminDashboard.module.scss';

export function FijDeleteButton({ id, name, onConfirm = deleteFijAction }: { id: string; name: string; onConfirm?: (id: string) => Promise<void> }) {
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [step, setStep] = useState<0 | 1 | 2>(0);

  function handleDelete() {
    if (step !== 2) return;
    setStep(0);
    setError(null);
    startTransition(async () => {
      try {
        await onConfirm(id);
      } catch {
        setError('Suppression impossible pour le moment. Réessayez plus tard.');
      }
    });
  }

  return (
    <>
      <button
        type="button"
        className={styles.deleteButton}
        onClick={() => { setError(null); setStep(1); }}
        disabled={isPending}
        aria-label={`Supprimer ${name}`}
        title="Supprimer"
      >
        {isPending ? (
          <span className={styles.deleteSpinner} aria-hidden />
        ) : (
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" aria-hidden>
            <path
              d="M4 7h16M9 7V5a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v2m2 0-1 13a2 2 0 0 1-2 2H9a2 2 0 0 1-2-2L6 7h12Z"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        )}
      </button>
      {step !== 0 && <div className={styles.deleteOverlay} onKeyDown={event => { if (event.key === 'Escape') setStep(0); }}>
        <div className={styles.deleteDialog} role="dialog" aria-modal="true" aria-labelledby={`delete-title-${id}`} aria-describedby={`delete-description-${id}`}>
          <h2 id={`delete-title-${id}`}>{step === 1 ? 'Supprimer cette FIJ ?' : 'Confirmer la suppression définitive'}</h2>
          <p id={`delete-description-${id}`}>{step === 1
            ? `Voulez-vous supprimer « ${name} » ?`
            : `« ${name} » sera supprimée définitivement. Cette action est irréversible.`}</p>
          <div className={styles.deleteDialogActions}>
            <button type="button" onClick={() => setStep(0)} autoFocus>Annuler</button>
            {step === 1
              ? <button type="button" onClick={() => setStep(2)}>Continuer</button>
              : <button type="button" className={styles.deleteConfirm} onClick={handleDelete}>Supprimer définitivement</button>}
          </div>
        </div>
      </div>}
      {error && <div className={styles.deleteError}>{error}</div>}
    </>
  );
}
