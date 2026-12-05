import { expect, test } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import { ENV, RolPrueba, nombreUnico, sesionDe } from './env';

test.use({ storageState: sesionDe('usuario') });

async function cabeceras(rol: RolPrueba) {
  const estado = JSON.parse(await readFile(sesionDe(rol), 'utf8')) as {
    origins: { origin: string; localStorage: { name: string; value: string }[] }[];
  };
  const token = estado.origins
    .find(({ origin }) => origin === ENV.appUrl)?.localStorage
    .find(({ name }) => name === 'pns_token')?.value;
  if (!token) throw new Error(`No hay token E2E para el rol ${rol}.`);
  return { Authorization: `Bearer ${token}` };
}

test('el mensaje del grupo llega a la segunda sesión sin recargar', async ({ browser, page, request }) => {
  const headers = await cabeceras('usuario');
  const api = ENV.apiUrl + '/grupo';
  const crear = await request.post(api, {
    headers,
    data: { nombre: nombreUnico('Chat de grupo'), descripcion: 'Grupo de la prueba de tiempo real' },
  });
  expect(crear.ok()).toBe(true);
  const { grupo } = await crear.json() as { grupo: { _id: string } };

  try {
    const unirse = await request.post(`${api}/${grupo._id}/unirse`, {
      headers: await cabeceras('administrador'),
    });
    expect(unirse.ok()).toBe(true);

    const segundo = await browser.newContext({ baseURL: ENV.appUrl, storageState: sesionDe('administrador') });
    try {
      const receptor = await segundo.newPage();
      await receptor.setViewportSize({ width: 375, height: 812 });
      for (const vista of [page, receptor]) {
        await vista.goto(`/grupos/${grupo._id}`);
        await vista.getByRole('button', { name: 'Chat', exact: true }).click();
        await vista.getByLabel('Tu mensaje').fill(nombreUnico('Mensaje'));
        await expect(vista.getByRole('button', { name: 'Enviar', exact: true })).toBeEnabled();
      }
      expect(await receptor.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(375);

      const texto = await page.getByLabel('Tu mensaje').inputValue();
      let navegaciones = 0;
      receptor.on('framenavigated', (frame) => { if (frame === receptor.mainFrame()) navegaciones++; });
      await page.getByRole('button', { name: 'Enviar', exact: true }).click();
      await expect(receptor.getByRole('log').getByText(texto, { exact: true })).toBeVisible();
      expect(navegaciones).toBe(0);

      for (const ruta of ['/match/recomendaciones', '/match/solicitudes', '/match/mis-matches', '/chat']) {
        await receptor.goto(ruta);
        await expect(receptor.locator('main')).toBeVisible();
        expect(await receptor.evaluate(() => document.documentElement.scrollWidth), ruta)
          .toBeLessThanOrEqual(375);
      }
    } finally {
      await segundo.close();
    }
  } finally {
    const eliminar = await request.delete(`${api}/${grupo._id}`, { headers });
    expect(eliminar.ok()).toBe(true);
  }
});
