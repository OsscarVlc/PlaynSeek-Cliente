import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { Subject, of } from 'rxjs';
import { Auth } from '@core/services/auth';
import { GrupoApi } from '@core/services/grupo-api';
import { Notification } from '@core/services/notification';
import { Grupo } from '@shared/models/grupo';
import { GrupoForm } from './grupo-form';

describe('GrupoForm', () => {
  const grupo: Grupo = { _id: 'g1', nombre: 'Equipo', fecha_creacion: '2026-12-04', lider_id: 'otro' };
  let fixture: ComponentFixture<GrupoForm>;
  let pantalla: HTMLElement;
  let api: { crear: ReturnType<typeof vi.fn>; obtener: ReturnType<typeof vi.fn>; actualizar: ReturnType<typeof vi.fn> };

  function montar(id: string | null) {
    api = { crear: vi.fn(), obtener: vi.fn(() => of(grupo)), actualizar: vi.fn() };
    TestBed.configureTestingModule({
      imports: [GrupoForm],
      providers: [
        provideRouter([]),
        { provide: GrupoApi, useValue: api },
        { provide: Auth, useValue: { usuarioActual: { _id: 'u1' } } },
        { provide: Notification, useValue: { exito: vi.fn(), error: vi.fn() } },
        { provide: ActivatedRoute, useValue: { snapshot: { paramMap: convertToParamMap(id ? { id } : {}) } } },
      ],
    });
    fixture = TestBed.createComponent(GrupoForm);
    fixture.detectChanges();
    pantalla = fixture.nativeElement;
  }

  const escribir = (valor: string) => {
    const input = pantalla.querySelector<HTMLInputElement>('#nombre')!;
    input.value = valor;
    input.dispatchEvent(new Event('input'));
    input.dispatchEvent(new Event('blur'));
    fixture.detectChanges();
  };
  const enviar = () => {
    pantalla.querySelector('form')!.dispatchEvent(new Event('submit'));
    fixture.detectChanges();
  };
  const errores = () => [...pantalla.querySelectorAll('p.error')].map((p) => p.textContent?.trim());
  const botonGuardar = () => pantalla.querySelector<HTMLButtonElement>('button[type="submit"]')!;

  it('enviar vacio muestra el error del campo y no llama al API', () => {
    montar(null);
    enviar();
    expect(errores()).toContain('El nombre del grupo es obligatorio.');
    expect(api.crear).not.toHaveBeenCalled();
  });

  it('marca nombre corto y nombre con solo espacios', () => {
    montar(null);
    escribir('ab');
    expect(errores()).toContain('El nombre debe tener al menos 3 caracteres.');
    escribir('     ');
    expect(errores()).toContain('El nombre no puede contener únicamente espacios en blanco.');
    expect(pantalla.querySelector('#nombre')!.getAttribute('aria-invalid')).toBe('true');
  });

  it('deshabilita el boton mientras guarda', () => {
    montar(null);
    const respuesta = new Subject<Grupo>();
    api.crear.mockReturnValue(respuesta);
    escribir('Valorant Nocturno');
    enviar();
    expect(api.crear).toHaveBeenCalledWith({ nombre: 'Valorant Nocturno', descripcion: '' });
    expect(botonGuardar().disabled).toBe(true);
    expect(botonGuardar().textContent).toContain('Creando grupo');
  });

  it('en edicion un usuario que no es lider ve el formulario y el boton deshabilitados', () => {
    montar('g1');
    expect(api.obtener).toHaveBeenCalledWith('g1');
    expect(pantalla.querySelector<HTMLInputElement>('#nombre')!.disabled).toBe(true);
    expect(botonGuardar().disabled).toBe(true);
  });
});
