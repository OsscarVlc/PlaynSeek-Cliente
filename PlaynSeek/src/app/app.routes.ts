// ============================================================
// app.routes.ts
// Archivo de Oscar
// ============================================================

import { Routes } from '@angular/router';

// Layouts: los marcos dentro de los que se pintan las pantallas
import { PublicLayout } from '@core/layout/public-layout/public-layout';
import { PortalLayout } from '@core/layout/portal-layout/portal-layout';

// La landing es la primera pantalla, por eso es la unica que va en el bundle inicial
import { Landing } from './features/landing/landing/landing';

//Guards
import { authGuard } from '@core/guards/auth-guard';
import { roleGuard } from '@core/guards/role-guard';
import { guestGuard } from '@core/guards/guest-guard';

// loadChildren y loadComponent hacen lazy loading: cada seccion se descarga
// en su propio chunk solo cuando el usuario entra a ella
export const routes: Routes = [
  // ZONA PÚBLICA = se ve sin iniciar sesión
  // PublicLayout es el marco, y sus children son lo que se pinta dentro.
  {
    path: '',
    component: PublicLayout,
    children: [
      { path: '', component: Landing, pathMatch: 'full' },

      // Esta ruta no tiene componente, solo agrupa
      // las rutas de auth (login, registro...) quedan colgadas del mismo layout público
      {
        path: '',
        canActivate: [guestGuard],
        loadChildren: () => import('./features/auth/auth.routes').then((m) => m.AUTH_ROUTES),
      },
    ],
  },


  // PORTAL: lo que ve el usuario con sesión iniciada
  // PortalLayout trae la navbar
  {
    path: '',
    component: PortalLayout,
    canActivate: [authGuard],
    children: [
      {
        path: 'dashboard',
        loadComponent: () => import('./features/dashboard/dashboard/dashboard').then((m) => m.Dashboard),
      },
      // Cada sección monta su arreglo de rutas bajo un prefijo
      // Por eso dentro de grupos.routes.ts el path '' equivale a /grupos
      { path: 'perfil', loadChildren: () => import('./features/perfil/perfil.routes').then((m) => m.PERFIL_ROUTES) },
      { path: 'juegos', loadChildren: () => import('./features/juegos/juegos.routes').then((m) => m.JUEGOS_ROUTES) },
      { path: 'grupos', loadChildren: () => import('./features/grupos/grupos.routes').then((m) => m.GRUPOS_ROUTES) },
      { path: 'match', loadChildren: () => import('./features/match/match.routes').then((m) => m.MATCH_ROUTES) },
      { path: 'chat', loadChildren: () => import('./features/chat/chat.routes').then((m) => m.CHAT_ROUTES) },
      {
        path: 'admin',
        canActivate: [roleGuard],
        data: { roles: ['administrador'] },
        loadChildren: () => import('./features/admin/admin.routes').then((m) => m.ADMIN_ROUTES),
      },
      {
        path: 'moderacion',
        canActivate: [roleGuard],
        data: { roles: ['administrador', 'moderador'] },
        loadChildren: () => import('./features/moderacion/moderacion.routes').then((m) => m.MODERACION_ROUTES),
      },
    ],
  },


  // PANTALLAS DE ERROR
  { path: '403', loadComponent: () => import('./features/errors/forbidden/forbidden').then((m) => m.Forbidden) },
  { path: '**', loadComponent: () => import('./features/errors/not-found/not-found').then((m) => m.NotFound) },
];
