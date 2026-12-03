import { Component, computed, effect, inject, signal, untracked } from '@angular/core';
import { DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { toSignal } from '@angular/core/rxjs-interop';
import { Auth } from '@core/services/auth';
import { ChatPrivadoDatos } from '../services/chat-privado-datos';

@Component({
  selector: 'app-chat-privado',
  imports: [DatePipe, FormsModule, RouterLink],
  providers: [ChatPrivadoDatos],
  templateUrl: './chat-privado.html',
  styleUrl: './chat-privado.scss',
})
export class ChatPrivado {
  private readonly route = inject(ActivatedRoute);
  private readonly chatService = inject(ChatPrivadoDatos);
  private readonly auth = inject(Auth);

  private readonly parametros = toSignal(this.route.paramMap, {
    initialValue: this.route.snapshot.paramMap,
  });

  get usuarioActualId(): string {
    return this.auth.usuarioActual?._id ?? '';
  }
  readonly cargando = this.chatService.cargando;
  readonly busqueda = signal('');

  // Cada conversación conserva su propio borrador.
  borradores: Record<string, string | undefined> = {};

  readonly usuarioSeleccionadoId = computed(
    () => this.parametros().get('id'),
  );

  readonly conversacion = computed(() =>
    this.chatService.conversaciones().find(
      (conversacion) =>
        conversacion.usuarioId === this.usuarioSeleccionadoId(),
    ),
  );

  readonly conversacionesVisibles = computed(() => {
    const texto = this.normalizar(this.busqueda());

    return this.chatService.conversaciones().filter((conversacion) =>
      this.normalizar(conversacion.nombre)
        .includes(texto),
    );
  });

  constructor() {
    effect((alSalir) => {
      const id = this.usuarioSeleccionadoId();
      if (id && this.chatService.tieneContacto(id)) alSalir(untracked(() => this.chatService.abrir(id)));
    });
  }

  enviar(): void {
    const conversacion = this.conversacion();
    if (!conversacion) return;

    const texto = (this.borradores[conversacion.usuarioId] ?? '').trim();
    if (!texto || texto.length > 1000) return;

    if (this.chatService.enviar(conversacion.usuarioId, texto)) {
      this.borradores[conversacion.usuarioId] = '';
    }
  }

  private normalizar(texto: string): string {
    return texto
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .trim();
  }
}
