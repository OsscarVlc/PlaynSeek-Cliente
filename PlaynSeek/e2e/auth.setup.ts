import { expect, test as setup } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';

import { ENV, RolPrueba, USUARIOS, sesionDe } from './env';

const ROLES: RolPrueba[] = ['usuario', 'moderador', 'administrador'];

// Inicia sesion por la API con cada rol y guarda el token como lo guarda la app
// Asi las demas pruebas entran ya con sesion sin repetir el login
for (const rol of ROLES) {
  setup(`sesion de ${rol}`, async ({ request }) => {
    const respuesta = await request.post(ENV.apiUrl + '/user/login', {
      data: { email: USUARIOS[rol].correo, password: USUARIOS[rol].password },
    });
    expect(respuesta.ok(), `No se pudo iniciar sesion como ${rol}`).toBeTruthy();

    const { token } = (await respuesta.json()) as { token: string };

    // Mismo formato que genera context.storageState()
    mkdirSync('e2e/.auth', { recursive: true });
    writeFileSync(
      sesionDe(rol),
      JSON.stringify({
        cookies: [],
        origins: [{ origin: ENV.appUrl, localStorage: [{ name: 'pns_token', value: token }] }],
      }),
    );
  });
}
