// ============================================================
// core/services/juego-api.ts
// Llamadas HTTP del catalogo de juegos y gestion RAWG (admin)
// ============================================================

import { HttpClient, HttpHeaders, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';

import { environment } from '@env/environment';
import { Juego } from '@shared/models/juego';
import { Paginado } from '@shared/models/paginado';
import { Plataforma } from '@shared/models/usuario';

interface RespuestaListaJuegosApi {
  data: Juego[];
  pagina: number;
  totalPaginas: number;
  totalJuegos: number;
}

export interface ResultadoRawg {
  id: number;
  name: string;
  background_image?: string | null;
  released?: string | null;
  rating?: number;
  genres?: { id: number; name: string }[];
  platforms?: { platform: { id: number; name: string } }[];
}

export interface RespuestaBusquedaRawg {
  count: number;
  results: ResultadoRawg[];
}

export interface RespuestaJuegoAccion {
  message: string;
  juego: Juego;
}

export interface ActualizarJuegoDto {
  titulo?: string;
  imagen?: string;
  generos?: string[];
  plataformas?: Plataforma[];
}

const CABECERA_JSON = new HttpHeaders({ Accept: 'application/json' });

@Injectable({
  providedIn: 'root',
})
export class JuegoApi {
  private readonly http = inject(HttpClient);
  private readonly url = `${environment.apiUrl}/juegos`;

  // GET /juegos?pagina=1&limite=12
  listar(pagina = 1, limite = 12): Observable<Paginado<Juego>> {
    const params = new HttpParams().set('pagina', pagina).set('limite', limite);
    return this.http
      .get<RespuestaListaJuegosApi>(this.url, { params, headers: CABECERA_JSON })
      .pipe(
        map((res) => ({
          data: res.data ?? [],
          pagina: res.pagina ?? pagina,
          totalPaginas: res.totalPaginas ?? 0,
          total: res.totalJuegos ?? 0,
        })),
      );
  }

  // GET /juegos/:id
  obtener(id: string): Observable<Juego> {
    return this.http.get<Juego>(`${this.url}/${id}`, { headers: CABECERA_JSON });
  }

  // GET /juegos/buscar?nombre=... (consulta RAWG a traves del back)
  buscarEnRawg(nombre: string): Observable<RespuestaBusquedaRawg> {
    const params = new HttpParams().set('nombre', nombre.trim());
    return this.http.get<RespuestaBusquedaRawg>(`${this.url}/buscar`, {
      params,
      headers: CABECERA_JSON,
    });
  }

  // POST /juegos/crearJuego (solo admin: importa o reactiva por ID de RAWG)
  importarDesdeRawg(id: number): Observable<RespuestaJuegoAccion> {
    return this.http.post<RespuestaJuegoAccion>(`${this.url}/crearJuego`, { id });
  }

  // PATCH /juegos/:id (solo admin: nunca envia id_api)
  actualizar(id: string, datos: ActualizarJuegoDto): Observable<Juego> {
    const cuerpo: ActualizarJuegoDto = {};
    if (datos.titulo !== undefined) cuerpo.titulo = datos.titulo;
    if (datos.imagen !== undefined) cuerpo.imagen = datos.imagen;
    if (datos.generos !== undefined) cuerpo.generos = datos.generos;
    if (datos.plataformas !== undefined) cuerpo.plataformas = datos.plataformas;

    return this.http.patch<Juego>(`${this.url}/${id}`, cuerpo);
  }

  // DELETE /juegos/:id (solo admin: soft delete)
  eliminar(id: string): Observable<RespuestaJuegoAccion> {
    return this.http.delete<RespuestaJuegoAccion>(`${this.url}/${id}`);
  }
}
