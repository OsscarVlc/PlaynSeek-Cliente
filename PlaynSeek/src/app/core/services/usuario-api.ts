// ============================================================
// core/services/usuario-api.ts
// Llamadas HTTP del perfil de usuario, foto y rotacion de juegos
// ============================================================

import { HttpClient } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { Observable, tap } from 'rxjs';

import { Auth } from '@core/services/auth';
import { environment } from '@env/environment';
import {
  Idioma,
  JuegoActivo,
  ModoDeJuego,
  PlataformaUsuario,
  Sexo,
  Usuario,
} from '@shared/models/usuario';

export interface ActualizarPerfilDto {
  nombre?: string;
  correo?: string;
  edad?: number;
  sexo?: Sexo;
  zona_horaria?: string;
  foto_perfil?: string;
  horario_juego?: string[];
  disponibilidad?: string[];
  idiomas?: Idioma[];
  modo_juego?: ModoDeJuego[];
  plataformas?: PlataformaUsuario[];
}

export interface RespuestaJuegoActivo {
  message: string;
  juegos_activos: JuegoActivo[];
}

export interface RespuestaMensajeUsuario {
  message: string;
}

@Injectable({
  providedIn: 'root',
})
export class UsuarioApi {
  private readonly http = inject(HttpClient);
  private readonly auth = inject(Auth);
  private readonly url = `${environment.apiUrl}/user`;

  readonly perfil = signal<Usuario | null>(null);

  readonly juegosActivos = computed<JuegoActivo[]>(
    () => this.perfil()?.juegos_activos ?? [],
  );

  readonly juegosPasados = computed<string[]>(
    () => this.perfil()?.juegos_pasados ?? [],
  );

  // Obtiene el perfil completo del usuario autenticado (GET /user/me solo devuelve
  // datos basicos; PATCH /user/actualizar con {} devuelve el documento completo sin modificarlo)
  obtenerPerfil(): Observable<Usuario> {
    return this.http
      .patch<Usuario>(`${this.url}/actualizar`, {})
      .pipe(tap((usuario) => this.sincronizarEstado(usuario)));
  }

  // PATCH /user/actualizar (soporta foto_perfil via FormData -> Cloudinary)
  actualizarPerfil(datos: ActualizarPerfilDto, foto?: File | null): Observable<Usuario> {
    if (foto) {
      const formData = new FormData();
      if (datos.nombre !== undefined) formData.append('nombre', datos.nombre);
      if (datos.correo !== undefined) formData.append('correo', datos.correo);
      if (datos.edad !== undefined) formData.append('edad', String(datos.edad));
      if (datos.sexo !== undefined) formData.append('sexo', datos.sexo);
      if (datos.zona_horaria !== undefined) formData.append('zona_horaria', datos.zona_horaria);

      for (const h of datos.horario_juego ?? []) {
        formData.append('horario_juego', h);
      }
      for (const d of datos.disponibilidad ?? []) {
        formData.append('disponibilidad', d);
      }
      for (const i of datos.idiomas ?? []) {
        formData.append('idiomas', i);
      }
      for (const m of datos.modo_juego ?? []) {
        formData.append('modo_juego', m);
      }
      if (datos.plataformas !== undefined) {
        formData.append('plataformas', JSON.stringify(datos.plataformas));
      }
      formData.append('foto_perfil', foto);

      return this.http
        .patch<Usuario>(`${this.url}/actualizar`, formData)
        .pipe(tap((usuario) => this.sincronizarEstado(usuario)));
    }

    // Sin archivo: enviamos JSON para conservar arreglos vacios o de 1 elemento,
    // serializando plataformas porque el back hace JSON.parse(plataformas)
    const cuerpo: Record<string, unknown> = {};
    if (datos.nombre !== undefined) cuerpo['nombre'] = datos.nombre;
    if (datos.correo !== undefined) cuerpo['correo'] = datos.correo;
    if (datos.edad !== undefined) cuerpo['edad'] = datos.edad;
    if (datos.sexo !== undefined) cuerpo['sexo'] = datos.sexo;
    if (datos.zona_horaria !== undefined) cuerpo['zona_horaria'] = datos.zona_horaria;
    if (datos.foto_perfil !== undefined) cuerpo['foto_perfil'] = datos.foto_perfil;
    if (datos.horario_juego !== undefined) cuerpo['horario_juego'] = datos.horario_juego;
    if (datos.disponibilidad !== undefined) cuerpo['disponibilidad'] = datos.disponibilidad;
    if (datos.idiomas !== undefined) cuerpo['idiomas'] = datos.idiomas;
    if (datos.modo_juego !== undefined) cuerpo['modo_juego'] = datos.modo_juego;
    if (datos.plataformas !== undefined) {
      cuerpo['plataformas'] = JSON.stringify(datos.plataformas);
    }

    return this.http
      .patch<Usuario>(`${this.url}/actualizar`, cuerpo)
      .pipe(tap((usuario) => this.sincronizarEstado(usuario)));
  }

  // DELETE /user/eliminar (soft delete de la cuenta propia)
  eliminarCuenta(): Observable<RespuestaMensajeUsuario> {
    return this.http.delete<RespuestaMensajeUsuario>(`${this.url}/eliminar`).pipe(
      tap(() => {
        this.perfil.set(null);
      }),
    );
  }

  // POST /user/juegos-activos/:juegoId
  agregarJuegoActivo(juegoId: string, buscaEquipo = true): Observable<RespuestaJuegoActivo> {
    return this.http
      .post<RespuestaJuegoActivo>(`${this.url}/juegos-activos/${juegoId}`, {
        busca_equipo: buscaEquipo,
      })
      .pipe(
        tap((res) => {
          this.perfil.update((actual) => {
            if (!actual) return actual;
            const pasados = (actual.juegos_pasados ?? []).filter((id) => id !== juegoId);
            const actualizado: Usuario = {
              ...actual,
              juegos_activos: res.juegos_activos,
              juegos_pasados: pasados,
            };
            this.sincronizarAuth(actualizado);
            return actualizado;
          });
        }),
      );
  }

  // DELETE /user/juegos-activos/:juegoId (el back lo quita de activos y lo mueve a pasados)
  quitarJuegoActivo(juegoId: string): Observable<RespuestaMensajeUsuario> {
    return this.http
      .delete<RespuestaMensajeUsuario>(`${this.url}/juegos-activos/${juegoId}`)
      .pipe(
        tap(() => {
          this.perfil.update((actual) => {
            if (!actual) return actual;
            const activos = (actual.juegos_activos ?? []).filter((j) => j.juego_id !== juegoId);
            const pasadosActuales = actual.juegos_pasados ?? [];
            const pasados = pasadosActuales.includes(juegoId)
              ? pasadosActuales
              : [...pasadosActuales, juegoId];
            const actualizado: Usuario = {
              ...actual,
              juegos_activos: activos,
              juegos_pasados: pasados,
            };
            this.sincronizarAuth(actualizado);
            return actualizado;
          });
        }),
      );
  }

  // POST /user/juegos-pasados/:juegoId
  agregarJuegoPasado(juegoId: string): Observable<RespuestaMensajeUsuario> {
    return this.http
      .post<RespuestaMensajeUsuario>(`${this.url}/juegos-pasados/${juegoId}`, {})
      .pipe(
        tap(() => {
          this.perfil.update((actual) => {
            if (!actual) return actual;
            const activos = (actual.juegos_activos ?? []).filter((j) => j.juego_id !== juegoId);
            const pasadosActuales = actual.juegos_pasados ?? [];
            const pasados = pasadosActuales.includes(juegoId)
              ? pasadosActuales
              : [...pasadosActuales, juegoId];
            const actualizado: Usuario = {
              ...actual,
              juegos_activos: activos,
              juegos_pasados: pasados,
            };
            this.sincronizarAuth(actualizado);
            return actualizado;
          });
        }),
      );
  }

  // DELETE /user/juegos-pasados/:juegoId
  quitarJuegoPasado(juegoId: string): Observable<RespuestaMensajeUsuario> {
    return this.http
      .delete<RespuestaMensajeUsuario>(`${this.url}/juegos-pasados/${juegoId}`)
      .pipe(
        tap(() => {
          this.perfil.update((actual) => {
            if (!actual) return actual;
            const pasados = (actual.juegos_pasados ?? []).filter((id) => id !== juegoId);
            const actualizado: Usuario = { ...actual, juegos_pasados: pasados };
            this.sincronizarAuth(actualizado);
            return actualizado;
          });
        }),
      );
  }

  estaJugandoActualmente(juegoId: string): boolean {
    return this.juegosActivos().some((item) => item.juego_id === juegoId);
  }

  estaBuscandoEquipo(juegoId: string): boolean {
    const activo = this.juegosActivos().find((item) => item.juego_id === juegoId);
    return activo ? activo.busca_equipo : false;
  }

  fueJugadoAntes(juegoId: string): boolean {
    return this.juegosPasados().includes(juegoId);
  }

  private sincronizarEstado(usuario: Usuario): void {
    const normalizado: Usuario = {
      ...usuario,
      juegos_activos: (usuario.juegos_activos ?? []).map((item) => ({
        ...item,
        juego_id: String(item.juego_id),
      })),
      juegos_pasados: (usuario.juegos_pasados ?? []).map((id) => String(id)),
    };
    this.perfil.set(normalizado);
    this.sincronizarAuth(normalizado);
  }

  private sincronizarAuth(usuario: Usuario): void {
    if (this.auth.usuarioActual) {
      this.auth.usuarioActual = {
        ...this.auth.usuarioActual,
        nombre: usuario.nombre,
        correo: usuario.correo,
        foto_perfil: usuario.foto_perfil,
        edad: usuario.edad,
        sexo: usuario.sexo,
        zona_horaria: usuario.zona_horaria,
        horario_juego: usuario.horario_juego,
        disponibilidad: usuario.disponibilidad,
        idiomas: usuario.idiomas,
        modo_juego: usuario.modo_juego,
        plataformas: usuario.plataformas,
        juegos_activos: usuario.juegos_activos,
        juegos_pasados: usuario.juegos_pasados,
      };
    }
  }
}
