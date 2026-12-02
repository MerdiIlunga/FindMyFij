'use client';

import { useState } from 'react';
import { FIJForm } from '@/components/fij/FIJForm';
import { FijDeleteButton } from '@/app/admin/fij/FijDeleteButton';
import type { FijInput } from '@/types/fij';

const zones = [
  { id: '10000000-0000-4000-8000-000000000001', name: 'Gatineau' },
  { id: '10000000-0000-4000-8000-000000000002', name: 'Hull' },
];

export function FijTestClient() {
  const [payload, setPayload] = useState<FijInput | null>(null);
  const [fail, setFail] = useState(false);
  const [staleZone, setStaleZone] = useState(false);
  const [noZones, setNoZones] = useState(false);
  const [availableZones, setAvailableZones] = useState(zones);
  const [deleteAttempts, setDeleteAttempts] = useState(0);
  return <main style={{ maxWidth: 720, margin: '40px auto', padding: 20 }}>
    <h1>FIJ fictive : démonstration locale</h1>
    <p>FIJ Exemple reste visible après annulation.</p>
    <FijDeleteButton id="20000000-0000-4000-8000-000000000001" name="FIJ Exemple" onConfirm={async () => { setDeleteAttempts(previous => previous + 1); }} />
    <output data-testid="delete-attempts">{deleteAttempts}</output>
    <label><input type="checkbox" checked={fail} onChange={event => setFail(event.target.checked)} /> Simuler une erreur brute du service</label>
    <label><input type="checkbox" checked={staleZone} onChange={event => setStaleZone(event.target.checked)} /> Simuler une zone supprimée</label>
    <label><input type="checkbox" checked={noZones} onChange={event => setNoZones(event.target.checked)} /> Simuler aucune zone disponible</label>
    <output data-testid="submitted-payload">{payload ? JSON.stringify(payload) : ''}</output>
    <FIJForm zones={noZones ? [] : availableZones} submitLabel="Créer la FIJ" onSubmit={async input => {
      if (fail) throw new Error('Supabase: internal connection details and password');
      if (staleZone) {
        setAvailableZones(current => current.filter(zone => zone.id !== input.zoneId));
        setStaleZone(false);
        return { error: 'zone-invalid' };
      }
      setPayload(input);
    }} />
  </main>;
}
