import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { environment } from '@env/environment';
import { Companero } from './match-api';

export interface Recomendacion extends Companero {
  idiomas?: string[];
  plataformas?: { nombre: string }[];
  modo_juego?: string;
}

@Injectable({ providedIn: 'root' })
export class RecomendacionApi {
  private readonly http = inject(HttpClient);

  listar() {
    return this.http.get<{ data: Recomendacion[] }>(`${environment.apiUrl}/recomendacion`);
  }
}
