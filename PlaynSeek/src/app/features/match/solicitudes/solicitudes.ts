import { Component, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { MatchDatos } from '../services/match-datos';

@Component({
  selector: 'app-solicitudes',
  imports: [RouterLink, DatePipe],
  providers: [MatchDatos],
  templateUrl: './solicitudes.html',
  styleUrl: './solicitudes.scss',
})
export class Solicitudes {
  private readonly matchService = inject(MatchDatos);

  readonly recibidas = this.matchService.recibidas;
  readonly enviadas = this.matchService.enviadas;

  readonly tabActual = signal<'recibidas' | 'enviadas'>('recibidas');
  readonly aviso = signal('');

  readonly errorCarga = this.matchService.errorCarga;

  constructor() {
    this.matchService.cargar();
  }

  async responder(id: string, aceptar: boolean): Promise<void> {
    const mensaje = await this.matchService.responderSolicitud(id, aceptar);
    if (mensaje) this.aviso.set(mensaje);
  }

  async cancelar(id: string): Promise<void> {
    const mensaje = await this.matchService.cancelarSolicitud(id);
    if (mensaje) this.aviso.set(mensaje);
  }
}
