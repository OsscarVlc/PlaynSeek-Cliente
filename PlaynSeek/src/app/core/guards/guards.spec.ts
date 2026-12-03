import { TestBed } from '@angular/core/testing';
import { ActivatedRouteSnapshot, Router, RouterStateSnapshot, UrlTree, provideRouter } from '@angular/router';
import { Auth } from '@core/services/auth';
import { Rol } from '@shared/models/usuario';
import { authGuard } from './auth-guard';
import { guestGuard } from './guest-guard';
import { roleGuard } from './role-guard';
import { FormularioConSalida, salidaFormGuard } from './salida-form.guard';
import { Confirm } from '@core/services/confirm';

describe('Guards', () => {
  let sesion: boolean;
  let rol: Rol;
  let router: Router;
  const auth = {
    estaAutenticado: () => sesion,
    tieneRol: (roles: Rol[]) => sesion && roles.includes(rol),
  };

  beforeEach(() => {
    sesion = false;
    rol = 'usuario';
    TestBed.configureTestingModule({ providers: [provideRouter([]), { provide: Auth, useValue: auth }] });
    router = TestBed.inject(Router);
  });

  const ruta = (roles: Rol[] = []) => ({ data: { roles } }) as unknown as ActivatedRouteSnapshot;
  const estado = (url: string) => ({ url }) as RouterStateSnapshot;
  const correr = (guard: typeof authGuard, roles?: Rol[], url = '/grupos/1') =>
    TestBed.runInInjectionContext(() => guard(ruta(roles), estado(url)));
  const destino = (resultado: unknown) => router.serializeUrl(resultado as UrlTree);

  it('authGuard deja pasar con sesion', () => {
    sesion = true;
    expect(correr(authGuard)).toBe(true);
  });

  it('authGuard sin sesion redirige a login con returnUrl', () => {
    expect(destino(correr(authGuard))).toBe('/login?returnUrl=%2Fgrupos%2F1');
  });

  it('guestGuard deja pasar sin sesion', () => {
    expect(correr(guestGuard)).toBe(true);
  });

  it('guestGuard con sesion manda al dashboard', () => {
    sesion = true;
    expect(destino(correr(guestGuard))).toBe('/dashboard');
  });

  it('roleGuard deja pasar si el rol esta permitido', () => {
    sesion = true;
    rol = 'moderador';
    expect(correr(roleGuard, ['moderador', 'administrador'])).toBe(true);
  });

  it('roleGuard manda a /403 si el rol no esta permitido', () => {
    sesion = true;
    expect(destino(correr(roleGuard, ['administrador']))).toBe('/403');
  });

  describe('salidaFormGuard', () => {
    const salir = (componente: FormularioConSalida) =>
      TestBed.runInInjectionContext(() =>
        salidaFormGuard(componente, ruta(), estado('/grupos/nuevo'), estado('/grupos')),
      );

    it('sin cambios deja salir', () => {
      expect(salir({ tieneCambiosSinGuardar: () => false })).toBe(true);
    });

    it('con cambios pide confirmacion y respeta la respuesta', async () => {
      const confirm = TestBed.inject(Confirm);
      const resultado = salir({ tieneCambiosSinGuardar: () => true }) as Promise<boolean>;
      expect(confirm.pendiente()?.titulo).toBe('Cambios sin guardar');
      confirm.cancelar();
      expect(await resultado).toBe(false);
    });

    it('usa puedeDesactivar si el componente lo define', () => {
      expect(salir({ puedeDesactivar: () => false })).toBe(false);
    });
  });
});
