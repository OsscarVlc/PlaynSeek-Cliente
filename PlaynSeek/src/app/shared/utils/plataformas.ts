// ============================================================
// shared/utils/plataformas.ts
// Etiquetas e iconos compartidos para las plataformas de juego
// ============================================================

import { Plataforma } from '@shared/models/usuario';

export function etiquetaPlataforma(plataforma: Plataforma): string {
  switch (plataforma) {
    case 'pc':
      return 'PC';
    case 'playstation':
      return 'PlayStation';
    case 'xbox':
      return 'Xbox';
    case 'nintendo_switch':
      return 'Switch';
    case 'mobile':
      return 'Móvil';
    default:
      return plataforma;
  }
}

export function iconoPlataforma(plataforma: Plataforma): string {
  switch (plataforma) {
    case 'pc':
      return 'bi-pc-display';
    case 'playstation':
      return 'bi-controller';
    case 'xbox':
      return 'bi-xbox';
    case 'nintendo_switch':
      return 'bi-nintendo-switch';
    case 'mobile':
      return 'bi-phone';
    default:
      return 'bi-controller';
  }
}
