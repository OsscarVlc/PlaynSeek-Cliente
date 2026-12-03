import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { environment } from '@env/environment';

export interface Companero {
  mongo_id: string;
  nombre: string;
  foto_perfil?: string;
}

@Injectable({ providedIn: 'root' })
export class MatchApi {
  private readonly http = inject(HttpClient);
  private readonly url = `${environment.apiUrl}/match`;

  listar() {
    return this.http.get<{ data: { fecha: string; companero: Companero }[] }>(
      `${this.url}/mis-matches`,
    );
  }

  eliminar(companeroId: string) {
    return this.http.delete<{ message: string }>(`${this.url}/${companeroId}`);
  }
}
