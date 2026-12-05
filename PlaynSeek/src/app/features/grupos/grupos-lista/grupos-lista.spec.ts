import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Subject, of, throwError } from 'rxjs';
import { GrupoApi } from '@core/services/grupo-api';
import { Grupo } from '@shared/models/grupo';
import { Paginado } from '@shared/models/paginado';
import { GruposLista } from './grupos-lista';

describe('GruposLista', () => {
  const grupo: Grupo = { _id: 'g1', nombre: 'Equipo', fecha_creacion: '2026-12-04', lider_id: 'u1' };
  const pagina = (data: Grupo[]): Paginado<Grupo> => ({ data, pagina: 1, totalPaginas: 1, total: data.length });
  let fixture: ComponentFixture<GruposLista>;
  let listar: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    listar = vi.fn();
    TestBed.configureTestingModule({
      imports: [GruposLista],
      providers: [provideRouter([]), { provide: GrupoApi, useValue: { listar } }],
    });
  });

  const montar = () => {
    fixture = TestBed.createComponent(GruposLista);
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  };

  it('muestra el estado de carga mientras llega la respuesta', () => {
    listar.mockReturnValue(new Subject());
    const pantalla = montar();
    expect(pantalla.querySelector('[role="status"]')?.textContent).toContain('Cargando grupos');
  });

  it('muestra el error y reintenta al pulsar el boton', () => {
    listar.mockReturnValueOnce(throwError(() => new Error('sin red'))).mockReturnValue(of(pagina([grupo])));
    const pantalla = montar();
    expect(pantalla.textContent).toContain('No pudimos cargar los grupos');
    [...pantalla.querySelectorAll('button')].find((b) => b.textContent?.includes('Reintentar'))!.click();
    fixture.detectChanges();
    expect(listar).toHaveBeenCalledTimes(2);
    expect(pantalla.textContent).toContain('Equipo');
  });

  it('muestra el estado vacio cuando no hay grupos', () => {
    listar.mockReturnValue(of(pagina([])));
    const pantalla = montar();
    expect(pantalla.textContent).toContain('Aún no hay grupos');
  });

  it('muestra las tarjetas y el total cuando hay datos', () => {
    listar.mockReturnValue(of(pagina([grupo])));
    const pantalla = montar();
    expect(pantalla.querySelectorAll('.grupo-card').length).toBe(1);
    expect(pantalla.textContent).toContain('1 comunidad encontrada');
  });
});
