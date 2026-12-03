import L from 'leaflet';
import { CATEGORY_COLORS, type FijCategory } from '@/types/fij';

const iconCache = new Map<string, L.DivIcon>();

/** Repère maison FIJ, dessiné en SVG pour rester net à toutes les tailles. */
export function getFijIcon(category: FijCategory, isSelected = false): L.DivIcon {
  const cacheKey = `${category}-${isSelected ? 'selected' : 'default'}`;
  const cached = iconCache.get(cacheKey);
  if (cached) return cached;

  const color = CATEGORY_COLORS[category];
  const width = isSelected ? 46 : 38;
  const height = isSelected ? 54 : 46;

  const icon = L.divIcon({
    className: 'fij-marker-icon',
    html: `<svg width="${width}" height="${height}" viewBox="0 0 44 52" fill="none" aria-hidden="true" xmlns="http://www.w3.org/2000/svg" style="display:block;filter:drop-shadow(0 4px 5px rgba(12,12,46,.32))">
      <path d="M22 2C10.95 2 2 10.95 2 22c0 15.4 20 28 20 28s20-12.6 20-28C42 10.95 33.05 2 22 2Z" fill="${color}" stroke="#fff" stroke-width="3"/>
      <path d="m12 22 10-8 10 8h-2.8v11h-5.5v-6.8h-3.4V33h-5.5V22H12Z" fill="#fff"/>
    </svg>`,
    iconSize: [width, height],
    iconAnchor: [width / 2, height],
    popupAnchor: [0, -height],
  });

  iconCache.set(cacheKey, icon);
  return icon;
}

/** Icône dédiée à la position de l'utilisateur (bleu, pulsation). */
export function getUserLocationIcon(): L.DivIcon {
  return L.divIcon({
    className: 'user-location-icon',
    html: `
      <span style="position:relative;display:block;width:18px;height:18px;">
        <span style="
          position:absolute; inset:-10px;
          border-radius:50%;
          background:rgba(46,110,255,0.25);
          animation:fij-pulse 1.8s ease-out infinite;
        "></span>
        <span style="
          display:block;width:18px;height:18px;border-radius:50%;
          background:#2e6eff;border:3px solid #ffffff;
          box-shadow:0 2px 6px rgba(12,12,46,0.4);
        "></span>
      </span>
      <style>
        @keyframes fij-pulse {
          0% { transform: scale(0.4); opacity: 0.8; }
          100% { transform: scale(1.6); opacity: 0; }
        }
      </style>
    `,
    iconSize: [18, 18],
    iconAnchor: [9, 9],
  });
}

/** Icône dédiée à une adresse recherchée manuellement (repère orange). */
export function getReferencePinIcon(): L.DivIcon {
  return L.divIcon({
    className: 'reference-pin-icon',
    html: `
      <svg width="30" height="40" viewBox="0 0 30 40" xmlns="http://www.w3.org/2000/svg">
        <path d="M15 0C6.7 0 0 6.7 0 15c0 11.3 15 25 15 25s15-13.7 15-25C30 6.7 23.3 0 15 0z" fill="#12123A"/>
        <circle cx="15" cy="15" r="6" fill="#FF6A2C"/>
      </svg>
    `,
    iconSize: [30, 40],
    iconAnchor: [15, 40],
    popupAnchor: [0, -40],
  });
}
