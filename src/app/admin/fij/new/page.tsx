'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { FIJForm } from '@/components/fij/FIJForm';
import { ThemeToggle } from '@/components/theme/ThemeToggle';
import { createFijAction, listZonesAction } from '../actions';
import type { FijInput, ZoneOption } from '@/types/fij';
import styles from '../admin.module.scss';
import formStyles from './new.module.scss';
import { FijImport } from '../FijImport';

export default function NewFijPage() {
  const router = useRouter();
  const [mode, setMode] = useState<'form' | 'import'>('form');
  const [zones, setZones] = useState<ZoneOption[]>([]);
  const [zonesLoading, setZonesLoading] = useState(true);
  const [zonesError, setZonesError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    listZonesAction().then(result => { if (active) setZones(result); })
      .catch(() => { if (active) setZonesError('Impossible de charger les zones. La création est indisponible pour le moment.'); })
      .finally(() => { if (active) setZonesLoading(false); });
    return () => { active = false; };
  }, []);

  async function handleSubmit(input: FijInput) {
    const result = await createFijAction(input);
    if (result?.error === 'zone-invalid') {
      setZonesLoading(true);
      setZonesError(null);
      try {
        setZones(await listZonesAction());
      } catch {
        setZones([]);
        setZonesError('Impossible de recharger les zones. La création est indisponible pour le moment.');
      } finally {
        setZonesLoading(false);
      }
    }
    if (result) return result;
    router.push('/admin/fij');
    router.refresh();
  }

  return (
    <div className={styles.page}>
      <header className={styles.topbar}>
        <div className={styles.brand}>
          <Link href="/" className={styles.brandLink}>
            <span className={styles.logoMark}>FIJ</span>
          </Link>
          <div>
            <p className={styles.title}>Ajouter une FIJ</p>
            <div className={styles.subLinks}>
              <Link className={styles.subLink} href="/admin/fij">
                ← Retour à la liste
              </Link>
            </div>
          </div>
        </div>
        <div className={styles.headerActions}>
          <ThemeToggle />
        </div>
      </header>

      <main className={styles.content}>
        <div className={formStyles.intro}><p className={styles.eyebrow}>DÉVELOPPER LE RÉSEAU</p><h1>Un nouveau lieu de rencontre.</h1><p>Ajoutez une FIJ à la carte ou importez plusieurs adresses depuis Excel.</p></div>
        <div className={formStyles.tabs} role="tablist" aria-label="Mode d’ajout">
          <button type="button" role="tab" aria-selected={mode === 'form'} className={mode === 'form' ? formStyles.tabActive : formStyles.tab} onClick={() => setMode('form')}>Ajouter une FIJ</button>
          <button type="button" role="tab" aria-selected={mode === 'import'} className={mode === 'import' ? formStyles.tabActive : formStyles.tab} onClick={() => setMode('import')}>Importer un fichier Excel</button>
        </div>
        {mode === 'import' ? <FijImport /> : <>
        <div className={formStyles.layout}>
          <div className={formStyles.formCard}>
            <FIJForm submitLabel="Créer la FIJ" onSubmit={handleSubmit} zones={zones} zonesLoading={zonesLoading} zonesError={zonesError} />
          </div>
          <aside className={formStyles.tips}>
            <p className={formStyles.tipsTitle}>Avant de créer</p>
            <ol className={formStyles.tipsList}>
              <li>Identifiez la FIJ et choisissez son public : Jeunes ou Jeunes Ados.</li>
              <li>Renseignez l&apos;adresse complète puis localisez-la sur la carte.</li>
              <li>Vérifiez la position obtenue avant de créer — vous pourrez toujours l&apos;ajuster plus tard depuis la liste.</li>
            </ol>
          </aside>
        </div>
        </>}
      </main>
    </div>
  );
}
