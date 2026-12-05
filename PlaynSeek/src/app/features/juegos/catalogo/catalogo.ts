import {
  ChangeDetectionStrategy,
  Component,
  OnDestroy,
  OnInit,
  computed,
  inject,
  signal,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { Subject, Subscription, debounceTime, distinctUntilChanged } from 'rxjs';

import { Auth } from '@core/services/auth';
import { Confirm } from '@core/services/confirm';
import { JuegoApi } from '@core/services/juego-api';
import { Notification } from '@core/services/notification';
import { UsuarioApi } from '@core/services/usuario-api';
import { HasRole } from '@shared/directives/has-role';
import { PlatformBadge } from '@shared/directives/platform-badge';
import { Juego } from '@shared/models/juego';
import { Plataforma } from '@shared/models/usuario';
import { etiquetaPlataforma, iconoPlataforma } from '@shared/utils/plataformas';
import { JuegoPreview } from './juego-preview/juego-preview';

type CriterioOrden = 'nombre' | 'plataformas' | 'generos';

interface OpcionPlataforma {
  valor: Plataforma | 'todas';
  etiqueta: string;
  icono: string;
}

const LIMITE = 12;

@Component({
  selector: 'app-catalogo',
  imports: [RouterLink, PlatformBadge, HasRole, JuegoPreview],
  templateUrl: './catalogo.html',
  styleUrl: './catalogo.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Catalogo implements OnInit, OnDestroy {
  private readonly juegoApi = inject(JuegoApi);
  private readonly auth = inject(Auth);
  readonly usuarioApi = inject(UsuarioApi);
  readonly notificacion = inject(Notification);
  private readonly confirmar = inject(Confirm);

  readonly etiquetaPlataforma = etiquetaPlataforma;
  readonly iconoPlataforma = iconoPlataforma;

  // Datos desde el API
  readonly juegos = signal<Juego[]>([]);
  readonly cargando = signal(true);
  readonly error = signal(false);
  readonly pagina = signal(1);
  readonly totalPaginas = signal(0);
  readonly total = signal(0);
  readonly procesandoJuegoId = signal<string | null>(null);

  // Filtros en pantalla
  readonly busquedaInput = signal('');
  readonly busqueda = signal('');
  readonly generoSeleccionado = signal<string>('Todos');
  readonly plataformaSeleccionada = signal<Plataforma | 'todas'>('todas');
  readonly soloMisJuegos = signal(false);
  readonly orden = signal<CriterioOrden>('nombre');
  readonly juegoPreviewId = signal<string | null>(null);

  readonly plataformasDisponibles: OpcionPlataforma[] = [
    { valor: 'todas', etiqueta: 'Todas', icono: 'bi-grid-fill' },
    { valor: 'pc', etiqueta: 'PC', icono: 'bi-pc-display' },
    { valor: 'playstation', etiqueta: 'PlayStation', icono: 'bi-controller' },
    { valor: 'xbox', etiqueta: 'Xbox', icono: 'bi-xbox' },
    { valor: 'nintendo_switch', etiqueta: 'Switch', icono: 'bi-nintendo-switch' },
    { valor: 'mobile', etiqueta: 'Móvil', icono: 'bi-phone' },
  ];

  readonly generosDisponibles = computed<string[]>(() => {
    const unicos = new Set<string>();
    for (const juego of this.juegos()) {
      for (const genero of juego.generos) {
        unicos.add(genero);
      }
    }
    return ['Todos', ...[...unicos].sort((a, b) => a.localeCompare(b, 'es'))];
  });

  readonly juegosFiltrados = computed(() => {
    const termino = this.busqueda().trim().toLowerCase();
    const genero = this.generoSeleccionado();
    const plataforma = this.plataformaSeleccionada();
    const soloMios = this.soloMisJuegos();
    const criterio = this.orden();

    const filtrados = this.juegos().filter((juego) => {
      if (juego.activo === false) {
        return false;
      }

      if (soloMios && !this.usuarioApi.estaJugandoActualmente(juego._id)) {
        return false;
      }

      if (genero !== 'Todos' && !juego.generos.includes(genero)) {
        return false;
      }

      if (plataforma !== 'todas' && !juego.plataformas.includes(plataforma)) {
        return false;
      }

      if (termino) {
        const coincideTitulo = juego.titulo.toLowerCase().includes(termino);
        const coincideGenero = juego.generos.some((g) => g.toLowerCase().includes(termino));
        return coincideTitulo || coincideGenero;
      }

      return true;
    });

    return [...filtrados].sort((a, b) => {
      switch (criterio) {
        case 'plataformas':
          return b.plataformas.length - a.plataformas.length;
        case 'generos':
          return b.generos.length - a.generos.length;
        case 'nombre':
        default:
          return a.titulo.localeCompare(b.titulo, 'es');
      }
    });
  });

  readonly juegoPreview = computed<Juego | null>(() => {
    const id = this.juegoPreviewId();
    if (!id) {
      return null;
    }
    return this.juegos().find((j) => j._id === id) ?? null;
  });

  readonly tituloSeccion = computed(() => {
    if (this.soloMisJuegos()) {
      return 'Mi rotación activa';
    }
    const plat = this.plataformaSeleccionada();
    if (plat === 'todas') {
      return 'Catálogo de juegos';
    }
    return `Juegos en ${this.etiquetaPlataforma(plat)}`;
  });

  private readonly filtroBusqueda$ = new Subject<string>();
  private subBusqueda?: Subscription;

  ngOnInit(): void {
    this.cargar();
    if (this.auth.estaAutenticado() && !this.usuarioApi.perfil()) {
      this.usuarioApi.obtenerPerfil().subscribe({ error: () => undefined });
    }

    this.subBusqueda = this.filtroBusqueda$
      .pipe(debounceTime(250), distinctUntilChanged())
      .subscribe((valor) => this.busqueda.set(valor));
  }

  ngOnDestroy(): void {
    this.subBusqueda?.unsubscribe();
  }

  cargar(): void {
    this.cargando.set(true);
    this.error.set(false);

    this.juegoApi.listar(this.pagina(), LIMITE).subscribe({
      next: (respuesta) => {
        this.juegos.set(respuesta.data);
        this.totalPaginas.set(respuesta.totalPaginas);
        this.total.set(respuesta.total);
        this.cargando.set(false);

        const actualId = this.juegoPreviewId();
        if (actualId && !respuesta.data.some((j) => j._id === actualId)) {
          this.juegoPreviewId.set(respuesta.data[0]?._id ?? null);
        } else if (!actualId && respuesta.data.length > 0) {
          this.juegoPreviewId.set(respuesta.data[0]._id);
        }
      },
      error: () => {
        this.error.set(true);
        this.cargando.set(false);
      },
    });
  }

  alEscribirBusqueda(valor: string): void {
    this.busquedaInput.set(valor);
    this.filtroBusqueda$.next(valor);
  }

  limpiarBusqueda(): void {
    this.busquedaInput.set('');
    this.busqueda.set('');
  }

  paginaAnterior(): void {
    if (this.pagina() > 1) {
      this.pagina.update((p) => p - 1);
      this.cargar();
    }
  }

  paginaSiguiente(): void {
    if (this.pagina() < this.totalPaginas()) {
      this.pagina.update((p) => p + 1);
      this.cargar();
    }
  }

  seleccionarJuego(juego: Juego): void {
    this.juegoPreviewId.set(juego._id);
  }

  cerrarPreview(): void {
    this.juegoPreviewId.set(null);
  }

  seleccionarGenero(genero: string): void {
    this.generoSeleccionado.set(genero);
  }

  seleccionarPlataforma(plataforma: Plataforma | 'todas'): void {
    this.plataformaSeleccionada.set(plataforma);
  }

  alternarSoloMisJuegos(): void {
    this.soloMisJuegos.update((v) => !v);
    if (this.soloMisJuegos()) {
      this.notificacion.info('Mostrando únicamente tus juegos activos.');
    }
  }

  limpiarFiltros(): void {
    this.busquedaInput.set('');
    this.busqueda.set('');
    this.generoSeleccionado.set('Todos');
    this.plataformaSeleccionada.set('todas');
    this.soloMisJuegos.set(false);
    this.notificacion.info('Filtros del catálogo restablecidos.');
  }

  alternarJugandoActualmente(juego: Juego): void {
    if (this.procesandoJuegoId()) return;

    if (this.usuarioApi.estaJugandoActualmente(juego._id)) {
      this.confirmar.pedir(
        `¿Deseas mover "${juego.titulo}" fuera de tus juegos activos? Pasará a tu historial de juegos pasados.`,
        () => {
          this.procesandoJuegoId.set(juego._id);
          this.usuarioApi.quitarJuegoActivo(juego._id).subscribe({
            next: () => {
              this.procesandoJuegoId.set(null);
              this.notificacion.info(`"${juego.titulo}" se movió a tu historial de juegos pasados.`);
            },
            error: () => this.procesandoJuegoId.set(null),
          });
        },
        'Quitar juego activo',
      );
      return;
    }

    this.procesandoJuegoId.set(juego._id);
    this.usuarioApi.agregarJuegoActivo(juego._id, true).subscribe({
      next: () => {
        this.procesandoJuegoId.set(null);
        this.notificacion.exito(`¡Agregaste "${juego.titulo}" a tus juegos activos!`);
      },
      error: () => this.procesandoJuegoId.set(null),
    });
  }

  alternarBuscaSquad(juego: Juego): void {
    if (this.procesandoJuegoId()) return;

    const nuevoEstado = !this.usuarioApi.estaBuscandoEquipo(juego._id);
    this.procesandoJuegoId.set(juego._id);
    this.usuarioApi.agregarJuegoActivo(juego._id, nuevoEstado).subscribe({
      next: () => {
        this.procesandoJuegoId.set(null);
        if (nuevoEstado) {
          this.notificacion.exito(`Ahora apareces como "Buscando squad" en ${juego.titulo}.`);
        } else {
          this.notificacion.info(`Pausaste la búsqueda de squad para ${juego.titulo}.`);
        }
      },
      error: () => this.procesandoJuegoId.set(null),
    });
  }

  marcarJugadoAntes(juego: Juego): void {
    if (this.procesandoJuegoId()) return;

    if (this.usuarioApi.fueJugadoAntes(juego._id)) {
      this.confirmar.pedir(
        `¿Quieres quitar "${juego.titulo}" de tu historial de juegos pasados?`,
        () => {
          this.procesandoJuegoId.set(juego._id);
          this.usuarioApi.quitarJuegoPasado(juego._id).subscribe({
            next: () => {
              this.procesandoJuegoId.set(null);
              this.notificacion.info(`Se eliminó "${juego.titulo}" de tus juegos pasados.`);
            },
            error: () => this.procesandoJuegoId.set(null),
          });
        },
        'Quitar de jugados antes',
      );
      return;
    }

    this.confirmar.pedir(
      `¿Quieres marcar "${juego.titulo}" en tu historial de juegos pasados?`,
      () => {
        this.procesandoJuegoId.set(juego._id);
        this.usuarioApi.agregarJuegoPasado(juego._id).subscribe({
          next: () => {
            this.procesandoJuegoId.set(null);
            this.notificacion.exito(`Guardaste "${juego.titulo}" en tus juegos jugados anteriormente.`);
          },
          error: () => this.procesandoJuegoId.set(null),
        });
      },
      'Guardar en jugados antes',
    );
  }
}
