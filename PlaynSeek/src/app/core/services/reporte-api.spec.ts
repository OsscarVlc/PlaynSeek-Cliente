import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { environment } from '@env/environment';
import { ReporteApi } from './reporte-api';

describe('ReporteApi', () => {
  const url = `${environment.apiUrl}/reporte`;
  let api: ReporteApi;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    api = TestBed.inject(ReporteApi);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('lista con paginacion y filtro de estado', () => {
    api.listar(2, 10, 'pendiente').subscribe();
    const req = http.expectOne((r) => r.url === url);
    expect(req.request.params.get('pagina')).toBe('2');
    expect(req.request.params.get('estado')).toBe('pendiente');
    req.flush({ data: [], pagina: 2, totalPaginas: 1, total: 0 });
  });

  it('sin estado no manda el filtro', () => {
    api.listar(1, 10, null).subscribe();
    const req = http.expectOne((r) => r.url === url);
    expect(req.request.params.has('estado')).toBe(false);
    req.flush({ data: [], pagina: 1, totalPaginas: 1, total: 0 });
  });

  it('contar devuelve solo el total', () => {
    let total = -1;
    api.contar('resuelto').subscribe((t) => (total = t));
    const req = http.expectOne((r) => r.url === url);
    expect(req.request.params.get('limite')).toBe('1');
    req.flush({ data: [], pagina: 1, totalPaginas: 7, total: 7 });
    expect(total).toBe(7);
  });

  it('crear devuelve el reporte guardado', () => {
    const datos = { reportado_id: 'u2', motivo: 'spam' as const };
    let id = '';
    api.crear(datos).subscribe((r) => (id = r._id));
    const req = http.expectOne({ method: 'POST', url });
    expect(req.request.body).toEqual(datos);
    req.flush({ message: 'ok', reporte: { _id: 'r1', ...datos } });
    expect(id).toBe('r1');
  });

  it('cambiarEstado hace PATCH con el nuevo estado', () => {
    api.cambiarEstado('r1', 'rechazado').subscribe();
    const req = http.expectOne({ method: 'PATCH', url: `${url}/r1` });
    expect(req.request.body).toEqual({ estado: 'rechazado' });
    req.flush({});
  });
});
