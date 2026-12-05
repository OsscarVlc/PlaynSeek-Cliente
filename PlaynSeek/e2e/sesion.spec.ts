import { expect, test } from '@playwright/test';

import { USUARIOS, sesionDe } from './env';

test.describe('sin sesion', () => {
  test('una ruta protegida manda al login y al entrar regresa a la ruta pedida', async ({ page }) => {
    await page.goto('/grupos');
    await expect(page).toHaveURL(/\/login\?returnUrl=%2Fgrupos/);

    await page.getByLabel('Correo electrónico').fill(USUARIOS.usuario.correo);
    await page.getByLabel('Contraseña', { exact: true }).fill(USUARIOS.usuario.password);
    await page.getByRole('button', { name: 'Iniciar sesión' }).click();

    await expect(page).toHaveURL(/\/grupos$/);
    await expect(page.getByRole('heading', { name: /Tu próximo equipo/ })).toBeVisible();
  });

  test('credenciales invalidas muestran el error y no guardan token', async ({ page }) => {
    await page.goto('/login');
    await page.getByLabel('Correo electrónico').fill(USUARIOS.usuario.correo);
    await page.getByLabel('Contraseña', { exact: true }).fill('incorrecta-e2e');
    await page.getByRole('button', { name: 'Iniciar sesión' }).click();

    await expect(page.locator('.error-general')).toBeVisible();
    await expect(page).toHaveURL(/\/login/);
    expect(await page.evaluate(() => localStorage.getItem('pns_token'))).toBeNull();
  });

  test('un token invalido o expirado se descarta y pide login otra vez', async ({ page }) => {
    await page.goto('/');
    await page.evaluate(() => localStorage.setItem('pns_token', 'token-expirado-e2e'));
    await page.goto('/dashboard');

    await expect(page).toHaveURL(/\/login/);
    expect(await page.evaluate(() => localStorage.getItem('pns_token'))).toBeNull();
  });
});

test.describe('con sesion de usuario', () => {
  test.use({ storageState: sesionDe('usuario') });

  test('la sesion persiste al recargar y cerrar sesion la termina', async ({ page }) => {
    await page.goto('/dashboard');
    await page.reload();
    await expect(page).toHaveURL(/\/dashboard/);

    await page.locator('.usuario-boton').click();
    await page.getByRole('button', { name: 'Cerrar sesión' }).click();
    await expect(page.getByRole('link', { name: 'Iniciar sesión' }).first()).toBeVisible();
    expect(await page.evaluate(() => localStorage.getItem('pns_token'))).toBeNull();

    await page.goto('/dashboard');
    await expect(page).toHaveURL(/\/login\?returnUrl=%2Fdashboard/);
  });
});
