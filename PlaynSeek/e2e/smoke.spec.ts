import { expect, test } from '@playwright/test';

import { sesionDe } from './env';

test('la landing carga sin sesion', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('link', { name: 'Iniciar sesión' }).first()).toBeVisible();
});

test.describe('con sesion de usuario', () => {
  test.use({ storageState: sesionDe('usuario') });

  test('entra al dashboard sin pasar por el login', async ({ page }) => {
    await page.goto('/dashboard');
    await expect(page).toHaveURL(/\/dashboard/);
  });
});
