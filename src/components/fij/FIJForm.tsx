'use client';

import { useState } from 'react';
import dynamic from 'next/dynamic';
import { FIJ_CATEGORIES, type Fij, type FijInput, type FijStatus, type ZoneOption } from '@/types/fij';
import { CANADIAN_PROVINCES, getCitiesForProvince } from '@/data/canadaLocations';
import { SelectOrCustom } from './SelectOrCustom';
import { fijCreateSchema, fijInputSchema } from '@/lib/validation/fij';
import styles from './FIJForm.module.scss';

const FijLocationPicker = dynamic(
  () => import('./FijLocationPicker').then((module) => module.FijLocationPicker),
  { ssr: false, loading: () => <p className={styles.mapLoading}>Chargement de la carte d’ajustement…</p> }
);

interface FIJFormProps {
  initialData?: Fij;
  submitLabel?: string;
  onSubmit: (input: FijInput) => Promise<void | { error: 'zone-invalid' | 'invalid-input' | 'unavailable' | 'access-denied' | 'unexpected' }>;
  zones?: ZoneOption[];
  zonesLoading?: boolean;
  zonesError?: string | null;
}

type GeocodeStatus = 'idle' | 'loading' | 'success' | 'error';

export function FIJForm({ initialData, submitLabel = 'Enregistrer', onSubmit, zones = [], zonesLoading = false, zonesError }: FIJFormProps) {
  const [name, setName] = useState(initialData?.name ?? '');
  const [category, setCategory] = useState<Fij['category']>(
    initialData?.category ?? FIJ_CATEGORIES[0]!
  );
  const [address, setAddress] = useState(initialData?.address ?? '');
  const [city, setCity] = useState(initialData?.city ?? '');
  const [province, setProvince] = useState(initialData?.province ?? '');
  const [postalCode, setPostalCode] = useState(initialData?.postalCode ?? '');
  const [country, setCountry] = useState(initialData?.country ?? 'Canada');
  const [phone, setPhone] = useState(initialData?.phone ?? '');
  const [unitNumber, setUnitNumber] = useState(initialData?.unitNumber ?? '');
  const [status, setStatus] = useState<FijStatus>(initialData?.status ?? 'open');
  const [statusNote, setStatusNote] = useState(initialData?.statusNote ?? '');

  const [latitude, setLatitude] = useState(initialData ? String(initialData.latitude) : '');
  const [longitude, setLongitude] = useState(initialData ? String(initialData.longitude) : '');
  const [geocodeStatus, setGeocodeStatus] = useState<GeocodeStatus>('idle');
  const [geocodeMessage, setGeocodeMessage] = useState<string | null>(null);
  const [isApproximate, setIsApproximate] = useState(false);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitSucceeded, setSubmitSucceeded] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [zoneId, setZoneId] = useState('');
  const zoneMessage = zonesError || (!zonesLoading && zones.length === 0
    ? 'Aucune zone disponible. La création est impossible.'
    : fieldErrors.zoneId);
  function clearFieldError(field: string) {
    setFieldErrors(previous => {
      const next = { ...previous };
      delete next[field];
      return next;
    });
  }

  async function tryGeocode(
    query: string
  ): Promise<{ latitude: number; longitude: number; displayName: string } | null> {
    const response = await fetch('/api/geocoding', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        address: query,
        countryCode: country.trim().toLowerCase() === 'canada' ? 'ca' : undefined,
      }),
    });
    if (!response.ok) return null;
    return response.json();
  }

  async function handleGeocode() {
    if (!address.trim() || !city.trim()) {
      setGeocodeStatus('error');
      setGeocodeMessage("Renseignez au moins l'adresse et la ville avant de géocoder.");
      return;
    }

    setGeocodeStatus('loading');
    setGeocodeMessage(null);
    setIsApproximate(false);

    const attempts: { query: string; approximate: boolean }[] = [
      { query: `${address}, ${city}, ${province} ${postalCode}`.trim(), approximate: false },
      { query: `${address}, ${city}, ${province}`.trim(), approximate: false },
      { query: `${city}, ${province}, ${country}`.trim(), approximate: true },
    ];

    try {
      for (const attempt of attempts) {
        const result = await tryGeocode(attempt.query);
        if (result) {
          setLatitude(String(result.latitude));
          setLongitude(String(result.longitude));
          setGeocodeStatus('success');
          setIsApproximate(attempt.approximate);
          setGeocodeMessage(
            attempt.approximate
              ? `Position approximative (centre de ${city}) — ajustez les coordonnées ci-dessous si besoin.`
              : result.displayName
          );
          return;
        }
      }

      setGeocodeStatus('error');
      setGeocodeMessage(
        'Adresse introuvable, même approximativement. Renseignez la latitude/longitude manuellement ci-dessous (ex: via Google Maps, clic droit sur le point → coordonnées affichées).'
      );
    } catch {
      setGeocodeStatus('error');
      setGeocodeMessage('Impossible de contacter le service de géocodage.');
    }
  }

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setFormError(null);
    setFieldErrors({});
    const parsedLatitude = latitude.trim() === '' ? NaN : Number(latitude);
    const parsedLongitude = longitude.trim() === '' ? NaN : Number(longitude);
    try {
      const candidate = {
        name: name.trim(),
        category,
        address: address.trim(),
        city: city.trim(),
        province: province.trim(),
        postalCode: postalCode.trim(),
        country: country.trim(),
        phone: phone.trim() || undefined,
        unitNumber: unitNumber.trim() || undefined,
        status,
        statusNote: status === 'closed' ? statusNote.trim() || undefined : undefined,
        latitude: parsedLatitude,
        longitude: parsedLongitude,
        ...(!initialData ? { zoneId } : {}),
      };
      const validated = (initialData ? fijInputSchema : fijCreateSchema).safeParse(candidate);
      if (!validated.success) {
        const messages: Record<string, string> = {};
        for (const issue of validated.error.issues) {
          const field = String(issue.path[0]);
          if (messages[field]) continue;
          messages[field] = field === 'zoneId' ? 'Sélectionnez une zone.'
            : field === 'latitude' || field === 'longitude' ? 'Saisissez une coordonnée valide.'
            : field === 'statusNote' ? 'La note ne peut pas dépasser 160 caractères.'
            : 'Ce champ est obligatoire.';
        }
        setFieldErrors(messages);
        return;
      }
      setIsSubmitting(true);
      const result = await onSubmit(validated.data);
      if (result?.error) {
        if (result.error === 'zone-invalid') {
          setZoneId('');
          setFieldErrors({ zoneId: 'Cette zone n’est plus valide. Sélectionnez une autre zone.' });
        } else if (result.error === 'access-denied') {
          setFormError('Votre session a expiré. Reconnectez-vous avant de réessayer.');
        } else if (result.error === 'unavailable') {
          setFormError('La création est indisponible tant que la base de données est inaccessible.');
        } else if (result.error === 'invalid-input') {
          setFormError('Vérifiez les champs du formulaire avant de réessayer.');
        } else {
          setFormError('Impossible de créer la FIJ pour le moment. Réessayez plus tard.');
        }
        return;
      }
      // Bref retour visuel positif avant que le parent ne redirige (le
      // bouton passe au vert avec une confirmation), pour que l'action
      // se sente réactive même si la navigation qui suit est quasi
      // instantanée.
      setSubmitSucceeded(true);
    } catch {
      setFormError('Impossible d’enregistrer la FIJ pour le moment. Réessayez plus tard.');
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <form className={styles.form} onSubmit={handleSubmit} noValidate>
      <div className={styles.sectionHeading}><span>01</span><div><h2>La FIJ</h2><p>Son nom et le public qu’elle accueille.</p></div></div>
      <div className={styles.field}>
        <label className={styles.label} htmlFor="name">Nom de la FIJ</label>
        <input
          id="name"
          className={styles.input}
          value={name}
          onChange={(e) => { setName(e.target.value); clearFieldError('name'); }}
          placeholder="FIJ Espoir"
          required
          aria-invalid={Boolean(fieldErrors.name)}
          aria-describedby={fieldErrors.name ? 'name-error' : undefined}
        />
        {fieldErrors.name && <p id="name-error" className={styles.fieldError} role="alert">{fieldErrors.name}</p>}
      </div>

      {!initialData && <div className={styles.field}>
        <label className={styles.label} htmlFor="zoneId">Zone</label>
        <select id="zoneId" className={styles.select} value={zoneId}
          onChange={event => { setZoneId(event.target.value); clearFieldError('zoneId'); }}
          required aria-invalid={Boolean(zoneMessage)}
          aria-describedby={zoneMessage ? 'zoneId-error' : undefined}>
          <option value="">Sélectionner une zone</option>
          {zones.map(zone => <option key={zone.id} value={zone.id}>{zone.name}</option>)}
        </select>
        {zoneMessage && <p id="zoneId-error" className={styles.fieldError} role="alert">{zoneMessage}</p>}
        {zonesLoading && <p className={styles.hint}>Chargement des zones…</p>}
      </div>}

      <div className={styles.field}>
        <label className={styles.label} htmlFor="category">Catégorie</label>
        <select
          id="category"
          className={styles.select}
          value={category}
          onChange={(e) => setCategory(e.target.value as Fij['category'])}
        >
          {FIJ_CATEGORIES.map((c) => (
            <option key={c} value={c}>{c}</option>
          ))}
        </select>
      </div>

      <div className={styles.sectionHeading}><span>02</span><div><h2>Adresse et contact</h2><p>Les informations utiles pour vous retrouver.</p></div></div>
      <div className={styles.field}>
        <label className={styles.label} htmlFor="address">Adresse</label>
        <input
          id="address"
          className={styles.input}
          value={address}
          onChange={(e) => {
            setAddress(e.target.value);
            clearFieldError('address');
            setGeocodeStatus('idle');
          }}
          placeholder="123 rue Principale"
          required
          aria-invalid={Boolean(fieldErrors.address)}
          aria-describedby={fieldErrors.address ? 'address-error' : undefined}
        />
        {fieldErrors.address && <p id="address-error" className={styles.fieldError} role="alert">{fieldErrors.address}</p>}
      </div>

      <div className={styles.row}>
        <SelectOrCustom
          label="Province"
          value={province}
          onChange={(newProvince: string) => {
            setProvince(newProvince);
            clearFieldError('province');
            setCity('');
            setGeocodeStatus('idle');
          }}
          options={CANADIAN_PROVINCES.map((p) => p.code)}
          otherLabel="Autre province/territoire"
          placeholder="Ex: QC"
          required
          error={fieldErrors.province}
        />
        <SelectOrCustom
          label="Ville"
          value={city}
          onChange={(newCity: string) => {
            setCity(newCity);
            clearFieldError('city');
            setGeocodeStatus('idle');
          }}
          options={getCitiesForProvince(province)}
          otherLabel="Autre ville — saisir manuellement"
          placeholder="Ex: Gatineau"
          disabled={!province}
          required
          error={fieldErrors.city}
        />
      </div>

      <div className={styles.row}>
        <div className={styles.field}>
          <label className={styles.label} htmlFor="postalCode">Code postal</label>
          <input
            id="postalCode"
            className={styles.input}
            value={postalCode}
            onChange={(e) => { setPostalCode(e.target.value); clearFieldError('postalCode'); }}
            placeholder="J8X 1A1"
            required
            aria-invalid={Boolean(fieldErrors.postalCode)}
            aria-describedby={fieldErrors.postalCode ? 'postalCode-error' : undefined}
          />
          {fieldErrors.postalCode && <p id="postalCode-error" className={styles.fieldError} role="alert">{fieldErrors.postalCode}</p>}
        </div>
        <SelectOrCustom
          label="Pays"
          value={country}
          onChange={value => { setCountry(value); clearFieldError('country'); }}
          options={['Canada']}
          otherLabel="Autre pays"
          placeholder="Ex: Canada"
          required
          error={fieldErrors.country}
        />
      </div>

      <div className={styles.row}>
        <div className={styles.field}>
          <label className={styles.label} htmlFor="unitNumber">Appartement / local (optionnel)</label>
          <input id="unitNumber" className={styles.input} value={unitNumber} onChange={(e) => setUnitNumber(e.target.value)} placeholder="Ex : local 201" />
        </div>
        <div className={styles.field}>
          <label className={styles.label} htmlFor="phone">Téléphone (optionnel)</label>
          <input id="phone" className={styles.input} type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="819 555-1234" />
        </div>
      </div>

      {initialData && (
        <div className={styles.field}>
          <span className={styles.label}>Disponibilité publique</span>
          <div className={styles.statusToggle} role="group" aria-label="Statut de la FIJ">
            {(['open', 'closed'] as FijStatus[]).map((value) => (
              <button key={value} type="button" className={status === value ? styles.statusActive : styles.statusOption} onClick={() => setStatus(value)}>
                {value === 'open' ? 'Ouvert' : 'Fermé'}
              </button>
            ))}
          </div>
          {status === 'closed' && <div className={styles.field}><label className={styles.label} htmlFor="statusNote">Note de fermeture (optionnel)</label><input id="statusNote" className={styles.input} value={statusNote} onChange={(e) => setStatusNote(e.target.value)} placeholder="Ex : Fermé exceptionnellement ce soir" maxLength={160} /></div>}
        </div>
      )}

      <div className={styles.sectionHeading}><span>03</span><div><h2>Position sur la carte</h2><p>Localisez l’adresse, puis vérifiez le marqueur.</p></div></div>
      <div className={styles.geocodeRow}>
        <button
          type="button"
          className={styles.geocodeButton}
          onClick={handleGeocode}
          disabled={geocodeStatus === 'loading'}
        >
          {geocodeStatus === 'loading' ? 'Géocodage…' : "Localiser l'adresse"}
        </button>
        <span
          className={`${styles.geocodeStatus} ${
            geocodeStatus === 'success' && !isApproximate ? styles.geocodeSuccess : ''
          } ${geocodeStatus === 'success' && isApproximate ? styles.geocodeWarning : ''} ${
            geocodeStatus === 'error' ? styles.geocodeError : ''
          }`}
        >
          {geocodeStatus === 'idle' && 'Coordonnées non calculées.'}
          {geocodeStatus === 'success' && geocodeMessage}
          {geocodeStatus === 'error' && geocodeMessage}
        </span>
      </div>

      <div className={styles.row}>
        <div className={styles.field}>
          <label className={styles.label} htmlFor="latitude">Latitude</label>
          <input
            id="latitude"
            className={styles.input}
            type="number"
            step="0.000001"
            value={latitude}
            onChange={(e) => { setLatitude(e.target.value); clearFieldError('latitude'); }}
            placeholder="45.4290"
          />
          {fieldErrors.latitude && <p className={styles.fieldError} role="alert">{fieldErrors.latitude}</p>}
        </div>
        <div className={styles.field}>
          <label className={styles.label} htmlFor="longitude">Longitude</label>
          <input
            id="longitude"
            className={styles.input}
            type="number"
            step="0.000001"
            value={longitude}
            onChange={(e) => { setLongitude(e.target.value); clearFieldError('longitude'); }}
            placeholder="-75.7173"
          />
          {fieldErrors.longitude && <p className={styles.fieldError} role="alert">{fieldErrors.longitude}</p>}
        </div>
      </div>
      <p className={styles.hint}>
        Rempli automatiquement par le géocodage, mais modifiable à la main si l&apos;adresse n&apos;est
        pas trouvée ou si la position doit être affinée (clic droit sur un point dans Google Maps
        pour copier ses coordonnées).
      </p>

      {Number.isFinite(parseFloat(latitude)) && Number.isFinite(parseFloat(longitude)) && (
        <div className={styles.field}>
          <span className={styles.label}>Position précise sur la carte</span>
          <FijLocationPicker latitude={parseFloat(latitude)} longitude={parseFloat(longitude)} onChange={(nextLatitude, nextLongitude) => { setLatitude(nextLatitude.toFixed(6)); setLongitude(nextLongitude.toFixed(6)); setGeocodeStatus('success'); setGeocodeMessage('Position ajustée manuellement.'); }} />
        </div>
      )}

      {formError && <p className={styles.formError}>{formError}</p>}

      <button
        type="submit"
        className={`${styles.submitButton} ${submitSucceeded ? styles.submitButtonSuccess : ''}`}
        disabled={isSubmitting || submitSucceeded || (!initialData && (zonesLoading || Boolean(zonesError) || zones.length === 0))}
      >
        {submitSucceeded ? '✓ Enregistré' : isSubmitting ? 'Enregistrement…' : submitLabel}
      </button>
    </form>
  );
}
