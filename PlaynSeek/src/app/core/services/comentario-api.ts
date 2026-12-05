import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { environment } from '@env/environment';
import { Comentario } from '@shared/models/comentario';
import { Paginado } from '@shared/models/paginado';

export type ComentarioListada = Omit<Comentario, 'usuario_id'> & {
  usuario_id: { _id: string; nombre: string } | string | null;
};

@Injectable({ providedIn: 'root' })
export class ComentarioApi {
  private readonly http = inject(HttpClient);
  private readonly url = `${environment.apiUrl}/comentario`;

  listar(postId: string, pagina = 1) {
    return this.http.get<Paginado<ComentarioListada>>(this.url, {
      params: { post_id: postId, pagina, limite: 50 },
    });
  }

  crear(postId: string, contenido: string) {
    return this.http.post<{ comentario: Comentario }>(this.url, { post_id: postId, contenido });
  }

  actualizar(id: string, contenido: string) {
    return this.http.patch<Comentario>(`${this.url}/${id}`, { contenido });
  }

  eliminar(id: string) {
    return this.http.delete<{ message: string }>(`${this.url}/${id}`);
  }
}
