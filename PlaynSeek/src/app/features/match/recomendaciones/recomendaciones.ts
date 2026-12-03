import { Component, computed, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import {
  JugadorMatch,
  MatchDatos,
} from '../services/match-datos';

@Component({
  selector: 'app-recomendaciones',
  imports: [RouterLink],
  providers: [MatchDatos],
  templateUrl: './recomendaciones.html',
  styleUrl: './recomendaciones.scss',
})
export class Recomendaciones {
  private readonly matchService = inject(MatchDatos);
  private readonly router = inject(Router);

  readonly filtroJuego = signal('');
  readonly filtroIdioma = signal('');
  readonly aviso = signal('');

  readonly juegos = computed(() => [...new Set(this.matchService.recomendaciones().flatMap((jugador) => jugador.juegos))]);
  readonly idiomas = computed(() => [...new Set(this.matchService.recomendaciones().flatMap((jugador) => jugador.idiomas))]);

  readonly recibidas = this.matchService.recibidas;
  readonly matches = this.matchService.matches;

  readonly candidatos = computed(() =>
    this.matchService.recomendaciones().filter((jugador) => {
      const coincideJuego =
        !this.filtroJuego() || jugador.juegos.includes(this.filtroJuego());

      const coincideIdioma =
        !this.filtroIdioma() || jugador.idiomas.includes(this.filtroIdioma());

      return coincideJuego && coincideIdioma;
    }),
  );

  readonly candidatoActual = computed(() => this.candidatos()[0]);

  readonly errorCarga = this.matchService.errorCarga;

  constructor() {
    this.matchService.cargar();
  }

  pasar(jugador: JugadorMatch): void {
    this.matchService.pasar(jugador.id);
    this.aviso.set(`Pasaste el perfil de ${jugador.nombre}.`);
  }

  async conectar(jugador: JugadorMatch): Promise<void> {
    const mensaje = await this.matchService.enviarSolicitud(jugador.id);
    if (mensaje) this.aviso.set(mensaje);
  }

  async responder(solicitudId: string, aceptar: boolean): Promise<void> {
    const mensaje = await this.matchService.responderSolicitud(solicitudId, aceptar);
    if (mensaje) this.aviso.set(mensaje);
  }

  mostrarDeNuevo(): void {
    this.filtroJuego.set('');
    this.filtroIdioma.set('');
    this.matchService.restablecerDescartados();
  }

  abrirChat(jugador: JugadorMatch): void {
    void this.router.navigate(['/chat', jugador.id]);
  }
}
