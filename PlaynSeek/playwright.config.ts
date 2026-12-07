import { defineConfig, devices } from '@playwright/test';
import dotenv from 'dotenv';

// Carga las variables de .env.e2e en process.env
dotenv.config({ path: '.env.e2e', quiet: true });

const APP_URL = process.env['E2E_APP_URL'] ?? 'http://localhost:4200';
// Contra produccion no hace falta levantar ng serve
const ES_LOCAL = /localhost|127\.0\.0\.1/.test(APP_URL);

export default defineConfig({
  testDir: './e2e',
  // Una prueba a la vez porque todas usan la misma base de datos
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: [['html', { open: 'never' }], ['list']],

  use: {
    baseURL: APP_URL,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },

  projects: [
    { name: 'setup', testMatch: /auth\.setup\.ts/ },
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
      // Corre primero el setup para tener las sesiones guardadas
      dependencies: ['setup'],
      testIgnore: /auth\.setup\.ts/,
    },
  ],

  // Levanta ng serve si el front local no esta corriendo
  webServer: ES_LOCAL
    ? {
        command: 'npm start',
        url: APP_URL,
        reuseExistingServer: true,
        timeout: 120_000,
      }
    : undefined,
});
