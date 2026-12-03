import { Component, computed, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { JugadorMatch, MatchDatos } from '../services/match-datos';
import { Confirm } from '@core/services/confirm';
import { Notification } from '@core/services/notification';

@Component({
  selector: 'app-mis-matches',
  imports: [RouterLink],
  providers: [MatchDatos],
  templateUrl: './mis-matches.html',
  styleUrl: './mis-matches.scss',
})
export class MisMatches {
  private readonly matchService = inject(MatchDatos);
  private readonly confirmacion = inject(Confirm);
  private readonly notificacion = inject(Notification);
  private readonly router = inject(Router);

  readonly busqueda = signal('');
  readonly matches = this.matchService.matches;

  readonly matchesVisibles = computed(() => {
    const texto = this.normalizar(this.busqueda());

    return this.matches().filter((jugador) =>
      this.normalizar(`${jugador.nombre} ${jugador.juegos.join(' ')}`)
        .includes(texto),
    );
  });

  readonly errorCarga = this.matchService.errorCarga;

  constructor() {
    this.matchService.cargar();
  }

  abrirChat(jugador: JugadorMatch): void {
    void this.router.navigate(['/chat', jugador.id]);
  }

  eliminar(jugador: JugadorMatch): void {
    this.confirmacion.pedir(`¿Quieres eliminar el match con ${jugador.nombre}?`, () => {
      void this.matchService.eliminarMatch(jugador.id).then((mensaje) => {
        if (mensaje) this.notificacion.exito(mensaje);
      });
    });
  }

  private normalizar(texto: string): string {
    return texto
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .trim();
  }
}
