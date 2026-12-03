const { test, expect } = require('playwright/test');

test('la fiche de carte distingue une FIJ ouverte et une FIJ fermée', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 800 });
  await page.goto('/');
  const list = page.getByRole('complementary');

  await list.getByRole('button', { name: /FIJ Ados/ }).click();
  const popup = page.locator('.leaflet-popup-content');
  await expect(popup).toContainText('Fermée');
  await expect(popup.getByRole('button', { name: "Voir l'itinéraire" })).toBeDisabled();

  await list.getByRole('button', { name: /FIJ Espoir/ }).click();
  await expect(popup).toContainText('Ouvert');
  await expect(popup.getByRole('link', { name: "Voir l'itinéraire" })).toBeVisible();
});

test('la sélection recalcule le trajet depuis la position de départ', async ({ page, context }) => {
  await page.setViewportSize({ width: 1440, height: 800 });
  await context.grantPermissions(['geolocation']);
  await context.setGeolocation({ latitude: 45.429, longitude: -75.7173 });

  const routes = [];
  await page.route('**/api/routing', async (route) => {
    const body = route.request().postDataJSON();
    if (body.destinations) {
      await route.fulfill({ json: { distances: body.destinations.map((_, index) => 1000 + index * 100) } });
      return;
    }
    routes.push(body);
    await route.fulfill({ json: { routes: [{
      distanceMeters: 1200,
      durationSeconds: 900,
      geometry: [
        [body.origin.latitude, body.origin.longitude],
        [body.destination.latitude, body.destination.longitude],
      ],
    }] } });
  });

  await page.goto('/');
  await page.getByRole('button', { name: 'Utiliser ma position' }).click();
  await expect.poll(() => routes.some((route) => route.profile === 'walking')).toBeTruthy();

  const list = page.getByRole('complementary');
  await list.getByRole('button', { name: /FIJ Kanata/ }).click();
  await expect.poll(() => routes.some((route) => route.profile === 'walking' && route.destination.latitude === 45.3211)).toBeTruthy();
  await expect(page.locator('.leaflet-overlay-pane path.leaflet-interactive').first()).toBeVisible();
  await expect(page.locator('.leaflet-popup-content')).toContainText('FIJ Kanata');
  const markersInView = await page.evaluate(() => {
    const map = document.querySelector('.leaflet-container')?.getBoundingClientRect();
    const origin = document.querySelector('.user-location-icon')?.getBoundingClientRect();
    const destination = document.querySelector('.fij-marker-icon svg[width="46"]')?.getBoundingClientRect();
    if (!map || !origin || !destination) return false;
    return [origin, destination].every((marker) =>
      marker.left >= map.left && marker.right <= map.right && marker.top >= map.top && marker.bottom <= map.bottom
    );
  });
  expect(markersInView).toBe(true);

  await list.getByRole('button', { name: /FIJ Nepean/ }).click();
  await expect.poll(() => routes.some((route) => route.profile === 'walking' && route.destination.latitude === 45.2839)).toBeTruthy();
  for (const route of routes) {
    expect(route.origin).toEqual({ latitude: 45.429, longitude: -75.7173 });
  }
});
