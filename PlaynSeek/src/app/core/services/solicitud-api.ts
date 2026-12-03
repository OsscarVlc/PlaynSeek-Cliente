import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { environment } from '@env/environment';
import { Solicitud } from '@shared/models/solicitud';
import { UsuarioResumen } from '@shared/models/usuario';

type Recibida = Omit<Solicitud, 'de_usuario'> & { de_usuario: UsuarioResumen | null };
type Enviada = Omit<Solicitud, 'a_usuario'> & { a_usuario: UsuarioResumen | null };

@Injectable({ providedIn: 'root' })
export class SolicitudApi {
  private readonly http = inject(HttpClient);
  private readonly url = `${environment.apiUrl}/solicitud`;

  recibidas() {
    return this.http.get<{ data: Recibida[] }>(`${this.url}/recibidas`);
  }

  enviadas() {
    return this.http.get<{ data: Enviada[] }>(`${this.url}/enviadas`);
  }

  enviar(aUsuario: string) {
    return this.http.post<{ message: string; match?: boolean }>(this.url, { aUsuario });
  }

  responder(id: string, aceptar: boolean) {
    return this.http.patch<{ message: string }>(`${this.url}/${id}/responder`, {
      respuesta: aceptar ? 'aceptar' : 'rechazar',
    });
  }

  cancelar(id: string) {
    return this.http.delete<{ message: string }>(`${this.url}/${id}`);
  }
}
