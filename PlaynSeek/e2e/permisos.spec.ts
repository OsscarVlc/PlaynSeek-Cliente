import { expect, test } from '@playwright/test';
import { readFileSync } from 'node:fs';

import { ENV, RolPrueba, sesionDe } from './env';

// Saca el token que guardo el setup para llamar al API con ese rol
function tokenDe(rol: RolPrueba): string {
  const estado = JSON.parse(readFileSync(sesionDe(rol), 'utf8')) as {
    origins: { localStorage: { name: string; value: string }[] }[];
  };
  return estado.origins[0].localStorage.find(({ name }) => name === 'pns_token')!.value;
}

test.describe('usuario normal', () => {
  test.use({ storageState: sesionDe('usuario') });

  test('no ve las opciones de moderacion ni de admin', async ({ page }) => {
    await page.goto('/dashboard');
    await page.locator('.usuario-boton').click();
    await expect(page.getByRole('button', { name: 'Cerrar sesión' })).toBeVisible();
    await expect(page.locator('a[href="/moderacion/reportes"]')).toHaveCount(0);
    await expect(page.locator('a[href="/admin/usuarios"]')).toHaveCount(0);
  });

  test('entrar por URL a moderacion o admin lo manda a 403', async ({ page }) => {
    for (const ruta of ['/moderacion/reportes', '/admin/usuarios']) {
      await page.goto(ruta);
      await expect(page).toHaveURL(/\/403$/);
      await expect(page.getByRole('heading', { name: 'Zona restringida' })).toBeVisible();
    }
  });

  test('el API responde 403 si pide los reportes', async ({ request }) => {
    const respuesta = await request.get(`${ENV.apiUrl}/reporte`, {
      headers: { Authorization: `Bearer ${tokenDe('usuario')}` },
    });
    expect(respuesta.status()).toBe(403);
  });
});

test.describe('moderador', () => {
  test.use({ storageState: sesionDe('moderador') });

  test('ve y abre reportes pero no la administracion de usuarios', async ({ page }) => {
    await page.goto('/dashboard');
    await page.locator('.usuario-boton').click();
    await expect(page.locator('a[href="/admin/usuarios"]')).toHaveCount(0);
    await page.getByRole('link', { name: 'Reportes', exact: true }).click();

    await expect(page).toHaveURL(/\/moderacion\/reportes/);
    await expect(page.getByRole('heading', { name: 'Reportes' })).toBeVisible();

    await page.goto('/admin/usuarios');
    await expect(page).toHaveURL(/\/403$/);
  });
});
