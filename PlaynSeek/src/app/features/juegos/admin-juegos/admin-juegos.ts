// ============================================================
// features/juegos/admin-juegos/admin-juegos.ts
// Gestion del catalogo de juegos para administradores (RAWG)
// ============================================================

import {
  ChangeDetectionStrategy,
  Component,
  OnDestroy,
  OnInit,
  inject,
  signal,
} from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { Subject, Subscription, debounceTime, distinctUntilChanged } from 'rxjs';

import { Confirm } from '@core/services/confirm';
import { JuegoApi, ResultadoRawg } from '@core/services/juego-api';
import { Notification } from '@core/services/notification';
import { PlatformBadge } from '@shared/directives/platform-badge';
import { Juego } from '@shared/models/juego';
import { PLATAFORMAS, Plataforma } from '@shared/models/usuario';
import { etiquetaPlataforma, iconoPlataforma } from '@shared/utils/plataformas';
import { noSoloEspacios } from '@shared/validators/no-solo-espacios';

const LIMITE = 10;

@Component({
  selector: 'app-admin-juegos',
  imports: [RouterLink, ReactiveFormsModule, PlatformBadge],
  templateUrl: './admin-juegos.html',
  styleUrl: './admin-juegos.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AdminJuegos implements OnInit, OnDestroy {
  private readonly fb = inject(FormBuilder);
  private readonly juegoApi = inject(JuegoApi);
  private readonly notificacion = inject(Notification);
  private readonly confirmar = inject(Confirm);

  readonly etiquetaPlataforma = etiquetaPlataforma;
  readonly iconoPlataforma = iconoPlataforma;
  readonly plataformasCatalogo = PLATAFORMAS;

  // Busqueda RAWG
  readonly terminoRawg = signal('');
  readonly buscandoRawg = signal(false);
  readonly resultadosRawg = signal<ResultadoRawg[]>([]);
  readonly busquedaRealizada = signal(false);
  readonly importandoId = signal<number | null>(null);

  // Catalogo en MongoDB
  readonly juegos = signal<Juego[]>([]);
  readonly cargando = signal(true);
  readonly error = signal(false);
  readonly pagina = signal(1);
  readonly totalPaginas = signal(0);
  readonly total = signal(0);
  readonly procesandoId = signal<string | null>(null);

  // Edicion
  readonly juegoEnEdicion = signal<Juego | null>(null);
  readonly plataformasEdicion = signal<Plataforma[]>([]);
  readonly guardandoEdicion = signal(false);

  readonly formularioEdicion = this.fb.nonNullable.group({
    titulo: ['', [Validators.required, Validators.minLength(2), noSoloEspacios()]],
    imagen: [''],
    generosTexto: [''],
  });

  private readonly entradaBusqueda$ = new Subject<string>();
  private subBusqueda?: Subscription;

  ngOnInit(): void {
    this.cargarCatalogo();
    this.subBusqueda = this.entradaBusqueda$
      .pipe(debounceTime(350), distinctUntilChanged())
      .subscribe((termino) => {
        if (termino.trim().length >= 2) {
          this.buscarEnRawg();
        }
      });
  }

  ngOnDestroy(): void {
    this.subBusqueda?.unsubscribe();
  }

  alEscribirRawg(valor: string): void {
    this.terminoRawg.set(valor);
    this.entradaBusqueda$.next(valor);
  }

  buscarEnRawg(): void {
    const consulta = this.terminoRawg().trim();
    if (!consulta) {
      this.notificacion.advertencia('Escribe el nombre de un juego para buscar en RAWG.');
      return;
    }

    this.buscandoRawg.set(true);
    this.busquedaRealizada.set(true);
    this.juegoApi.buscarEnRawg(consulta).subscribe({
      next: (res) => {
        this.resultadosRawg.set((res.results ?? []).slice(0, 8));
        this.buscandoRawg.set(false);
      },
      error: () => {
        this.resultadosRawg.set([]);
        this.buscandoRawg.set(false);
      },
    });
  }

  importar(item: ResultadoRawg): void {
    if (this.importandoId() !== null) return;

    this.importandoId.set(item.id);
    this.juegoApi.importarDesdeRawg(item.id).subscribe({
      next: (res) => {
        this.importandoId.set(null);
        this.notificacion.exito(res.message || `"${item.name}" importado al catálogo.`);
        this.cargarCatalogo();
      },
      error: () => {
        this.importandoId.set(null);
      },
    });
  }

  cargarCatalogo(): void {
    this.cargando.set(true);
    this.error.set(false);

    this.juegoApi.listar(this.pagina(), LIMITE).subscribe({
      next: (res) => {
        this.juegos.set(res.data);
        this.totalPaginas.set(res.totalPaginas);
        this.total.set(res.total);
        this.cargando.set(false);
      },
      error: () => {
        this.error.set(true);
        this.cargando.set(false);
      },
    });
  }

  paginaAnterior(): void {
    if (this.pagina() > 1) {
      this.pagina.update((p) => p - 1);
      this.cargarCatalogo();
    }
  }

  paginaSiguiente(): void {
    if (this.pagina() < this.totalPaginas()) {
      this.pagina.update((p) => p + 1);
      this.cargarCatalogo();
    }
  }

  iniciarEdicion(juego: Juego): void {
    this.juegoEnEdicion.set(juego);
    this.formularioEdicion.reset({
      titulo: juego.titulo,
      imagen: juego.imagen ?? '',
      generosTexto: juego.generos.join(', '),
    });
    this.plataformasEdicion.set([...juego.plataformas]);
  }

  cancelarEdicion(): void {
    this.juegoEnEdicion.set(null);
    this.plataformasEdicion.set([]);
  }

  alternarPlataformaEdicion(plat: Plataforma): void {
    this.plataformasEdicion.update((lista) =>
      lista.includes(plat) ? lista.filter((p) => p !== plat) : [...lista, plat],
    );
  }

  guardarEdicion(): void {
    const objetivo = this.juegoEnEdicion();
    if (!objetivo || this.guardandoEdicion()) return;

    if (this.formularioEdicion.invalid) {
      this.formularioEdicion.markAllAsTouched();
      return;
    }

    const { titulo, imagen, generosTexto } = this.formularioEdicion.getRawValue();
    const generos = generosTexto
      .split(',')
      .map((g) => g.trim())
      .filter(Boolean);

    this.guardandoEdicion.set(true);
    this.juegoApi
      .actualizar(objetivo._id, {
        titulo: titulo.trim(),
        imagen: imagen.trim(),
        generos,
        plataformas: this.plataformasEdicion(),
      })
      .subscribe({
        next: (actualizado) => {
          this.juegos.update((lista) =>
            lista.map((j) => (j._id === actualizado._id ? actualizado : j)),
          );
          this.guardandoEdicion.set(false);
          this.juegoEnEdicion.set(null);
          this.notificacion.exito(`"${actualizado.titulo}" actualizado correctamente.`);
        },
        error: () => {
          this.guardandoEdicion.set(false);
        },
      });
  }

  async eliminarJuego(juego: Juego): Promise<void> {
    const confirmado = await this.confirmar.pedirAsync(
      `¿Deseas desactivar "${juego.titulo}" del catálogo? Podrás reactivarlo más adelante importándolo desde RAWG.`,
      'Eliminar juego del catálogo',
    );
    if (!confirmado) return;

    this.procesandoId.set(juego._id);
    this.juegoApi.eliminar(juego._id).subscribe({
      next: () => {
        this.procesandoId.set(null);
        this.notificacion.exito(`"${juego.titulo}" fue eliminado del catálogo.`);
        if (this.juegoEnEdicion()?._id === juego._id) {
          this.cancelarEdicion();
        }
        this.cargarCatalogo();
      },
      error: () => {
        this.procesandoId.set(null);
      },
    });
  }

  yaImportado(rawgId: number): boolean {
    return this.juegos().some((j) => j.id_api === rawgId);
  }
}
