import { expect, test } from '@playwright/test';
import { readFile } from 'node:fs/promises';

import { ENV, USUARIOS, nombreUnico, sesionDe } from './env';

// Esta prueba inicia sesion desde el formulario de /login (sin storageState)
test.use({ storageState: { cookies: [], origins: [] } });

async function tokenDeUsuario(): Promise<string> {
  const estado = JSON.parse(await readFile(sesionDe('usuario'), 'utf8')) as {
    origins: { origin: string; localStorage: { name: string; value: string }[] }[];
  };
  const token = estado.origins
    .find(({ origin }) => origin === ENV.appUrl)
    ?.localStorage.find(({ name }) => name === 'pns_token')?.value;
  if (!token) {
    throw new Error('No hay token E2E para el rol usuario.');
  }
  return token;
}

test('flujo CRUD completo de grupos: login por UI, crear, listar, editar y eliminar', async ({
  page,
  request,
}) => {
  const nombreInicial = nombreUnico('Escuadron');
  const descripcionInicial = 'Grupo temporal creado desde la prueba E2E de CRUD.';
  const nombreEditado = `${nombreInicial} editado`;
  const descripcionEditada = 'Descripcion actualizada en la prueba E2E.';

  let grupoId: string | null = null;
  let eliminadoEnPrueba = false;

  try {
    // 1. Login por interfaz de usuario
    await page.goto('/login');
    await page.getByLabel('Correo electrónico').fill(USUARIOS.usuario.correo);
    await page.getByLabel('Contraseña', { exact: true }).fill(USUARIOS.usuario.password);
    await page.getByRole('button', { name: 'Iniciar sesión' }).click();
    await expect(page).toHaveURL(/\/dashboard$/);

    // 2. Navegar a grupos y abrir formulario de creacion
    await page.goto('/grupos');
    await expect(page.getByRole('heading', { name: /Tu próximo equipo/ })).toBeVisible();
    await page.getByRole('link', { name: /Crear grupo/ }).first().click();
    await expect(page).toHaveURL(/\/grupos\/nuevo$/);

    // 3. Crear grupo con nombre unico
    await page.getByLabel(/Nombre del grupo/).fill(nombreInicial);
    await page.getByLabel('Descripción').fill(descripcionInicial);
    await page.getByRole('button', { name: 'Crear grupo' }).click();

    await expect(page).toHaveURL(/\/grupos\/[a-f0-9]{24}$/);
    grupoId = page.url().split('/').pop() ?? null;
    await expect(page.getByRole('heading', { name: nombreInicial })).toBeVisible();
    await expect(page.getByText(descripcionInicial)).toBeVisible();

    // 4. Verlo en la lista buscando por su nombre unico
    await page.goto('/grupos');
    await page.getByLabel('Buscar comunidad').fill(nombreInicial);
    await page.getByRole('button', { name: 'Buscar' }).click();
    const enlaceGrupo = page.getByRole('link', { name: nombreInicial, exact: true });
    await expect(enlaceGrupo).toBeVisible();

    // 5. Entrar al detalle y editar el grupo
    await enlaceGrupo.click();
    await expect(page).toHaveURL(new RegExp(`/grupos/${grupoId}$`));
    await page.getByRole('link', { name: 'Editar grupo' }).click();
    await expect(page).toHaveURL(new RegExp(`/grupos/${grupoId}/editar$`));

    await expect(page.getByLabel(/Nombre del grupo/)).toHaveValue(nombreInicial);
    await page.getByLabel(/Nombre del grupo/).fill(nombreEditado);
    await page.getByLabel('Descripción').fill(descripcionEditada);
    await page.getByRole('button', { name: 'Guardar cambios' }).click();

    await expect(page).toHaveURL(new RegExp(`/grupos/${grupoId}$`));
    await expect(page.getByRole('heading', { name: nombreEditado })).toBeVisible();
    await expect(page.getByText(descripcionEditada)).toBeVisible();

    // 6. Eliminar con confirmacion y verificar que desaparece de la lista
    await page.getByRole('button', { name: 'Eliminar grupo' }).click();
    await expect(page.getByRole('heading', { name: 'Eliminar grupo' })).toBeVisible();
    await page.getByRole('button', { name: 'Sí', exact: true }).click();

    await expect(page).toHaveURL(/\/grupos$/);
    eliminadoEnPrueba = true;

    await page.getByLabel('Buscar comunidad').fill(nombreEditado);
    await page.getByRole('button', { name: 'Buscar' }).click();
    await expect(page.getByRole('heading', { name: 'No encontramos comunidades' })).toBeVisible();
  } finally {
    // Limpieza de respaldo si el test falla antes de eliminar el grupo
    if (grupoId && !eliminadoEnPrueba) {
      const token = await tokenDeUsuario();
      await request.delete(`${ENV.apiUrl}/grupo/${grupoId}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
    }
  }
});
