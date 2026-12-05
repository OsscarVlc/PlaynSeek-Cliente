import {
  ChangeDetectionStrategy,
  Component,
  EventEmitter,
  Input,
  Output,
  inject,
} from '@angular/core';
import { RouterLink } from '@angular/router';

import { UsuarioApi } from '@core/services/usuario-api';
import { Juego } from '@shared/models/juego';
import { etiquetaPlataforma, iconoPlataforma } from '@shared/utils/plataformas';

@Component({
  selector: 'app-juego-preview',
  imports: [RouterLink],
  templateUrl: './juego-preview.html',
  styleUrl: './juego-preview.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class JuegoPreview {
  readonly usuarioApi = inject(UsuarioApi);
  readonly etiquetaPlataforma = etiquetaPlataforma;
  readonly iconoPlataforma = iconoPlataforma;

  @Input({ required: true }) juego!: Juego;
  @Input() procesando = false;

  @Output() cerrar = new EventEmitter<void>();
  @Output() alternarJugando = new EventEmitter<Juego>();
  @Output() alternarSquad = new EventEmitter<Juego>();
  @Output() marcarJugadoAntes = new EventEmitter<Juego>();

  plataformasTexto(): string {
    if (this.juego.plataformas.length === 0) {
      return 'Sin plataformas registradas';
    }
    return this.juego.plataformas.map((p) => this.etiquetaPlataforma(p)).join(' · ');
  }
}
