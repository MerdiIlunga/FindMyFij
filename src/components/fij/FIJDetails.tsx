import type { Fij } from '@/types/fij';
import { CATEGORY_COLORS } from '@/types/fij';
import { buildGoogleMapsDirectionsUrl } from '@/lib/maps/directions';
import styles from './FIJDetails.module.scss';

interface FIJDetailsProps {
  fij: Fij;
  /** Callback optionnel, ex: "Voir le FIJ" -> ouvrir une fiche complète ailleurs. */
  onViewFullPage?: (fij: Fij) => void;
  titleId?: string;
}

/**
 * Fiche d'information d'une FIJ, utilisée dans le popup de la carte et dans
 * le panneau latéral lorsqu'un élément de la liste est sélectionné.
 */
export function FIJDetails({ fij, onViewFullPage, titleId }: FIJDetailsProps) {
  const directionsUrl = buildGoogleMapsDirectionsUrl(fij);
  const isClosed = fij.status === 'closed';

  return (
    <div className={styles.details}>
      <div className={styles.badges}>
        <span className={styles.categoryTag} style={{ backgroundColor: CATEGORY_COLORS[fij.category] }}>
          <span className={styles.categoryTagDot} aria-hidden="true" />
          {fij.category}
        </span>
        <span className={`${styles.statusBadge} ${isClosed ? styles.statusClosed : styles.statusOpen}`}>
          <span className={styles.statusDot} aria-hidden="true" />
          {isClosed ? 'Fermée' : 'Ouvert'}
        </span>
      </div>
      <h3 id={titleId} className={styles.name}>{fij.name}</h3>
      <p className={styles.address}>
        <svg
          className={styles.pinIcon}
          width="20"
          height="20"
          viewBox="0 0 24 24"
          fill="none"
          aria-hidden
        >
          <path
            d="M12 22s7-7.58 7-12.5A7 7 0 0 0 5 9.5C5 14.42 12 22 12 22Z"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
          <circle cx="12" cy="9.5" r="2.4" stroke="currentColor" strokeWidth="1.8" />
        </svg>
        <span>
          {fij.address}{fij.unitNumber && <> · {fij.unitNumber}</>}
          <br />
          {fij.city}, {fij.province} {fij.postalCode}
          <br />
          {fij.country}
        </span>
      </p>
      {isClosed && fij.statusNote && <p className={styles.statusNote}>{fij.statusNote}</p>}
      {fij.phone && (
        <a className={styles.phone} href={`tel:${fij.phone.replace(/[^+\d]/g, '')}`}>
          {fij.phone}
        </a>
      )}
      <div className={styles.actions}>
        {isClosed ? (
          <button type="button" className={styles.buttonPrimary} disabled>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <path d="m21 3-7.5 18-3.4-7.1L3 10.5 21 3Z" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
            </svg>
            Voir l&apos;itinéraire
          </button>
        ) : (
          <a className={styles.buttonPrimary} href={directionsUrl} target="_blank" rel="noopener noreferrer">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <path d="m21 3-7.5 18-3.4-7.1L3 10.5 21 3Z" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
            </svg>
            Voir l&apos;itinéraire
          </a>
        )}
        {onViewFullPage && (
          <button
            type="button"
            className={styles.buttonSecondary}
            onClick={() => onViewFullPage(fij)}
          >
            Voir la FIJ
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <path d="M7 17 17 7M8 7h9v9" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </button>
        )}
      </div>
    </div>
  );
}
