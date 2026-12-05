import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';

import { Auth } from '@core/services/auth';
import { environment } from '@env/environment';
import { Usuario } from '@shared/models/usuario';
import { UsuarioApi } from './usuario-api';

describe('UsuarioApi', () => {
  let api: UsuarioApi;
  let http: HttpTestingController;
  let auth: { usuarioActual: Usuario | null };
  const base = `${environment.apiUrl}/user`;

  const usuarioBase: Usuario = {
    _id: 'u1',
    nombre: 'Andres',
    correo: 'andres@playnseek.com',
    rol: 'usuario',
    isActive: true,
    correo_confirmado: true,
    edad: 22,
    sexo: 'masculino',
    zona_horaria: 'America/Mexico_City',
    disponibilidad: ['lunes', 'viernes'],
    horario_juego: ['noche'],
    idiomas: ['español'],
    modo_juego: ['cooperativo'],
    plataformas: [{ nombre: 'pc', gamertag: 'AndresPC' }],
    juegos_activos: [{ juego_id: 'j1', busca_equipo: true, desde: '2026-12-01T00:00:00.000Z' }],
    juegos_pasados: ['j2'],
  };

  beforeEach(() => {
    auth = { usuarioActual: { ...usuarioBase } };
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: Auth, useValue: auth },
      ],
    });
    api = TestBed.inject(UsuarioApi);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('obtenerPerfil consulta /user/actualizar vacio y sincroniza perfil y Auth', () => {
    let recibido: Usuario | undefined;
    api.obtenerPerfil().subscribe((u) => (recibido = u));

    const req = http.expectOne(`${base}/actualizar`);
    expect(req.request.method).toBe('PATCH');
    expect(req.request.body).toEqual({});
    req.flush(usuarioBase);

    expect(recibido?._id).toBe('u1');
    expect(api.perfil()?.nombre).toBe('Andres');
    expect(api.estaJugandoActualmente('j1')).toBe(true);
    expect(api.estaBuscandoEquipo('j1')).toBe(true);
    expect(api.fueJugadoAntes('j2')).toBe(true);
    expect(auth.usuarioActual?.plataformas).toEqual([{ nombre: 'pc', gamertag: 'AndresPC' }]);
  });

  it('actualizarPerfil sin archivo envia JSON con plataformas serializadas y sincroniza Auth', () => {
    api
      .actualizarPerfil({
        nombre: 'Andres Nuevo',
        edad: 23,
        idiomas: ['español', 'inglés'],
        plataformas: [{ nombre: 'xbox', gamertag: 'AndresXB' }],
      })
      .subscribe();

    const req = http.expectOne(`${base}/actualizar`);
    expect(req.request.method).toBe('PATCH');
    expect(req.request.body).toEqual({
      nombre: 'Andres Nuevo',
      edad: 23,
      idiomas: ['español', 'inglés'],
      plataformas: JSON.stringify([{ nombre: 'xbox', gamertag: 'AndresXB' }]),
    });

    req.flush({
      ...usuarioBase,
      nombre: 'Andres Nuevo',
      edad: 23,
      idiomas: ['español', 'inglés'],
      plataformas: [{ nombre: 'xbox', gamertag: 'AndresXB' }],
    });

    expect(api.perfil()?.nombre).toBe('Andres Nuevo');
    expect(auth.usuarioActual?.nombre).toBe('Andres Nuevo');
  });

  it('actualizarPerfil con foto envia FormData con foto_perfil y actualiza la URL en Auth', () => {
    const archivo = new File(['img'], 'avatar.png', { type: 'image/png' });

    api
      .actualizarPerfil(
        {
          nombre: 'Andres Foto',
          disponibilidad: ['sábado'],
          plataformas: [{ nombre: 'pc', gamertag: 'AndresPC' }],
        },
        archivo,
      )
      .subscribe();

    const req = http.expectOne(`${base}/actualizar`);
    expect(req.request.method).toBe('PATCH');
    expect(req.request.body instanceof FormData).toBe(true);
    const fd = req.request.body as FormData;
    expect(fd.get('nombre')).toBe('Andres Foto');
    expect(fd.get('foto_perfil')).toBe(archivo);
    expect(fd.get('plataformas')).toBe(JSON.stringify([{ nombre: 'pc', gamertag: 'AndresPC' }]));
    expect(fd.getAll('disponibilidad')).toEqual(['sábado']);

    req.flush({
      ...usuarioBase,
      nombre: 'Andres Foto',
      foto_perfil: 'https://res.cloudinary.com/demo/avatar.png',
    });

    expect(auth.usuarioActual?.foto_perfil).toBe('https://res.cloudinary.com/demo/avatar.png');
  });

  it('gestiona juegos activos y pasados sincronizando los signals locales', () => {
    api.obtenerPerfil().subscribe();
    http.expectOne(`${base}/actualizar`).flush(usuarioBase);

    // Agregar j2 a activos (lo saca de pasados)
    api.agregarJuegoActivo('j2', false).subscribe();
    const reqAdd = http.expectOne(`${base}/juegos-activos/j2`);
    expect(reqAdd.request.method).toBe('POST');
    expect(reqAdd.request.body).toEqual({ busca_equipo: false });
    reqAdd.flush({
      message: 'Juego agregado a activos',
      juegos_activos: [
        ...usuarioBase.juegos_activos!,
        { juego_id: 'j2', busca_equipo: false, desde: '2026-12-04T00:00:00.000Z' },
      ],
    });
    expect(api.estaJugandoActualmente('j2')).toBe(true);
    expect(api.estaBuscandoEquipo('j2')).toBe(false);
    expect(api.fueJugadoAntes('j2')).toBe(false);

    // Quitar j1 de activos (el back lo mueve a pasados)
    api.quitarJuegoActivo('j1').subscribe();
    const reqDelAct = http.expectOne(`${base}/juegos-activos/j1`);
    expect(reqDelAct.request.method).toBe('DELETE');
    reqDelAct.flush({ message: 'Juego movido a pasados' });
    expect(api.estaJugandoActualmente('j1')).toBe(false);
    expect(api.fueJugadoAntes('j1')).toBe(true);

    // Agregar j3 directo a pasados
    api.agregarJuegoPasado('j3').subscribe();
    const reqAddPas = http.expectOne(`${base}/juegos-pasados/j3`);
    expect(reqAddPas.request.method).toBe('POST');
    reqAddPas.flush({ message: 'Juego agregado a pasados' });
    expect(api.fueJugadoAntes('j3')).toBe(true);

    // Quitar j3 de pasados
    api.quitarJuegoPasado('j3').subscribe();
    const reqDelPas = http.expectOne(`${base}/juegos-pasados/j3`);
    expect(reqDelPas.request.method).toBe('DELETE');
    reqDelPas.flush({ message: 'Juego quitado de pasados' });
    expect(api.fueJugadoAntes('j3')).toBe(false);
  });

  it('eliminarCuenta llama a DELETE /user/eliminar y limpia el estado del perfil', () => {
    api.obtenerPerfil().subscribe();
    http.expectOne(`${base}/actualizar`).flush(usuarioBase);
    expect(api.perfil()).not.toBeNull();

    let mensaje = '';
    api.eliminarCuenta().subscribe((res) => (mensaje = res.message));

    const req = http.expectOne(`${base}/eliminar`);
    expect(req.request.method).toBe('DELETE');
    req.flush({ message: 'Usuario eliminado exitosamente' });

    expect(mensaje).toBe('Usuario eliminado exitosamente');
    expect(api.perfil()).toBeNull();
  });
});
