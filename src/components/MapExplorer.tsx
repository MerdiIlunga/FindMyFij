'use client';

import { useEffect, useMemo, useState } from 'react';
import type { Fij, FijCategory, GeocodeResult, ReferencePoint } from '@/types/fij';
import { FIJ_CATEGORIES } from '@/types/fij';
import { sortFijByDistance } from '@/lib/geo/distance';
import type { FlyToTarget, RouteOption } from '@/components/map/LeafletMap';
import { MapView } from '@/components/map/MapView';
import { Header } from '@/components/layout/Header';
import { Sidebar } from '@/components/layout/Sidebar';
import { MobileBottomSheet, type SheetSnapRequest } from '@/components/layout/MobileBottomSheet';
import { SearchBar } from '@/components/search/SearchBar';
import { CategoryFilter } from '@/components/filters/CategoryFilter';
import { LocationButton } from '@/components/location/LocationButton';
import { FIJList } from '@/components/fij/FIJList';
import { FijDetailModal } from '@/components/fij/FijDetailModal';
import { FijMiniCard } from '@/components/fij/FijMiniCard';
import { ThemeToggle } from '@/components/theme/ThemeToggle';
import { AdminEntryButton } from '@/components/layout/AdminEntryButton';
import styles from './MapExplorer.module.scss';

interface MapExplorerProps {
  initialFij: Fij[];
}

// On ne calcule les distances/trajets réels que pour les N FIJ les plus
// proches à vol d'oiseau : largement suffisant pour une liste "à proximité"
// fiable, et beaucoup plus léger/rapide qu'interroger TOUTES les FIJ
// filtrées à chaque recherche (ce qui multipliait aussi les risques de
// dépasser la limite de débit de l'offre gratuite LocationIQ).
const ROUTING_CANDIDATE_LIMIT = 12;

/**
 * Appelle /api/routing avec un ré-essai automatique en cas d'échec.
 * Notre propre route API transforme TOUTE erreur LocationIQ (429 "trop de
 * requêtes" compris) en 502 avant de nous la renvoyer — on ne peut donc pas
 * distinguer un vrai 429 d'un 502, et on ré-essaie sur n'importe quel échec,
 * pas seulement 429. Backoff croissant (450ms puis 900ms), 3 tentatives max.
 */
async function fetchRouting<T>(body: unknown, attempt = 0, signal?: AbortSignal): Promise<T | null> {
  if (signal?.aborted) return null;
  try {
    const response = await fetch('/api/routing', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal,
    });
    if (!response.ok) {
      if (attempt < 2) {
        await new Promise((resolve) => setTimeout(resolve, 450 * (attempt + 1)));
        return fetchRouting<T>(body, attempt + 1, signal);
      }
      return null;
    }
    return (await response.json()) as T;
  } catch {
    return null;
  }
}

export function MapExplorer({ initialFij }: MapExplorerProps) {
  const [allFij] = useState<Fij[]>(initialFij);
  const [activeCategories, setActiveCategories] = useState<Set<FijCategory>>(
    () => new Set(FIJ_CATEGORIES)
  );
  const [activeCity, setActiveCity] = useState<string | 'all'>('all');
  const [selectedFijId, setSelectedFijId] = useState<string | null>(null);
  const [detailFij, setDetailFij] = useState<Fij | null>(null);
  const [referencePoint, setReferencePoint] = useState<ReferencePoint | null>(null);
  const [flyToTarget, setFlyToTarget] = useState<FlyToTarget | null>(null);
  const [sheetSnapRequest, setSheetSnapRequest] = useState<SheetSnapRequest | null>(null);

  // --- Routage réel (LocationIQ/OSRM) : à pied en priorité (détermine la
  // FIJ "la plus proche" et le tri de la liste), voiture à titre indicatif
  // uniquement (la navigation réelle en voiture reste déléguée à Google
  // Maps via le bouton "Voir l'itinéraire"). ---
  const [walkingDistances, setWalkingDistances] = useState<Map<string, number> | null>(null);
  const [matrixReadyKey, setMatrixReadyKey] = useState<string | null>(null);
  const [routeState, setRouteState] = useState<{
    key: string | null;
    walking: RouteOption | null;
    driving: RouteOption | null;
    isLoading: boolean;
  }>({ key: null, walking: null, driving: null, isLoading: false });
  const [isRoutingDistances, setIsRoutingDistances] = useState(false);

  const cities = useMemo(
    () => Array.from(new Set(allFij.map((fij) => fij.city))).sort((a, b) => a.localeCompare(b)),
    [allFij]
  );

  const filteredFij = useMemo(
    () =>
      allFij.filter(
        (fij) =>
          activeCategories.has(fij.category) &&
          (activeCity === 'all' || fij.city === activeCity)
      ),
    [allFij, activeCategories, activeCity]
  );

  const haversineNearbyFij = useMemo(
    () => (referencePoint ? sortFijByDistance(filteredFij, referencePoint) : []),
    [filteredFij, referencePoint]
  );
  const matrixKey = referencePoint
    ? `${referencePoint.latitude},${referencePoint.longitude}:${filteredFij.map((fij) => fij.id).join(',')}`
    : null;

  useEffect(() => {
    if (!referencePoint || filteredFij.length === 0) {
      setWalkingDistances(null);
      setMatrixReadyKey(null);
      setIsRoutingDistances(false);
      return;
    }

    let cancelled = false;
    const controller = new AbortController();
    setWalkingDistances(null);
    setMatrixReadyKey(null);
    setIsRoutingDistances(true);

    (async () => {
      const candidates = sortFijByDistance(filteredFij, referencePoint).slice(
        0,
        ROUTING_CANDIDATE_LIMIT
      );

      // 1) Distances à pied vers chaque candidat -> détermine la FIJ la
      // plus proche (priorité à la marche, comme demandé).
      const matrixData = await fetchRouting<{ distances?: (number | null)[] }>({
        profile: 'walking',
        origin: { latitude: referencePoint.latitude, longitude: referencePoint.longitude },
        destinations: candidates.map((fij) => ({
          latitude: fij.latitude,
          longitude: fij.longitude,
        })),
      }, 0, controller.signal);

      if (cancelled) return;

      const distanceMap = new Map<string, number>();
      candidates.forEach((fij, index) => {
        const distance = matrixData?.distances?.[index];
        if (typeof distance === 'number') distanceMap.set(fij.id, distance);
      });
      setWalkingDistances(distanceMap.size > 0 ? distanceMap : null);
      setMatrixReadyKey(matrixKey);
      setIsRoutingDistances(false);
    })();

    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [referencePoint, filteredFij, matrixKey]);

  const nearbyFij = useMemo(() => {
    if (!referencePoint) return [];
    if (!walkingDistances) return haversineNearbyFij;

    return haversineNearbyFij
      .map((fij) => ({
        ...fij,
        distanceMeters: walkingDistances.get(fij.id) ?? fij.distanceMeters,
      }))
      .sort((a, b) => a.distanceMeters - b.distanceMeters);
  }, [haversineNearbyFij, referencePoint, walkingDistances]);

  const nearestFij = nearbyFij[0] ?? null;

  const selectedFij = useMemo(
    () => allFij.find((fij) => fij.id === selectedFijId) ?? null,
    [allFij, selectedFijId]
  );

  // La sélection prend la priorité sur la FIJ la plus proche pour le tracé.
  const routeTargetFij = referencePoint
    ? selectedFij && filteredFij.some((fij) => fij.id === selectedFij.id)
      ? selectedFij
      : matrixReadyKey === matrixKey ? nearestFij : null
    : null;
  const originLatitude = referencePoint?.latitude;
  const originLongitude = referencePoint?.longitude;
  const targetLatitude = routeTargetFij?.latitude;
  const targetLongitude = routeTargetFij?.longitude;
  const routeKey = referencePoint && routeTargetFij
    ? `${originLatitude},${originLongitude}:${routeTargetFij.id}`
    : null;

  useEffect(() => {
    if (!routeKey || originLatitude === undefined || originLongitude === undefined || targetLatitude === undefined || targetLongitude === undefined) {
      setRouteState({ key: null, walking: null, driving: null, isLoading: false });
      return;
    }

    const controller = new AbortController();
    let cancelled = false;
    setRouteState({ key: routeKey, walking: null, driving: null, isLoading: true });

    (async () => {
      const origin = { latitude: originLatitude, longitude: originLongitude };
      const destination = { latitude: targetLatitude, longitude: targetLongitude };
      const walkingData = await fetchRouting<{ routes?: RouteOption[] }>({
        profile: 'walking', origin, destination,
      }, 0, controller.signal);
      if (cancelled) return;
      setRouteState((previous) => previous.key === routeKey
        ? { ...previous, walking: walkingData?.routes?.[0] ?? null, isLoading: false }
        : previous);

      await new Promise((resolve) => setTimeout(resolve, 300));
      if (cancelled) return;
      const drivingData = await fetchRouting<{ routes?: RouteOption[] }>({
        profile: 'driving', origin, destination,
      }, 0, controller.signal);
      if (cancelled) return;
      setRouteState((previous) => previous.key === routeKey
        ? { ...previous, driving: drivingData?.routes?.[0] ?? null }
        : previous);
    })();

    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [routeKey, originLatitude, originLongitude, targetLatitude, targetLongitude]);

  const walkingRoute = routeState.key === routeKey ? routeState.walking : null;
  const drivingRoute = routeState.key === routeKey ? routeState.driving : null;
  const isRoutingPath = Boolean(routeKey && (routeState.key !== routeKey || routeState.isLoading));

  const selectedDistanceMeters = useMemo(() => {
    if (!selectedFij) return undefined;
    return nearbyFij.find((fij) => fij.id === selectedFij.id)?.distanceMeters;
  }, [nearbyFij, selectedFij]);

  function requestSheetSnap(snap: SheetSnapRequest['snap']) {
    setSheetSnapRequest((previous) => ({ snap, requestId: (previous?.requestId ?? 0) + 1 }));
  }

  function flyTo(latitude: number, longitude: number, zoom = 15, showRoute = false) {
    setFlyToTarget((previous) => ({
      latitude,
      longitude,
      zoom,
      origin: showRoute && referencePoint
        ? { latitude: referencePoint.latitude, longitude: referencePoint.longitude }
        : undefined,
      requestId: (previous?.requestId ?? 0) + 1,
    }));
  }

  function handleSelectFij(fij: Fij) {
    setActiveCategories((previous) => {
      if (previous.has(fij.category)) return previous;
      const next = new Set(previous);
      next.add(fij.category);
      return next;
    });
    setActiveCity((previous) => (previous === 'all' || previous === fij.city ? previous : 'all'));
    setSelectedFijId(fij.id);
    flyTo(fij.latitude, fij.longitude, 15, true);
    requestSheetSnap('peek');
  }

  function handleToggleGlobal() {
    setActiveCategories((previous) => {
      const allActive = FIJ_CATEGORIES.every((category) => previous.has(category));
      return allActive ? new Set() : new Set(FIJ_CATEGORIES);
    });
  }

  function handleViewFullFij(fij: Fij) {
    setSelectedFijId(fij.id);
    setDetailFij(fij);
    flyTo(fij.latitude, fij.longitude, 15, true);
  }

  function handleDeselect() {
    setSelectedFijId(null);
  }

  function handleToggleCategory(category: FijCategory) {
    setActiveCategories((previous) => {
      const next = new Set(previous);
      if (next.has(category)) {
        next.delete(category);
      } else {
        next.add(category);
      }
      return next;
    });
  }

  function handleAddressGeocoded(result: GeocodeResult, label: string) {
    setReferencePoint({
      latitude: result.latitude,
      longitude: result.longitude,
      label,
      source: 'address',
    });
    flyTo(result.latitude, result.longitude, 13);
    requestSheetSnap('half');
  }

  function handleLocated(position: { latitude: number; longitude: number }) {
    setReferencePoint({
      latitude: position.latitude,
      longitude: position.longitude,
      label: 'Ma position',
      source: 'gps',
    });
    flyTo(position.latitude, position.longitude, 13);
  }

  const listTitle = referencePoint
    ? isRoutingDistances && !walkingDistances
      ? 'FIJ à proximité (calcul des distances à pied…)'
      : 'FIJ à proximité (à pied)'
    : 'Toutes les FIJ';
  const listData = referencePoint ? nearbyFij : filteredFij;

  return (
    <div className={styles.app}>
      <div className={styles.desktopOnly}>
        <Header />
      </div>

      <div className={styles.body}>
        <div className={styles.desktopOnly} style={{ display: 'flex' }}>
          <Sidebar>
            <div className={styles.intro}><span className={styles.eyebrow}>UN LIEU POUR GRANDIR</span><h1>Trouvez votre FIJ.</h1><p>Une famille près de chez vous.</p></div>
            <SearchBar
              fijList={allFij}
              onSelectFij={handleSelectFij}
              onAddressGeocoded={handleAddressGeocoded}
            />
            <CategoryFilter
              activeCategories={activeCategories}
              onToggleCategory={handleToggleCategory}
              onToggleGlobal={handleToggleGlobal}
              cities={cities}
              activeCity={activeCity}
              onChangeCity={setActiveCity}
            />
            <LocationButton onLocated={handleLocated} />
            <FIJList
              title={listTitle}
              fijList={listData}
              selectedFijId={selectedFijId}
              onSelectFij={handleSelectFij}
            />
            <AdminEntryButton />
          </Sidebar>
        </div>

        <div className={styles.mapArea}>
          <div className={styles.mobileTopBar}>
            <div className={styles.mobileSearchRow}>
              <div className={styles.mobileSearchGrow}>
                <SearchBar
                  fijList={allFij}
                  onSelectFij={handleSelectFij}
                  onAddressGeocoded={handleAddressGeocoded}
                />
              </div>
              <ThemeToggle />
            </div>
            <CategoryFilter
              variant="chips"
              activeCategories={activeCategories}
              onToggleCategory={handleToggleCategory}
              onToggleGlobal={handleToggleGlobal}
              cities={cities}
              activeCity={activeCity}
              onChangeCity={setActiveCity}
            />
          </div>

          <div className={styles.mobileFabStack}>
            <LocationButton onLocated={handleLocated} variant="fab" />
          </div>

          <MapView
            fijList={filteredFij}
            selectedFijId={selectedFijId}
            onSelectFij={handleSelectFij}
            onViewFullFij={handleViewFullFij}
            referencePoint={referencePoint}
            routeTargetFijId={routeTargetFij?.id ?? null}
            walkingRoute={walkingRoute}
            drivingRoute={drivingRoute}
            isRoutingPath={isRoutingPath}
            flyToTarget={flyToTarget}
          />
        </div>
      </div>

      <div className={styles.mobileOnly}>
        <MobileBottomSheet
          title={listTitle}
          count={listData.length}
          snapRequest={sheetSnapRequest}
          headerExtra={
            selectedFij ? (
              <FijMiniCard
                fij={selectedFij}
                distanceMeters={selectedDistanceMeters}
                onViewDetails={handleViewFullFij}
                onClose={handleDeselect}
              />
            ) : undefined
          }
        >
          <FIJList
            title=""
            fijList={listData}
            selectedFijId={selectedFijId}
            onSelectFij={handleSelectFij}
          />
          <AdminEntryButton />
        </MobileBottomSheet>
      </div>

      <FijDetailModal fij={detailFij} onClose={() => setDetailFij(null)} />
    </div>
  );
}
