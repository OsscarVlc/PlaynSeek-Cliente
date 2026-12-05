// ============================================================
// features/juegos/juegos.routes.ts
// Rutas de la sección de juegos
// Archivo de Andrés
// ============================================================

import { Routes } from '@angular/router';

import { roleGuard } from '@core/guards/role-guard';

export const JUEGOS_ROUTES: Routes = [
  // /juegos muestra el catálogo completo
  {
    path: '',
    loadComponent: () => import('./catalogo/catalogo').then((m) => m.Catalogo),
  },

  // /juegos/gestion: alta desde RAWG, edición y baja de juegos (solo admin)
  {
    path: 'gestion',
    canActivate: [roleGuard],
    data: { roles: ['administrador'] },
    loadComponent: () => import('./admin-juegos/admin-juegos').then((m) => m.AdminJuegos),
  },

  // /juegos/:id muestra la ficha completa del juego
  {
    path: ':id',
    loadComponent: () => import('./juego-detalle/juego-detalle').then((m) => m.JuegoDetalle),
  },
];
