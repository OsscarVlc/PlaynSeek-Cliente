import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';

import { environment } from '@env/environment';
import { Juego } from '@shared/models/juego';
import { JuegoApi } from './juego-api';

describe('JuegoApi', () => {
  let api: JuegoApi;
  let http: HttpTestingController;
  const base = `${environment.apiUrl}/juegos`;

  const juegoEjemplo: Juego = {
    _id: '65f000000000000000000001',
    titulo: 'Hollow Knight',
    imagen: 'https://media.rawg.io/hollow.jpg',
    generos: ['Action', 'Indie'],
    plataformas: ['pc', 'nintendo_switch'],
    id_api: 9767,
    activo: true,
  };

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    api = TestBed.inject(JuegoApi);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('listar consulta con paginacion, cabecera Accept JSON y mapea totalJuegos a total', () => {
    let resultado: { data: Juego[]; pagina: number; totalPaginas: number; total: number } | undefined;

    api.listar(2, 12).subscribe((res) => (resultado = res));

    const req = http.expectOne(`${base}?pagina=2&limite=12`);
    expect(req.request.method).toBe('GET');
    expect(req.request.headers.get('Accept')).toBe('application/json');

    req.flush({
      data: [juegoEjemplo],
      pagina: 2,
      totalPaginas: 3,
      totalJuegos: 25,
    });

    expect(resultado).toEqual({
      data: [juegoEjemplo],
      pagina: 2,
      totalPaginas: 3,
      total: 25,
    });
  });

  it('obtener solicita el detalle por id con Accept JSON', () => {
    let obtenido: Juego | undefined;
    api.obtener(juegoEjemplo._id).subscribe((j) => (obtenido = j));

    const req = http.expectOne(`${base}/${juegoEjemplo._id}`);
    expect(req.request.method).toBe('GET');
    expect(req.request.headers.get('Accept')).toBe('application/json');
    req.flush(juegoEjemplo);

    expect(obtenido).toEqual(juegoEjemplo);
  });

  it('buscarEnRawg envia el termino recortado a /juegos/buscar', () => {
    let resultados = 0;
    api.buscarEnRawg('  zelda  ').subscribe((res) => (resultados = res.count));

    const req = http.expectOne(`${base}/buscar?nombre=zelda`);
    expect(req.request.method).toBe('GET');
    req.flush({ count: 4, results: [] });

    expect(resultados).toBe(4);
  });

  it('importarDesdeRawg envia POST /juegos/crearJuego con el id de RAWG', () => {
    let creado: Juego | undefined;
    api.importarDesdeRawg(9767).subscribe((res) => (creado = res.juego));

    const req = http.expectOne(`${base}/crearJuego`);
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({ id: 9767 });
    req.flush({ message: 'Juego creado exitosamente', juego: juegoEjemplo });

    expect(creado?._id).toBe(juegoEjemplo._id);
  });

  it('actualizar envia PATCH /juegos/:id solo con campos editables', () => {
    let actualizado: Juego | undefined;
    api
      .actualizar(juegoEjemplo._id, {
        titulo: 'Hollow Knight: Silksong',
        generos: ['Action', 'Metroidvania'],
        plataformas: ['pc'],
      })
      .subscribe((j) => (actualizado = j));

    const req = http.expectOne(`${base}/${juegoEjemplo._id}`);
    expect(req.request.method).toBe('PATCH');
    expect(req.request.body).toEqual({
      titulo: 'Hollow Knight: Silksong',
      generos: ['Action', 'Metroidvania'],
      plataformas: ['pc'],
    });
    req.flush({ ...juegoEjemplo, titulo: 'Hollow Knight: Silksong' });

    expect(actualizado?.titulo).toBe('Hollow Knight: Silksong');
  });

  it('eliminar envia DELETE /juegos/:id', () => {
    let mensaje = '';
    api.eliminar(juegoEjemplo._id).subscribe((res) => (mensaje = res.message));

    const req = http.expectOne(`${base}/${juegoEjemplo._id}`);
    expect(req.request.method).toBe('DELETE');
    req.flush({ message: 'Juego eliminado', juego: { ...juegoEjemplo, activo: false } });

    expect(mensaje).toBe('Juego eliminado');
  });
});
