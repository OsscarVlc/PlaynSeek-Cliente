import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Auth } from '@core/services/auth';
import { Rol } from '@shared/models/usuario';
import { HasRole } from './has-role';

@Component({
  imports: [HasRole],
  template: `<p *appHasRole="['administrador']">Panel de administración</p>`,
})
class Anfitrion {}

describe('HasRole', () => {
  let rol: Rol;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [Anfitrion],
      providers: [{ provide: Auth, useValue: { tieneRol: (roles: Rol[]) => roles.includes(rol) } }],
    });
  });

  it('muestra el contenido al administrador', () => {
    rol = 'administrador';
    const fixture = TestBed.createComponent(Anfitrion);
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).querySelector('p')?.textContent).toContain('Panel de administración');
  });

  it('oculta el contenido para otro rol y al perder el permiso', () => {
    rol = 'usuario';
    const fixture = TestBed.createComponent(Anfitrion);
    const vista = fixture.nativeElement as HTMLElement;
    fixture.detectChanges();
    expect(vista.querySelector('p')).toBeNull();
    rol = 'administrador';
    fixture.changeDetectorRef.markForCheck();
    fixture.detectChanges();
    expect(vista.querySelector('p')).not.toBeNull();
    rol = 'moderador';
    fixture.changeDetectorRef.markForCheck();
    fixture.detectChanges();
    expect(vista.querySelector('p')).toBeNull();
  });
});
