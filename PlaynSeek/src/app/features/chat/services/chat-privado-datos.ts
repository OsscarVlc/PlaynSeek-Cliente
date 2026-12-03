import { DestroyRef, Injectable, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Subscription } from 'rxjs';
import { Auth } from '@core/services/auth';
import { MatchApi } from '@core/services/match-api';
import { Notification } from '@core/services/notification';
import { Realtime } from '@core/services/realtime';
import { Mensaje } from '@shared/models/mensaje';

interface MensajePrivado {
  id: string;
  autorId: string;
  contenido: string;
  fecha: string;
}

interface Contacto {
  usuarioId: string;
  nombre: string;
  iniciales: string;
}

@Injectable()
export class ChatPrivadoDatos {
  private readonly auth = inject(Auth);
  private readonly matchApi = inject(MatchApi);
  private readonly realtime = inject(Realtime);
  private readonly notificacion = inject(Notification);
  private readonly destroyRef = inject(DestroyRef);
  private readonly contactos = signal<Contacto[]>([]);
  private readonly mensajes = signal<Record<string, MensajePrivado[]>>({});
  readonly cargando = signal(true);

  readonly conversaciones = computed(() => this.contactos().map((contacto) => ({
    ...contacto,
    mensajes: this.mensajes()[contacto.usuarioId] ?? [],
  })));

  tieneContacto(id: string): boolean {
    return this.contactos().some((contacto) => contacto.usuarioId === id);
  }

  constructor() {
    this.matchApi.listar().pipe(takeUntilDestroyed()).subscribe({
      next: ({ data }) => {
        this.contactos.set(data.map(({ companero }) => ({
          usuarioId: companero.mongo_id,
          nombre: companero.nombre,
          iniciales: companero.nombre.trim().split(/\s+/).slice(0, 2).map((parte) => parte[0]).join('').toUpperCase(),
        })));
        this.cargando.set(false);
      },
      error: () => this.cargando.set(false),
    });
  }

  abrir(otroUsuarioId: string): () => void {
    const escuchas = new Subscription();
    escuchas.add(this.realtime.escuchar<Mensaje[]>('historial_privado').subscribe((mensajes) => {
      this.registrar(otroUsuarioId, mensajes);
    }));
    escuchas.add(this.realtime.escuchar<Mensaje>('mensaje_privado_recibido').subscribe((mensaje) => {
      this.registrar(otroUsuarioId, [mensaje]);
    }));
    escuchas.add(this.realtime.escuchar<string>('error_chat_privado').subscribe((aviso) => {
      this.notificacion.advertencia(aviso);
    }));
    escuchas.add(this.realtime.alConectar().pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => {
      this.realtime.emitir('unirse_chat_privado', otroUsuarioId);
    }));
    return () => escuchas.unsubscribe();
  }

  enviar(destinatarioId: string, contenido: string): boolean {
    const enviado = this.realtime.emitir('mensaje_privado_nuevo', { destinatarioId, contenido });
    if (!enviado) this.notificacion.advertencia('Sin conexión. Tu mensaje sigue en el cuadro de texto.');
    return enviado;
  }

  private registrar(otro: string, mensajes: Mensaje[]): void {
    const yo = this.auth.usuarioActual?._id;
    if (!yo) return;
    const validos = mensajes.filter((m) =>
      (m.usuario_id === yo && m.destinatario_id === otro) ||
      (m.usuario_id === otro && m.destinatario_id === yo),
    );
    if (!validos.length) return;

    this.mensajes.update((actuales) => {
      const porId = new Map((actuales[otro] ?? []).map((mensaje) => [mensaje.id, mensaje]));
      for (const mensaje of validos) {
        porId.set(mensaje._id, {
          id: mensaje._id,
          autorId: mensaje.usuario_id,
          contenido: mensaje.contenido,
          fecha: mensaje.fecha,
        });
      }
      return {
        ...actuales,
        [otro]: [...porId.values()].sort((a, b) => Date.parse(a.fecha) - Date.parse(b.fecha)),
      };
    });
  }
}
