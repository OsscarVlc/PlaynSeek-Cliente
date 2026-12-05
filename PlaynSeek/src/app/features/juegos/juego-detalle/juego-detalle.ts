import { HttpErrorResponse } from '@angular/common/http';
import {
  ChangeDetectionStrategy,
  Component,
  OnInit,
  computed,
  inject,
  signal,
} from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';

import { Auth } from '@core/services/auth';
import { Confirm } from '@core/services/confirm';
import { GrupoApi } from '@core/services/grupo-api';
import { JuegoApi } from '@core/services/juego-api';
import { Notification } from '@core/services/notification';
import { UsuarioApi } from '@core/services/usuario-api';
import { GameCard } from '@shared/components/game-card/game-card';
import { HasRole } from '@shared/directives/has-role';
import { PlatformBadge } from '@shared/directives/platform-badge';
import { Grupo } from '@shared/models/grupo';
import { Juego } from '@shared/models/juego';
import { etiquetaPlataforma, iconoPlataforma } from '@shared/utils/plataformas';

@Component({
  selector: 'app-juego-detalle',
  imports: [RouterLink, PlatformBadge, HasRole, GameCard],
  templateUrl: './juego-detalle.html',
  styleUrl: './juego-detalle.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class JuegoDetalle implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly auth = inject(Auth);
  private readonly juegoApi = inject(JuegoApi);
  private readonly grupoApi = inject(GrupoApi);
  readonly usuarioApi = inject(UsuarioApi);
  private readonly notificacion = inject(Notification);
  private readonly confirmar = inject(Confirm);

  readonly etiquetaPlataforma = etiquetaPlataforma;
  readonly iconoPlataforma = iconoPlataforma;

  readonly juegoId = signal<string>('');
  readonly juego = signal<Juego | null>(null);
  readonly cargando = signal(true);
  readonly noEncontrado = signal(false);
  readonly error = signal(false);
  readonly procesando = signal(false);

  readonly catalogoRelacionado = signal<Juego[]>([]);
  readonly gruposRelacionados = signal<Grupo[]>([]);

  readonly juegosSimilares = computed<Juego[]>(() => {
    const actual = this.juego();
    const otros = this.catalogoRelacionado().filter((j) => j._id !== this.juegoId());
    if (!actual) {
      return otros.slice(0, 4);
    }
    const conGeneroComun = otros.filter((j) =>
      j.generos.some((g) => actual.generos.includes(g)),
    );
    return (conGeneroComun.length >= 2 ? conGeneroComun : otros).slice(0, 4);
  });

  ngOnInit(): void {
    if (this.auth.estaAutenticado() && !this.usuarioApi.perfil()) {
      this.usuarioApi.obtenerPerfil().subscribe({ error: () => undefined });
    }

    this.juegoApi.listar(1, 8).subscribe({
      next: (res) => this.catalogoRelacionado.set(res.data),
      error: () => undefined,
    });

    this.grupoApi.listar(1, 4, '').subscribe({
      next: (res) => this.gruposRelacionados.set(res.data),
      error: () => undefined,
    });

    this.route.paramMap.subscribe((params) => {
      const id = params.get('id');
      if (id) {
        this.juegoId.set(id);
        this.cargarJuego(id);
      }
    });
  }

  cargarJuego(id = this.juegoId()): void {
    if (!id) return;
    this.cargando.set(true);
    this.noEncontrado.set(false);
    this.error.set(false);

    this.juegoApi.obtener(id).subscribe({
      next: (item) => {
        this.juego.set(item);
        this.cargando.set(false);
      },
      error: (err: HttpErrorResponse) => {
        this.juego.set(null);
        this.cargando.set(false);
        if (err.status === 404 || err.status === 400) {
          this.noEncontrado.set(true);
        } else {
          this.error.set(true);
        }
      },
    });
  }

  alternarJugando(juego: Juego): void {
    if (this.procesando()) return;

    if (this.usuarioApi.estaJugandoActualmente(juego._id)) {
      this.confirmar.pedir(
        `¿Seguro que deseas quitar "${juego.titulo}" de tus juegos activos? Pasará a tu historial de juegos pasados.`,
        () => {
          this.procesando.set(true);
          this.usuarioApi.quitarJuegoActivo(juego._id).subscribe({
            next: () => {
              this.procesando.set(false);
              this.notificacion.info(`Moviste "${juego.titulo}" a tu historial de juegos pasados.`);
            },
            error: () => this.procesando.set(false),
          });
        },
        'Quitar de juegos activos',
      );
      return;
    }

    this.procesando.set(true);
    this.usuarioApi.agregarJuegoActivo(juego._id, true).subscribe({
      next: () => {
        this.procesando.set(false);
        this.notificacion.exito(`¡Agregaste "${juego.titulo}" a tus juegos activos!`);
      },
      error: () => this.procesando.set(false),
    });
  }

  alternarBuscaSquad(juego: Juego): void {
    if (this.procesando()) return;

    const nuevoEstado = !this.usuarioApi.estaBuscandoEquipo(juego._id);
    this.procesando.set(true);
    this.usuarioApi.agregarJuegoActivo(juego._id, nuevoEstado).subscribe({
      next: () => {
        this.procesando.set(false);
        if (nuevoEstado) {
          this.notificacion.exito(`Activaste "Buscando squad" para ${juego.titulo}.`);
        } else {
          this.notificacion.info(`Desactivaste "Buscando squad" para ${juego.titulo}.`);
        }
      },
      error: () => this.procesando.set(false),
    });
  }

  moverAJugadosAntes(juego: Juego): void {
    if (this.procesando()) return;

    if (this.usuarioApi.fueJugadoAntes(juego._id)) {
      this.confirmar.pedir(
        `¿Deseas eliminar "${juego.titulo}" de tu lista de juegos jugados anteriormente?`,
        () => {
          this.procesando.set(true);
          this.usuarioApi.quitarJuegoPasado(juego._id).subscribe({
            next: () => {
              this.procesando.set(false);
              this.notificacion.info(`Se quitó "${juego.titulo}" de tu historial.`);
            },
            error: () => this.procesando.set(false),
          });
        },
        'Quitar del historial',
      );
      return;
    }

    this.confirmar.pedir(
      `¿Quieres marcar "${juego.titulo}" como jugado anteriormente?`,
      () => {
        this.procesando.set(true);
        this.usuarioApi.agregarJuegoPasado(juego._id).subscribe({
          next: () => {
            this.procesando.set(false);
            this.notificacion.exito(`"${juego.titulo}" fue guardado en tus juegos pasados.`);
          },
          error: () => this.procesando.set(false),
        });
      },
      'Guardar en jugados antes',
    );
  }

  async eliminarJuegoAdmin(juego: Juego): Promise<void> {
    if (this.procesando()) return;
    const confirmado = await this.confirmar.pedirAsync(
      `¿Deseas desactivar "${juego.titulo}" del catálogo para todos los usuarios?`,
      'Eliminar juego',
    );
    if (!confirmado) return;

    this.procesando.set(true);
    this.juegoApi.eliminar(juego._id).subscribe({
      next: () => {
        this.procesando.set(false);
        this.notificacion.exito(`"${juego.titulo}" eliminado del catálogo.`);
        this.router.navigate(['/juegos']);
      },
      error: () => this.procesando.set(false),
    });
  }
}
