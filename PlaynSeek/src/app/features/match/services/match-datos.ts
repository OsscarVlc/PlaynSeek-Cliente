import { DestroyRef, Injectable, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Observable, Subscription, firstValueFrom } from 'rxjs';
import { MatchApi } from '@core/services/match-api';
import { RecomendacionApi } from '@core/services/recomendacion-api';
import { SolicitudApi } from '@core/services/solicitud-api';
import { EstadoSolicitud } from '@shared/models/solicitud';

export interface JugadorMatch {
  id: string;
  nombre: string;
  iniciales: string;
  descripcion: string;
  juegos: string[];
  idiomas: string[];
  plataformas: string[];
  disponibilidad: string;
}

interface SolicitudMatch {
  id: string;
  jugador: JugadorMatch;
  estado: EstadoSolicitud;
  fecha: string;
}

export function jugadorMatch(id: string, nombre: string, idiomas: string[] = [], plataformas: string[] = []): JugadorMatch {
  return {
    id, nombre, idiomas, plataformas,
    iniciales: nombre.trim().split(/\s+/).slice(0, 2).map((parte) => parte[0]).join('').toUpperCase(),
    descripcion: '',
    juegos: [],
    disponibilidad: '',
  };
}

@Injectable()
export class MatchDatos {
  private readonly matchApi = inject(MatchApi);
  private readonly solicitudApi = inject(SolicitudApi);
  private readonly recomendacionApi = inject(RecomendacionApi);
  private readonly destroyRef = inject(DestroyRef);
  private readonly descartados = signal(new Set<string>());
  private readonly perfiles = signal<JugadorMatch[]>([]);
  private carga = new Subscription();
  readonly recibidas = signal<SolicitudMatch[]>([]);
  readonly enviadas = signal<SolicitudMatch[]>([]);
  readonly matches = signal<JugadorMatch[]>([]);
  readonly ocupado = signal(false);
  readonly errorCarga = signal(false);
  readonly recomendaciones = computed(() => this.perfiles().filter((perfil) => !this.descartados().has(perfil.id)));

  cargar(): void {
    this.carga.unsubscribe();
    this.carga = new Subscription();
    this.errorCarga.set(false);
    const error = () => this.errorCarga.set(true);
    this.carga.add(this.matchApi.listar().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: ({ data }) => this.matches.set(data.map(({ companero }) => jugadorMatch(companero.mongo_id, companero.nombre))),
      error,
    }));
    this.carga.add(this.recomendacionApi.listar().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: ({ data }) => this.perfiles.set(data.map((persona) => jugadorMatch(
        persona.mongo_id, persona.nombre, persona.idiomas, persona.plataformas?.map(({ nombre }) => nombre),
      ))),
      error,
    }));
    this.carga.add(this.solicitudApi.recibidas().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: ({ data }) => this.recibidas.set(data.filter((item) => item.estado === 'pendiente').map((item) => ({
        id: item._id, estado: item.estado, fecha: item.fecha_creacion,
        jugador: jugadorMatch(item.de_usuario?._id ?? '', item.de_usuario?.nombre ?? 'Usuario'),
      }))),
      error,
    }));
    this.carga.add(this.solicitudApi.enviadas().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: ({ data }) => this.enviadas.set(data.filter((item) => item.estado === 'pendiente').map((item) => ({
        id: item._id, estado: item.estado, fecha: item.fecha_creacion,
        jugador: jugadorMatch(item.a_usuario?._id ?? '', item.a_usuario?.nombre ?? 'Usuario'),
      }))),
      error,
    }));
  }

  pasar(id: string): void {
    this.descartados.update((ids) => new Set([...ids, id]));
  }

  restablecerDescartados(): void {
    this.descartados.set(new Set());
  }

  enviarSolicitud(id: string) {
    return this.ejecutar(this.solicitudApi.enviar(id));
  }

  responderSolicitud(id: string, aceptar: boolean) {
    return this.ejecutar(this.solicitudApi.responder(id, aceptar));
  }

  cancelarSolicitud(id: string) {
    return this.ejecutar(this.solicitudApi.cancelar(id));
  }

  eliminarMatch(id: string) {
    return this.ejecutar(this.matchApi.eliminar(id));
  }

  private async ejecutar(peticion: Observable<{ message: string }>): Promise<string | null> {
    if (this.ocupado()) return null;
    this.ocupado.set(true);
    try {
      const { message } = await firstValueFrom(peticion.pipe(takeUntilDestroyed(this.destroyRef)));
      this.cargar();
      return message;
    } catch {
      return null; // El interceptor ya muestra el error.
    } finally {
      this.ocupado.set(false);
    }
  }
}
