import { HttpEventType, provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { environment } from '@env/environment';
import { Grupo } from '@shared/models/grupo';
import { EventoSubida, GrupoApi } from './grupo-api';

describe('GrupoApi', () => {
  const url = `${environment.apiUrl}/grupo`;
  const grupo: Grupo = { _id: 'grupo', nombre: 'Equipo', fecha_creacion: '2026-12-02', lider_id: 'usuario' };
  let api: GrupoApi;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    api = TestBed.inject(GrupoApi);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('lista grupos con paginación y búsqueda sin espacios', () => {
    const respuesta = { data: [grupo], pagina: 2, totalPaginas: 3, total: 21 };
    const resultados: unknown[] = [];
    api.listar(2, 10, ' Equipo ').subscribe((valor) => resultados.push(valor));
    const peticion = http.expectOne((req) => req.method === 'GET' && req.url === url);
    expect(peticion.request.params.get('pagina')).toBe('2');
    expect(peticion.request.params.get('limite')).toBe('10');
    expect(peticion.request.params.get('q')).toBe('Equipo');
    peticion.flush(respuesta);
    expect(resultados).toEqual([respuesta]);
  });

  it('crea un grupo y devuelve el grupo guardado', () => {
    const datos = { nombre: 'Equipo', descripcion: 'Grupo de prueba' };
    let resultado: Grupo | undefined;
    api.crear(datos).subscribe((valor) => resultado = valor);
    const peticion = http.expectOne({ method: 'POST', url });
    expect(peticion.request.body).toEqual(datos);
    peticion.flush({ message: 'Creado', grupo });
    expect(resultado).toEqual(grupo);
  });

  it('elimina un grupo por su identificador', () => {
    let mensaje = '';
    api.eliminar(grupo._id).subscribe((valor) => mensaje = valor.message);
    http.expectOne({ method: 'DELETE', url: `${url}/${grupo._id}` }).flush({ message: 'Eliminado' });
    expect(mensaje).toBe('Eliminado');
  });

  it('emite progreso y el grupo actualizado al subir la portada', () => {
    const eventos: EventoSubida[] = [];
    const portada = new File(['imagen'], 'portada.png', { type: 'image/png' });
    api.subirPortada(grupo._id, portada).subscribe((evento) => eventos.push(evento));
    const peticion = http.expectOne({ method: 'POST', url: `${url}/${grupo._id}/imagen` });
    expect(peticion.request.reportProgress).toBe(true);
    const imagen = (peticion.request.body as FormData).get('imagen');
    expect(imagen).toBe(portada);
    peticion.event({ type: HttpEventType.UploadProgress, loaded: 1 });
    peticion.event({ type: HttpEventType.UploadProgress, loaded: 4, total: 8 });
    peticion.flush({ message: 'Portada actualizada', grupo });
    expect(eventos).toEqual([
      { tipo: 'progreso', porcentaje: 0 },
      { tipo: 'progreso', porcentaje: 50 },
      { tipo: 'completado', grupo },
    ]);
  });
});
