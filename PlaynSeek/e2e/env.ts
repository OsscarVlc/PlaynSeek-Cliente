import dotenv from 'dotenv';

dotenv.config({ path: '.env.e2e', quiet: true });

// Lee una variable y falla con un mensaje claro si no existe
function leer(nombre: string): string {
  const valor = process.env[nombre];
  if (!valor) {
    throw new Error(`Falta la variable ${nombre} en .env.e2e`);
  }
  return valor;
}

export type RolPrueba = 'usuario' | 'moderador' | 'administrador';

export const ENV = {
  appUrl: leer('E2E_APP_URL'),
  apiUrl: leer('E2E_API_URL'),
};

export const USUARIOS: Record<RolPrueba, { correo: string; password: string }> = {
  usuario: { correo: leer('E2E_USUARIO_CORREO'), password: leer('E2E_USUARIO_PASSWORD') },
  moderador: { correo: leer('E2E_MOD_CORREO'), password: leer('E2E_MOD_PASSWORD') },
  administrador: { correo: leer('E2E_ADMIN_CORREO'), password: leer('E2E_ADMIN_PASSWORD') },
};

// Ruta del archivo donde se guarda la sesion de cada rol
export function sesionDe(rol: RolPrueba): string {
  return `e2e/.auth/${rol}.json`;
}

// Nombre con timestamp para que los datos de cada prueba no se repitan
export function nombreUnico(prefijo: string): string {
  return `${prefijo} e2e ${Date.now()}`;
}
