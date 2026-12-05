import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { Auth } from '@core/services/auth';
import { Notification } from '@core/services/notification';
import { environment } from '@env/environment';
import { errorInterceptor } from './error-interceptor';
import { tokenInterceptor } from './token-interceptor';

describe('Interceptores', () => {
  const api = environment.apiUrl;
  let http: HttpClient;
  let backend: HttpTestingController;
  let token: string | null;
  const auth = { obtenerToken: () => token, cerrarSesion: vi.fn() };
  const notificacion = { error: vi.fn(), advertencia: vi.fn() };
  const router = { url: '/grupos/1', navigate: vi.fn() };

  beforeEach(() => {
    token = null;
    vi.clearAllMocks();
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([tokenInterceptor, errorInterceptor])),
        provideHttpClientTesting(),
        { provide: Auth, useValue: auth },
        { provide: Notification, useValue: notificacion },
        { provide: Router, useValue: router },
      ],
    });
    http = TestBed.inject(HttpClient);
    backend = TestBed.inject(HttpTestingController);
  });

  afterEach(() => backend.verify());

  const fallar = (url: string, status: number, message?: string) => {
    http.get(url).subscribe({ error: () => undefined });
    backend.expectOne(url).flush(message ? { message } : null, { status, statusText: 'x' });
  };

  describe('tokenInterceptor', () => {
    it('agrega Authorization a las peticiones de nuestra API', () => {
      token = 'abc';
      http.get(`${api}/grupo`).subscribe();
      const req = backend.expectOne(`${api}/grupo`);
      expect(req.request.headers.get('Authorization')).toBe('Bearer abc');
      req.flush({});
    });

    it('no manda el token a otros dominios', () => {
      token = 'abc';
      http.get('https://otro.com/datos').subscribe();
      const req = backend.expectOne('https://otro.com/datos');
      expect(req.request.headers.has('Authorization')).toBe(false);
      req.flush({});
    });

    it('sin token la peticion sale sin encabezado', () => {
      http.get(`${api}/grupo`).subscribe();
      const req = backend.expectOne(`${api}/grupo`);
      expect(req.request.headers.has('Authorization')).toBe(false);
      req.flush({});
    });
  });

  describe('errorInterceptor', () => {
    it('401 en una ruta protegida cierra sesion y redirige al login con returnUrl', () => {
      fallar(`${api}/grupo`, 401);
      expect(auth.cerrarSesion).toHaveBeenCalled();
      expect(notificacion.advertencia).toHaveBeenCalled();
      expect(router.navigate).toHaveBeenCalledWith(['/login'], { queryParams: { returnUrl: '/grupos/1' } });
    });

    it('401 en el login muestra el mensaje del back sin cerrar sesion', () => {
      fallar(`${api}/user/login`, 401, 'Credenciales invalidas');
      expect(notificacion.error).toHaveBeenCalledWith('Credenciales invalidas');
      expect(auth.cerrarSesion).not.toHaveBeenCalled();
      expect(router.navigate).not.toHaveBeenCalled();
    });

    it('401 en /user/me cierra sesion pero no redirige', () => {
      fallar(`${api}/user/me`, 401);
      expect(auth.cerrarSesion).toHaveBeenCalled();
      expect(router.navigate).not.toHaveBeenCalled();
    });

    it('403 muestra el mensaje de permiso y mantiene la sesion', () => {
      fallar(`${api}/reporte`, 403);
      expect(notificacion.error).toHaveBeenCalledWith('No tienes permiso para realizar esta acción');
      expect(auth.cerrarSesion).not.toHaveBeenCalled();
    });

    it('status 0 avisa que no hay conexion', () => {
      http.get(`${api}/grupo`).subscribe({ error: () => undefined });
      backend.expectOne(`${api}/grupo`).error(new ProgressEvent('error'), { status: 0 });
      expect(notificacion.error).toHaveBeenCalledWith('No se pudo conectar con el servidor');
    });

    it('otros errores muestran el mensaje del back', () => {
      fallar(`${api}/grupo`, 500, 'Fallo interno');
      expect(notificacion.error).toHaveBeenCalledWith('Fallo interno');
    });
  });
});
