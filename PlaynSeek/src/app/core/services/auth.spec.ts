import { HttpErrorResponse, provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { environment } from '@env/environment';
import { Auth } from './auth';
import { Realtime } from './realtime';

describe('Auth', () => {
  const api = environment.apiUrl;
  const me = { message: 'ok', user: { id: 'u1', correo: 'prueba@gmail.com', rol: 'usuario' as const, nombre: 'Prueba' } };
  let auth: Auth;
  let http: HttpTestingController;
  let realtime: { conectar: ReturnType<typeof vi.fn>; desconectar: ReturnType<typeof vi.fn> };

  beforeEach(() => {
    localStorage.clear();
    realtime = { conectar: vi.fn(), desconectar: vi.fn() };
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting(), { provide: Realtime, useValue: realtime }],
    });
    auth = TestBed.inject(Auth);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    http.verify();
    localStorage.clear();
  });

  it('login correcto guarda el token', () => {
    auth.login('prueba@gmail.com', '123456789').subscribe();
    const peticion = http.expectOne({ method: 'POST', url: `${api}/user/login` });
    expect(peticion.request.body).toEqual({ email: 'prueba@gmail.com', password: '123456789' });
    peticion.flush({ token: 'token-valido' });
    expect(auth.obtenerToken()).toBe('token-valido');
  });

  it('login fallido no guarda token ni sesion', () => {
    let error: HttpErrorResponse | undefined;
    auth.login('prueba@gmail.com', 'mala').subscribe({ error: (e) => (error = e) });
    http.expectOne(`${api}/user/login`).flush({ message: 'Credenciales invalidas' }, { status: 401, statusText: 'Unauthorized' });
    expect(error?.status).toBe(401);
    expect(auth.obtenerToken()).toBeNull();
    expect(auth.estaAutenticado()).toBe(false);
  });

  it('cargarUsuario deja la sesion activa con el rol del back y conecta el socket', () => {
    localStorage.setItem('pns_token', 'abc');
    auth.cargarUsuario().subscribe();
    http.expectOne(`${api}/user/me`).flush(me);
    expect(auth.estaAutenticado()).toBe(true);
    expect(auth.tieneRol(['usuario'])).toBe(true);
    expect(auth.tieneRol(['administrador'])).toBe(false);
    expect(realtime.conectar).toHaveBeenCalledWith('abc');
  });

  it('logout borra token, usuario y cierra el socket', () => {
    localStorage.setItem('pns_token', 'abc');
    auth.cargarUsuario().subscribe();
    http.expectOne(`${api}/user/me`).flush(me);
    auth.cerrarSesion();
    expect(auth.obtenerToken()).toBeNull();
    expect(auth.estaAutenticado()).toBe(false);
    expect(realtime.desconectar).toHaveBeenCalled();
  });

  it('recuperarSesion sin token no hace peticiones', async () => {
    await auth.recuperarSesion();
    http.expectNone(`${api}/user/me`);
    expect(auth.estaAutenticado()).toBe(false);
  });

  it('recuperarSesion con token guardado restaura la sesion al recargar', async () => {
    localStorage.setItem('pns_token', 'abc');
    const promesa = auth.recuperarSesion();
    http.expectOne(`${api}/user/me`).flush(me);
    await promesa;
    expect(auth.usuarioActual?.nombre).toBe('Prueba');
  });

  it('recuperarSesion con token expirado (401) lo borra', async () => {
    localStorage.setItem('pns_token', 'vencido');
    const promesa = auth.recuperarSesion();
    http.expectOne(`${api}/user/me`).flush({ message: 'Token expirado' }, { status: 401, statusText: 'Unauthorized' });
    await promesa;
    expect(auth.obtenerToken()).toBeNull();
    expect(auth.estaAutenticado()).toBe(false);
  });

  it('recuperarSesion conserva el token si el back falla por otra causa', async () => {
    localStorage.setItem('pns_token', 'abc');
    const promesa = auth.recuperarSesion();
    http.expectOne(`${api}/user/me`).flush(null, { status: 500, statusText: 'Server Error' });
    await promesa;
    expect(auth.obtenerToken()).toBe('abc');
    expect(auth.estaAutenticado()).toBe(false);
  });
});
