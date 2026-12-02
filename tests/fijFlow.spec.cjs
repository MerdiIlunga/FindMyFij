const { test, expect } = require('playwright/test');

async function openIsolatedFixture(page) {
  const attemptedWrites = [];
  await page.route('**/*', async route => {
    const method = route.request().method();
    if (method === 'POST' || method === 'DELETE') {
      attemptedWrites.push(`${method} ${route.request().url()}`);
      await route.abort();
    } else {
      await route.continue();
    }
  });
  await page.goto('/test-fixture/fij');
  await expect(page.getByRole('heading', { name: 'FIJ fictive : démonstration locale' })).toBeVisible();
  return attemptedWrites;
}

async function fillRequired(page) {
  await page.getByLabel('Nom de la FIJ').fill('FIJ Démo');
  await page.getByLabel('Adresse', { exact: true }).fill('123 rue Test');
  await page.getByLabel('Province').selectOption('QC');
  await page.getByLabel('Ville').selectOption('Gatineau');
  await page.getByLabel('Code postal').fill('J8X 1A1');
  await page.getByLabel('Latitude').fill('45.4');
  await page.getByLabel('Longitude').fill('-75.7');
}

async function pauseIfVisible(page) {
  if (process.argv.includes('--headed')) await page.waitForTimeout(1500);
}

for (const cancelAt of [1, 2]) {
  test(`annuler la suppression à l’étape ${cancelAt}`, async ({ page }) => {
    const attemptedWrites = await openIsolatedFixture(page);
    await page.getByRole('button', { name: 'Supprimer FIJ Exemple' }).click();
    const first = page.getByRole('dialog');
    await expect(first).toContainText('FIJ Exemple');
    await expect(first.getByRole('button', { name: 'Annuler' })).toBeVisible();
    await expect(first.getByRole('button', { name: 'Continuer' })).toBeVisible();
    if (cancelAt === 2) {
      await first.getByRole('button', { name: 'Continuer' }).click();
      await expect(page.getByRole('dialog')).toContainText('FIJ Exemple');
      await expect(page.getByRole('button', { name: 'Supprimer définitivement' })).toBeVisible();
    }
    await page.getByRole('dialog').getByRole('button', { name: 'Annuler' }).click();
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await expect(page.getByText('FIJ Exemple reste visible après annulation.')).toBeVisible();
    await expect(page.getByTestId('delete-attempts')).toHaveText('0');
    expect(attemptedWrites).toEqual([]);
    await pauseIfVisible(page);
  });
}

test('valider les champs puis transmettre la zone choisie', async ({ page }) => {
  const attemptedWrites = await openIsolatedFixture(page);
  await fillRequired(page);
  await page.getByLabel('Nom de la FIJ').fill('');
  await page.getByRole('button', { name: 'Créer la FIJ' }).click();
  await expect(page.locator('#name-error')).toHaveText('Ce champ est obligatoire.');
  await expect(page.getByTestId('submitted-payload')).toHaveText('');
  await page.getByLabel('Nom de la FIJ').fill('FIJ Démo');
  await page.getByRole('button', { name: 'Créer la FIJ' }).click();
  await expect(page.locator('#zoneId-error')).toHaveText('Sélectionnez une zone.');
  await expect(page.getByLabel('Nom de la FIJ')).toHaveValue('FIJ Démo');
  await expect(page.getByTestId('submitted-payload')).toHaveText('');
  const zone = page.getByLabel('Zone', { exact: true });
  await expect(zone.locator('option')).toContainText(['Sélectionner une zone', 'Gatineau', 'Hull']);
  await zone.selectOption('10000000-0000-4000-8000-000000000002');
  await page.getByRole('button', { name: 'Créer la FIJ' }).click();
  await expect(page.getByTestId('submitted-payload')).toContainText('10000000-0000-4000-8000-000000000002');
  const payload = JSON.parse(await page.getByTestId('submitted-payload').innerText());
  expect(payload).toMatchObject({ name: 'FIJ Démo', zoneId: '10000000-0000-4000-8000-000000000002' });
  expect(attemptedWrites).toEqual([]);
  await pauseIfVisible(page);
});

test('masquer une erreur brute du service', async ({ page }) => {
  const attemptedWrites = await openIsolatedFixture(page);
  await fillRequired(page);
  await page.getByLabel('Zone', { exact: true }).selectOption('10000000-0000-4000-8000-000000000001');
  await page.getByLabel('Simuler une erreur brute du service').check();
  await page.getByRole('button', { name: 'Créer la FIJ' }).click();
  await expect(page.locator('[class*="formError"]')).toContainText('Impossible d’enregistrer la FIJ');
  await expect(page.locator('body')).not.toContainText('Supabase:');
  await expect(page.locator('body')).not.toContainText('password');
  expect(attemptedWrites).toEqual([]);
  await pauseIfVisible(page);
});

test('demander une autre zone lorsqu’elle devient invalide', async ({ page }) => {
  const attemptedWrites = await openIsolatedFixture(page);
  await fillRequired(page);
  await page.getByLabel('Zone', { exact: true }).selectOption('10000000-0000-4000-8000-000000000001');
  await page.getByLabel('Simuler une zone supprimée').check();
  await page.getByRole('button', { name: 'Créer la FIJ' }).click();
  await expect(page.locator('#zoneId-error')).toContainText('Sélectionnez une autre zone');
  await expect(page.getByLabel('Zone', { exact: true })).toHaveValue('');
  await expect(page.getByLabel('Nom de la FIJ')).toHaveValue('FIJ Démo');
  await expect(page.getByLabel('Zone', { exact: true }).locator('option')).toContainText(['Sélectionner une zone', 'Hull']);
  await expect(page.getByLabel('Zone', { exact: true }).locator('option', { hasText: 'Gatineau' })).toHaveCount(0);
  await page.getByLabel('Zone', { exact: true }).selectOption('10000000-0000-4000-8000-000000000002');
  await page.getByRole('button', { name: 'Créer la FIJ' }).click();
  await expect(page.getByTestId('submitted-payload')).toContainText('10000000-0000-4000-8000-000000000002');
  expect(attemptedWrites).toEqual([]);
  await pauseIfVisible(page);
});

test('bloquer la création sans zone disponible', async ({ page }) => {
  const attemptedWrites = await openIsolatedFixture(page);
  await page.getByLabel('Simuler aucune zone disponible').check();
  await expect(page.locator('#zoneId-error')).toContainText('Aucune zone disponible');
  await expect(page.getByRole('button', { name: 'Créer la FIJ' })).toBeDisabled();
  expect(attemptedWrites).toEqual([]);
  await pauseIfVisible(page);
});
