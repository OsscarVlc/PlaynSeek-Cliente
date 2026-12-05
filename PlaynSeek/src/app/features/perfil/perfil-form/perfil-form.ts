import {
  ChangeDetectionStrategy,
  Component,
  OnInit,
  computed,
  inject,
  signal,
} from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { switchMap } from 'rxjs';

import { Auth } from '@core/services/auth';
import { Confirm } from '@core/services/confirm';
import { JuegoApi } from '@core/services/juego-api';
import { Notification } from '@core/services/notification';
import { ActualizarPerfilDto, UsuarioApi } from '@core/services/usuario-api';
import { PlatformBadge } from '@shared/directives/platform-badge';
import { Juego } from '@shared/models/juego';
import {
  IDIOMAS,
  Idioma,
  MODOS_DE_JUEGO,
  ModoDeJuego,
  PLATAFORMAS,
  Plataforma,
  PlataformaUsuario,
  SEXOS,
  Sexo,
  Usuario,
} from '@shared/models/usuario';
import { etiquetaPlataforma, iconoPlataforma } from '@shared/utils/plataformas';
import { noSoloEspacios } from '@shared/validators/no-solo-espacios';

const TIPOS_FOTO_PERMITIDOS = ['image/jpeg', 'image/png', 'image/webp'];
const TAMANO_MAX_FOTO_BYTES = 5 * 1024 * 1024;

@Component({
  selector: 'app-perfil-form',
  imports: [ReactiveFormsModule, RouterLink, PlatformBadge],
  templateUrl: './perfil-form.html',
  styleUrl: './perfil-form.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PerfilForm implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly router = inject(Router);
  readonly auth = inject(Auth);
  readonly usuarioApi = inject(UsuarioApi);
  private readonly juegoApi = inject(JuegoApi);
  private readonly notificacion = inject(Notification);
  private readonly confirmar = inject(Confirm);

  readonly etiquetaPlataforma = etiquetaPlataforma;
  readonly iconoPlataforma = iconoPlataforma;

  readonly sexos = SEXOS;
  readonly modosDisponibles = MODOS_DE_JUEGO;
  readonly idiomasDisponibles = IDIOMAS;
  readonly plataformasCatalogo = PLATAFORMAS;

  readonly diasSemana = [
    'lunes',
    'martes',
    'miércoles',
    'jueves',
    'viernes',
    'sábado',
    'domingo',
  ];

  readonly bloquesHorario = [
    { valor: 'mañana', etiqueta: 'Mañana (08:00 - 12:00)', icono: 'bi-sunrise' },
    { valor: 'tarde', etiqueta: 'Tarde (12:00 - 19:00)', icono: 'bi-sun' },
    { valor: 'noche', etiqueta: 'Noche (19:00 - 00:00)', icono: 'bi-moon-stars' },
    { valor: 'madrugada', etiqueta: 'Madrugada (00:00+)', icono: 'bi-stars' },
  ];

  readonly zonasHorariasBase = [
    'America/Mexico_City',
    'America/Monterrey',
    'America/Bogota',
    'America/Lima',
    'America/Santiago',
    'America/Argentina/Buenos_Aires',
    'Europe/Madrid',
  ];

  // Estado de red y datos
  readonly cargando = signal(true);
  readonly errorCarga = signal(false);
  readonly guardando = signal(false);
  readonly desactivando = signal(false);
  readonly procesandoJuego = signal(false);

  private readonly perfilBase = signal<Usuario | null>(null);
  readonly catalogoJuegos = signal<Juego[]>([]);

  // Foto de perfil
  readonly fotoPreview = signal<string | null>(null);
  readonly archivoFoto = signal<File | null>(null);
  readonly fotoEliminada = signal(false);

  // Colecciones editables del perfil
  readonly disponibilidad = signal<string[]>([]);
  readonly horarioJuego = signal<string[]>([]);
  readonly idiomas = signal<Idioma[]>([]);
  readonly modosJuego = signal<ModoDeJuego[]>([]);
  readonly plataformas = signal<PlataformaUsuario[]>([]);

  readonly nuevaPlataforma = signal<Plataforma>('pc');
  readonly nuevoGamertag = signal<string>('');
  readonly juegoParaAgregar = signal<string>('');

  readonly formulario = this.fb.group({
    nombre: this.fb.nonNullable.control(this.auth.usuarioActual?.nombre ?? '', [
      Validators.required,
      Validators.minLength(3),
      Validators.maxLength(50),
      noSoloEspacios(),
    ]),
    correo: this.fb.nonNullable.control(this.auth.usuarioActual?.correo ?? '', [
      Validators.required,
      Validators.email,
    ]),
    edad: this.fb.control<number | null>(null, [Validators.min(13), Validators.max(99)]),
    sexo: this.fb.nonNullable.control<Sexo | ''>(''),
    zona_horaria: this.fb.nonNullable.control<string>(''),
  });

  readonly zonasHorarias = computed<string[]>(() => {
    const zonaGuardada = this.perfilBase()?.zona_horaria;
    if (zonaGuardada && !this.zonasHorariasBase.includes(zonaGuardada)) {
      return [zonaGuardada, ...this.zonasHorariasBase];
    }
    return this.zonasHorariasBase;
  });

  readonly juegosNoActivos = computed<Juego[]>(() =>
    this.catalogoJuegos().filter((j) => !this.usuarioApi.estaJugandoActualmente(j._id)),
  );

  readonly porcentajeCompletado = computed<number>(() => {
    let puntos = 2;
    if (this.disponibilidad().length > 0) puntos++;
    if (this.horarioJuego().length > 0) puntos++;
    if (this.idiomas().length > 0) puntos++;
    if (this.modosJuego().length > 0) puntos++;
    if (this.plataformas().length > 0) puntos++;
    if (this.usuarioApi.juegosActivos().length > 0) puntos++;
    return Math.round((puntos / 8) * 100);
  });

  ngOnInit(): void {
    this.cargarPerfil();
    this.cargarCatalogoJuegos();
  }

  cargarPerfil(): void {
    this.cargando.set(true);
    this.errorCarga.set(false);

    this.usuarioApi.obtenerPerfil().subscribe({
      next: (usuario) => {
        this.perfilBase.set(usuario);
        this.aplicarUsuarioEnFormulario(usuario);
        this.cargando.set(false);
      },
      error: () => {
        this.errorCarga.set(true);
        this.cargando.set(false);
      },
    });
  }

  private cargarCatalogoJuegos(): void {
    this.juegoApi.listar(1, 50).subscribe({
      next: (res) => {
        this.catalogoJuegos.set(res.data);
        const primeroDisponible = res.data.find(
          (j) => !this.usuarioApi.estaJugandoActualmente(j._id),
        );
        if (primeroDisponible) {
          this.juegoParaAgregar.set(primeroDisponible._id);
        }
      },
      error: () => {
        // Si el catalogo no carga, el resto del perfil sigue siendo editable
        this.catalogoJuegos.set([]);
      },
    });
  }

  private aplicarUsuarioEnFormulario(usuario: Usuario): void {
    this.formulario.reset({
      nombre: usuario.nombre ?? '',
      correo: usuario.correo ?? '',
      edad: usuario.edad ?? null,
      sexo: (usuario.sexo ?? '') as Sexo | '',
      zona_horaria: usuario.zona_horaria ?? '',
    });
    this.fotoPreview.set(usuario.foto_perfil || null);
    this.archivoFoto.set(null);
    this.fotoEliminada.set(false);
    this.disponibilidad.set([...(usuario.disponibilidad ?? [])]);
    this.horarioJuego.set([...(usuario.horario_juego ?? [])]);
    this.idiomas.set([...(usuario.idiomas ?? [])]);
    this.modosJuego.set([...(usuario.modo_juego ?? [])]);
    this.plataformas.set([...(usuario.plataformas ?? [])]);
  }

  iniciales(): string {
    const nombre = this.formulario.controls.nombre.value || 'Jugador';
    return nombre
      .split(' ')
      .filter(Boolean)
      .slice(0, 2)
      .map((p) => p.charAt(0).toUpperCase())
      .join('');
  }

  seleccionarFoto(event: Event): void {
    const input = event.target as HTMLInputElement;
    const archivo = input.files?.[0];
    if (!archivo) {
      return;
    }

    if (!TIPOS_FOTO_PERMITIDOS.includes(archivo.type)) {
      this.notificacion.error('Formato no permitido. Usa JPG, PNG o WebP.');
      input.value = '';
      return;
    }

    if (archivo.size > TAMANO_MAX_FOTO_BYTES) {
      this.notificacion.error('La imagen supera el tamaño máximo de 5 MB.');
      input.value = '';
      return;
    }

    this.archivoFoto.set(archivo);
    this.fotoEliminada.set(false);

    const lector = new FileReader();
    lector.onload = () => {
      if (typeof lector.result === 'string') {
        this.fotoPreview.set(lector.result);
        this.notificacion.info('Foto lista. Guarda cambios para subirla a tu perfil.');
      }
    };
    lector.readAsDataURL(archivo);
  }

  quitarFoto(input: HTMLInputElement): void {
    this.confirmar.pedir(
      '¿Deseas quitar tu foto de perfil y volver a mostrar tus iniciales al guardar?',
      () => {
        this.fotoPreview.set(null);
        this.archivoFoto.set(null);
        this.fotoEliminada.set(true);
        input.value = '';
        this.notificacion.info('Foto marcada para quitar. Guarda cambios para confirmar.');
      },
      'Quitar foto de perfil',
    );
  }

  alternarDia(dia: string): void {
    this.disponibilidad.update((lista) =>
      lista.includes(dia) ? lista.filter((d) => d !== dia) : [...lista, dia],
    );
  }

  alternarHorario(bloque: string): void {
    this.horarioJuego.update((lista) =>
      lista.includes(bloque) ? lista.filter((b) => b !== bloque) : [...lista, bloque],
    );
  }

  alternarIdioma(idioma: Idioma): void {
    this.idiomas.update((lista) =>
      lista.includes(idioma) ? lista.filter((i) => i !== idioma) : [...lista, idioma],
    );
  }

  alternarModo(modo: ModoDeJuego): void {
    this.modosJuego.update((lista) =>
      lista.includes(modo) ? lista.filter((m) => m !== modo) : [...lista, modo],
    );
  }

  agregarPlataforma(): void {
    const nombre = this.nuevaPlataforma();
    const gamertag = this.nuevoGamertag().trim();

    if (!gamertag) {
      this.notificacion.advertencia('Escribe tu gamertag o ID antes de agregar la plataforma.');
      return;
    }

    const existe = this.plataformas().some((p) => p.nombre === nombre);
    if (existe) {
      this.plataformas.update((lista) =>
        lista.map((p) => (p.nombre === nombre ? { nombre, gamertag } : p)),
      );
      this.notificacion.info(
        `Se actualizó tu gamertag en ${this.etiquetaPlataforma(nombre)}. Guarda para aplicar.`,
      );
    } else {
      this.plataformas.update((lista) => [...lista, { nombre, gamertag }]);
      this.notificacion.exito(
        `Plataforma ${this.etiquetaPlataforma(nombre)} vinculada. Guarda para aplicar.`,
      );
    }

    this.nuevoGamertag.set('');
  }

  eliminarPlataforma(plat: PlataformaUsuario): void {
    this.confirmar.pedir(
      `¿Deseas desvincular tu cuenta de ${this.etiquetaPlataforma(plat.nombre)} (${plat.gamertag}) de tu perfil?`,
      () => {
        this.plataformas.update((lista) => lista.filter((item) => item.nombre !== plat.nombre));
        this.notificacion.info(
          `Plataforma ${this.etiquetaPlataforma(plat.nombre)} quitada. Guarda para aplicar.`,
        );
      },
      'Desvincular plataforma',
    );
  }

  agregarJuegoARotacion(): void {
    const id = this.juegoParaAgregar() || this.juegosNoActivos()[0]?._id;
    if (!id || this.procesandoJuego()) {
      return;
    }

    const titulo = this.tituloJuego(id);
    this.procesandoJuego.set(true);
    this.usuarioApi.agregarJuegoActivo(id, true).subscribe({
      next: () => {
        this.procesandoJuego.set(false);
        this.notificacion.exito(`"${titulo}" fue agregado a tus juegos activos.`);
        const siguiente = this.juegosNoActivos()[0];
        this.juegoParaAgregar.set(siguiente?._id ?? '');
      },
      error: () => this.procesandoJuego.set(false),
    });
  }

  quitarJuegoActivo(juegoId: string): void {
    if (this.procesandoJuego()) return;
    const titulo = this.tituloJuego(juegoId);
    this.confirmar.pedir(
      `¿Deseas quitar "${titulo}" completamente de tu rotación activa?`,
      () => {
        this.procesandoJuego.set(true);
        // El back mueve el juego a pasados al borrar de activos; encadenamos quitarJuegoPasado
        // para que "Quitar" lo elimine de ambas listas, mientras "Jugado antes" lo conserva en historial.
        this.usuarioApi
          .quitarJuegoActivo(juegoId)
          .pipe(switchMap(() => this.usuarioApi.quitarJuegoPasado(juegoId)))
          .subscribe({
            next: () => {
              this.procesandoJuego.set(false);
              this.notificacion.info(`"${titulo}" se quitó de tus juegos activos.`);
            },
            error: () => this.procesandoJuego.set(false),
          });
      },
      'Quitar juego activo',
    );
  }

  moverJuegoAHistorial(juegoId: string): void {
    if (this.procesandoJuego()) return;
    const titulo = this.tituloJuego(juegoId);
    this.confirmar.pedir(
      `¿Quieres mover "${titulo}" a tu historial de juegos pasados?`,
      () => {
        this.procesandoJuego.set(true);
        this.usuarioApi.quitarJuegoActivo(juegoId).subscribe({
          next: () => {
            this.procesandoJuego.set(false);
            this.notificacion.exito(`"${titulo}" se movió a tus juegos jugados anteriormente.`);
          },
          error: () => this.procesandoJuego.set(false),
        });
      },
      'Mover a juegos pasados',
    );
  }

  reactivarJuegoPasado(juegoId: string): void {
    if (this.procesandoJuego()) return;
    const titulo = this.tituloJuego(juegoId);
    this.procesandoJuego.set(true);
    this.usuarioApi.agregarJuegoActivo(juegoId, true).subscribe({
      next: () => {
        this.procesandoJuego.set(false);
        this.notificacion.exito(`¡Volviste a activar "${titulo}" en tu rotación!`);
      },
      error: () => this.procesandoJuego.set(false),
    });
  }

  quitarJuegoPasado(juegoId: string): void {
    if (this.procesandoJuego()) return;
    const titulo = this.tituloJuego(juegoId);
    this.confirmar.pedir(
      `¿Deseas eliminar "${titulo}" de tu historial de juegos pasados?`,
      () => {
        this.procesandoJuego.set(true);
        this.usuarioApi.quitarJuegoPasado(juegoId).subscribe({
          next: () => {
            this.procesandoJuego.set(false);
            this.notificacion.info(`Se eliminó "${titulo}" de tu historial.`);
          },
          error: () => this.procesandoJuego.set(false),
        });
      },
      'Eliminar del historial',
    );
  }

  alternarBuscaEquipoEnPerfil(juegoId: string): void {
    if (this.procesandoJuego()) return;
    const titulo = this.tituloJuego(juegoId);
    const nuevoEstado = !this.usuarioApi.estaBuscandoEquipo(juegoId);

    this.procesandoJuego.set(true);
    this.usuarioApi.agregarJuegoActivo(juegoId, nuevoEstado).subscribe({
      next: () => {
        this.procesandoJuego.set(false);
        if (nuevoEstado) {
          this.notificacion.exito(`Buscando squad activado para ${titulo}.`);
        } else {
          this.notificacion.info(`Buscando squad pausado para ${titulo}.`);
        }
      },
      error: () => this.procesandoJuego.set(false),
    });
  }

  restablecerFormulario(): void {
    const base = this.perfilBase();
    if (!base) return;

    this.confirmar.pedir(
      '¿Deseas descartar los cambios no guardados y restaurar los últimos datos guardados en el servidor?',
      () => {
        this.aplicarUsuarioEnFormulario(base);
        this.notificacion.info('Se restauraron los datos guardados de tu perfil.');
      },
      'Restablecer perfil',
    );
  }

  async desactivarCuenta(): Promise<void> {
    if (this.desactivando()) return;

    const confirmado = await this.confirmar.pedirAsync(
      '¿Estás seguro de que deseas eliminar/desactivar tu cuenta? Se cerrará tu sesión y dejarás de aparecer en Play N Seek.',
      'Eliminar cuenta',
    );
    if (!confirmado) return;

    this.desactivando.set(true);
    this.usuarioApi.eliminarCuenta().subscribe({
      next: () => {
        this.desactivando.set(false);
        this.auth.cerrarSesion();
        this.notificacion.advertencia('Tu cuenta fue desactivada correctamente.');
        this.router.navigate(['/']);
      },
      error: () => this.desactivando.set(false),
    });
  }

  guardarPerfil(): void {
    if (this.guardando()) return;

    if (this.formulario.invalid) {
      this.formulario.markAllAsTouched();
      this.notificacion.error('Por favor revisa los campos obligatorios (nombre, correo y edad).');
      return;
    }

    const valores = this.formulario.getRawValue();
    const dto: ActualizarPerfilDto = {
      nombre: valores.nombre.trim(),
      correo: valores.correo.trim(),
      horario_juego: [...this.horarioJuego()],
      disponibilidad: [...this.disponibilidad()],
      idiomas: [...this.idiomas()],
      modo_juego: [...this.modosJuego()],
      plataformas: [...this.plataformas()],
    };

    if (valores.edad !== null && !Number.isNaN(valores.edad)) {
      dto.edad = Number(valores.edad);
    }
    if (valores.sexo) {
      dto.sexo = valores.sexo;
    }
    if (valores.zona_horaria) {
      dto.zona_horaria = valores.zona_horaria;
    }
    if (this.fotoEliminada() && !this.archivoFoto()) {
      dto.foto_perfil = '';
    }

    this.guardando.set(true);
    this.usuarioApi.actualizarPerfil(dto, this.archivoFoto()).subscribe({
      next: (actualizado) => {
        this.perfilBase.set(actualizado);
        this.aplicarUsuarioEnFormulario(actualizado);
        this.guardando.set(false);
        this.notificacion.exito('¡Tu perfil de jugador se actualizó correctamente!');
      },
      error: () => this.guardando.set(false),
    });
  }

  tituloJuego(juegoId: string): string {
    return (
      this.catalogoJuegos().find((j) => j._id === juegoId)?.titulo ??
      `Juego (${juegoId.slice(-6)})`
    );
  }
}
