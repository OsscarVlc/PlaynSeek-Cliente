# Play N Seek (Cliente Web)

Plataforma para encontrar jugadores compatibles, armar squad y unirse a comunidades de videojuegos. Este repositorio tiene el front en Angular; la API vive en [Proyecto-Servidor](https://github.com/SergioABC123/Proyecto-Servidor).

**Materia:** Tecnologías de Desarrollo en el Cliente (ITESO)
**Equipo:** Oscar Emanuel Velasco Casas, Sergio Lavin Orozco Miranda, Andrés Huerta Vasquez
**Entrega actual:** Entrega 6, despliegue y presentación (etiqueta `entrega-final`)

**Aplicación en producción:** https://playnseek.emanuel-24zoz.workers.dev
**API en producción:** https://23-22-94-63.sslip.io

---

## Contenido

1. [Tecnologías](#tecnologías)
2. [Cómo correr el proyecto](#cómo-correr-el-proyecto)
3. [Usuarios de prueba](#usuarios-de-prueba)
4. [Scripts disponibles](#scripts-disponibles)
5. [Pruebas](#pruebas)
6. [Integración continua](#integración-continua)
7. [Despliegue](#despliegue)
8. [Optimizaciones y Lighthouse](#optimizaciones-y-lighthouse)
9. [Accesibilidad y responsive](#accesibilidad-y-responsive)
10. [Funcionalidad por entrega](#funcionalidad-por-entrega)
11. [Estructura del proyecto](#estructura-del-proyecto)
12. [Problemas conocidos](#problemas-conocidos)

---

## Tecnologías

- Angular 21 con componentes standalone, signals, control flow (`@if`, `@for`, `@defer`) y detección de cambios sin zone.js
- Bootstrap 5 y Bootstrap Icons
- HttpClient con interceptores funcionales (token y errores), guards funcionales y `provideAppInitializer` para recuperar la sesión
- Socket.IO para chat y notificaciones en tiempo real
- Vitest (vía `@angular/build:unit-test`) con cobertura v8
- Playwright para pruebas e2e contra la API real
- ESLint con angular-eslint (incluye reglas de accesibilidad en plantillas)
- GitHub Actions para CI y despliegue automático
- Cloudflare Workers (static assets) para el front y EC2 con Docker y Caddy para la API

---

## Cómo correr el proyecto

### Requisitos

- Node 24 y npm 11
- La API de [Proyecto-Servidor](https://github.com/SergioABC123/Proyecto-Servidor) corriendo con su `.env` (MongoDB, Dgraph, Cloudinary y correo)

### 1. Backend

```bash
cd Proyecto-Servidor/BACKEND
npm install
cp .env.example .env   # llenar los valores
npm run dev
```

La API queda en `http://localhost:3000`.

### 2. Frontend

```bash
cd PlaynSeek-Cliente/PlaynSeek
npm install
npm start
```

La aplicación abre en `http://localhost:4200`. La URL de la API está en `src/environments/environment.development.ts` (desarrollo) y `src/environments/environment.ts` (producción).

### 3. Build de producción

```bash
npm run build
```

El resultado queda en `dist/PlaynSeek/browser`.

---

## Usuarios de prueba

Estos usuarios existen en la base de datos (la misma que usa producción) y son los que usan las pruebas e2e. Sirven para entrar en https://playnseek.emanuel-24zoz.workers.dev.

| Rol | Correo | Contraseña |
| --- | --- | --- |
| Usuario (líder de grupos) | `prueba@gmail.com` | `123456789` |
| Moderador | `mod@playnseek.com` | `Moder12345` |
| Administrador | `admin@playnseek.com` | `Admin12345` |

---

## Scripts disponibles

Todos se corren dentro de `PlaynSeek/`.

| Script | Qué hace |
| --- | --- |
| `npm start` | Servidor de desarrollo en el puerto 4200 |
| `npm run start:prod` | Servidor con la configuración de producción |
| `npm run build` | Build de producción |
| `npm run lint` | ESLint sobre `src` y `e2e` |
| `npm test` | Pruebas unitarias y de componente una sola vez |
| `npm run test:watch` | Pruebas en modo watch |
| `npm run test:coverage` | Pruebas con reporte de cobertura en `coverage/` |
| `npm run e2e` | Pruebas e2e con Playwright (levanta el front si no está corriendo) |
| `npm run e2e:ui` | Playwright en modo interfaz |
| `npm run e2e:report` | Abre el último reporte HTML de Playwright |
| `npm run lighthouse:antes` / `lighthouse:despues` | Build de producción, lo sirve con gzip y corre Lighthouse móvil sobre la landing y el login; deja los reportes en `docs/lighthouse/` |

---

## Pruebas

### Unitarias y de componente (Vitest)

```bash
npm test
npm run test:coverage
```

Resultado actual: **13 archivos, 66 pruebas** pasan. La cobertura de líneas en `src/app/core` es de **81.5%** (requisito: 60%).

| Archivo | Tipo | Qué cubre | Autor |
| --- | --- | --- | --- |
| `core/services/auth.spec.ts` | Unitaria | Login correcto y fallido, logout, persistencia al recargar, token expirado (401) y error del servidor | Oscar |
| `core/interceptors/interceptors.spec.ts` | Unitaria | El token solo se manda a nuestra API; 401 cierra sesión y redirige con `returnUrl`; 401 en login; 403; sin conexión; otros errores | Oscar |
| `core/guards/guards.spec.ts` | Unitaria | `authGuard`, `guestGuard` y `roleGuard` (permitir y denegar) y `salidaFormGuard` | Oscar |
| `core/services/reporte-api.spec.ts` | Unitaria | Listar con filtros, contar, crear y cambiar estado de reportes | Oscar |
| `shared/validators/no-solo-espacios.spec.ts` | Unitaria | Validador personalizado de formularios | Oscar |
| `core/services/grupo-api.spec.ts` | Unitaria | Listar, crear, eliminar y subir portada con progreso | Sergio |
| `core/services/juego-api.spec.ts` | Unitaria | Listar catálogo paginado, obtener detalle, buscar e importar desde RAWG, editar y eliminar juegos | Andrés |
| `core/services/usuario-api.spec.ts` | Unitaria | Cargar y actualizar perfil (JSON y `FormData` con foto), gestionar juegos activos/pasados y eliminar cuenta | Andrés |
| `features/grupos/grupo-form/grupo-form.spec.ts` | Componente | Errores por campo, `aria-invalid`, botón deshabilitado al guardar y para quien no es líder | Oscar |
| `features/grupos/grupos-lista/grupos-lista.spec.ts` | Componente | Estados de carga, error con reintento, vacío y con datos | Oscar |
| `shared/directives/has-role.spec.ts` | Componente | La directiva `*appHasRole` muestra u oculta según el rol | Sergio |
| `features/grupos/subir-portada/subir-portada.spec.ts` | Componente | Validación de tipo y tamaño de archivo, progreso y cancelación | Andrés |
| `app.spec.ts` | Componente | La app se crea con su título accesible | Equipo |

### e2e (Playwright)

Las pruebas e2e corren contra la API real, así que el back debe estar encendido.

1. Copiar `PlaynSeek/.env.e2e.example` como `PlaynSeek/.env.e2e` y llenar los correos y contraseñas de la tabla de usuarios de prueba. `.env.e2e` no se sube al repo.
2. Correr:

```bash
npm run e2e
```

El proyecto `setup` (`e2e/auth.setup.ts`) inicia sesión por la API con cada rol y guarda el token en `e2e/.auth/`, así las demás pruebas entran ya con sesión. Las pruebas que crean datos usan nombres únicos (`nombreUnico()` con timestamp) y los borran al terminar.

Resultado actual: **15 pruebas** pasan (3 de setup y 12 flujos), en local y contra producción.

| Archivo | Flujo | Autor |
| --- | --- | --- |
| `e2e/sesion.spec.ts` | Ruta protegida que manda al login con `returnUrl` y login por UI; credenciales inválidas; token expirado; sesión que persiste al recargar y logout | Oscar |
| `e2e/permisos.spec.ts` | El usuario no ve opciones de moderación ni admin; entrar por URL lo manda a `/403`; el API responde 403; el moderador entra a reportes pero no a admin | Oscar |
| `e2e/crud-grupos.spec.ts` | Login por UI, crear grupo con nombre único, verlo en la lista, editarlo y eliminarlo con confirmación | Andrés |
| `e2e/tiempo-real.spec.ts` | Dos sesiones en el chat de un grupo: el mensaje llega sin recargar y la vista no se desborda a 375 px | Sergio |
| `e2e/smoke.spec.ts` | La landing carga sin sesión y el dashboard con sesión | Equipo |

Variables de `.env.e2e`:

| Variable | Ejemplo |
| --- | --- |
| `E2E_APP_URL` | `http://localhost:4200` |
| `E2E_API_URL` | `http://localhost:3000` |
| `E2E_USUARIO_CORREO` / `E2E_USUARIO_PASSWORD` | Usuario normal |
| `E2E_MOD_CORREO` / `E2E_MOD_PASSWORD` | Moderador |
| `E2E_ADMIN_CORREO` / `E2E_ADMIN_PASSWORD` | Administrador |

#### e2e contra producción

Basta con cambiar dos variables en `.env.e2e` y correr `npx playwright test`:

```
E2E_APP_URL=https://playnseek.emanuel-24zoz.workers.dev
E2E_API_URL=https://23-22-94-63.sslip.io
```

Cuando `E2E_APP_URL` no es localhost, `playwright.config.ts` no levanta `ng serve` y prueba directo contra el sitio desplegado. Con esa configuración pasan las 15 pruebas, incluidos los flujos de sesión y el CRUD de grupos.

---

## Integración continua

`.github/workflows/ci.yml` corre en cada pull request y push a `dev` y `main`:

1. Instala Node 24 y npm 11.6.1 (la misma versión que generó el `package-lock.json`)
2. `npm ci`
3. `npm run lint`
4. `npm run build`
5. `npm run test:coverage` y sube el reporte de cobertura como artefacto
6. Sube el build de producción como artefacto (`build`)

Después corre el job `deploy`, explicado en [Despliegue](#despliegue).

Flujo de ramas: cada integrante trabaja en su rama (`oscar`, `sergio`, `andres`), abre PR hacia `dev` y, al cerrar la entrega, se hace un PR de `dev` a `main`, que es donde va la etiqueta.

---

## Despliegue

| Pieza | Dónde corre |
| --- | --- |
| Front (Angular) | Cloudflare Workers con static assets: https://playnseek.emanuel-24zoz.workers.dev |
| API Express y Socket.IO | EC2 t3.medium del AWS Learner Lab con Docker Compose e IP elástica `23.22.94.63` |
| HTTPS de la API | Caddy como proxy inverso a `localhost:3000`, con certificado de Let's Encrypt para `23-22-94-63.sslip.io` |
| Dgraph (zero y alpha) | Contenedores en la misma EC2, solo escuchan en `127.0.0.1` |
| MongoDB | MongoDB Atlas (la IP elástica está permitida en Network Access) |
| Imágenes | Cloudinary |

### Front en Cloudflare Workers

Primero intentamos S3 con CloudFront dentro del Learner Lab, pero el rol del laboratorio no permite crear Origin Access Control ni Origin Access Identity, así que el bucket no podía quedar privado detrás de CloudFront, y el endpoint de sitio web de S3 no da HTTPS. Comparamos Vercel, Netlify y Cloudflare y elegimos Cloudflare Workers con static assets: es gratis, da HTTPS y CDN, y lo desplegamos con wrangler desde nuestro propio workflow, así el despliegue depende del CI.

La configuración está en [`wrangler.jsonc`](wrangler.jsonc):

- `assets.directory` apunta a `./PlaynSeek/dist/PlaynSeek/browser`
- `assets.not_found_handling: "single-page-application"` responde con `index.html` en cualquier ruta, así `/grupos` o `/juegos/123` funcionan al recargar o al entrar directo

### Despliegue automático

El job `deploy` de `.github/workflows/ci.yml`:

- Corre solo en push a `main` y tiene `needs: front`, así que si falla el lint, el build o alguna prueba no se despliega nada
- Descarga el artefacto `build` del job `front` y corre `wrangler deploy` (wrangler 4.171.0)
- Usa los secretos del repositorio `CLOUDFLARE_API_TOKEN` (token con permiso solo para editar Workers) y `CLOUDFLARE_ACCOUNT_ID`
- Usa `concurrency: produccion` para que dos despliegues no se pisen y el environment `produccion` de GitHub para el historial

### Configuración por ambiente y secretos

| Archivo | Se usa en | `apiUrl` y `socketUrl` |
| --- | --- | --- |
| `src/environments/environment.development.ts` | `ng serve` | `http://localhost:3000` |
| `src/environments/environment.ts` | `ng build` (producción) | `https://23-22-94-63.sslip.io` |

El cliente no lleva secretos, solo URLs públicas. Las llaves de Mongo, Cloudinary, JWT y correo están en el `.env` del back dentro de la EC2, y el token de Cloudflare en los secretos de GitHub. `.env.e2e` tampoco se sube.

### CORS

En el back, Express (`cors`) y Socket.IO aceptan solo el origen de la variable `FRONT_URL`. En producción vale `https://playnseek.emanuel-24zoz.workers.dev` y en local `http://localhost:4200`.

### Back en la EC2

[`infra/crear-back.sh`](infra/crear-back.sh) se corre en CloudShell: crea el grupo de seguridad (22, 80 y 443), reserva la IP elástica y lanza la EC2 con un user-data que instala Docker, clona Proyecto-Servidor, escribe el `docker-compose.yml` y el `Caddyfile` y levanta los contenedores. Para actualizar el back después de un merge se corre `/opt/playnseek/actualizar.sh` (git pull y reinicio de la API).

Como Dgraph vive en la EC2 y Mongo en Atlas, si el servidor se recrea hay que correr en el back el script `resincronizar-dgraph`, que vuelve a crear en Dgraph los juegos, usuarios, comunidades y matches a partir de Mongo:

```bash
sudo docker compose exec api sh -c "npm run build && node dist/scripts/resincronizar-dgraph.js"
```

---

## Optimizaciones y Lighthouse

Medimos con `npm run lighthouse:antes` y `npm run lighthouse:despues`: build de producción, servido con gzip y Lighthouse en modo móvil. Los reportes HTML y JSON y la salida de cada build están en [`docs/lighthouse/`](docs/lighthouse/).

### 1. Lazy loading de rutas

Antes todas las pantallas venían en `main.js`. Ahora cada sección (`auth`, `perfil`, `juegos`, `grupos`, `match`, `chat`, `admin`, `moderacion`), el dashboard y las pantallas de error se cargan con `loadChildren` / `loadComponent`. Solo la landing queda en el bundle inicial.

| Medida | Antes | Después |
| --- | --- | --- |
| `main.js` | 715.13 kB | 28.32 kB |
| Bundle inicial (raw) | 1.11 MB | 761.86 kB (−31%) |
| Bundle inicial (transferencia estimada) | 209.88 kB | 158.79 kB (−24%) |
| Warnings de budget | 5 | 0 |

### 2. `@defer (on viewport)` en los juegos destacados de la landing

Las tarjetas de juegos (y sus imágenes) se descargan cuando la sección entra en pantalla. Un placeholder reserva el alto para que la página no brinque.

| Medida (landing, móvil) | Antes | Después |
| --- | --- | --- |
| Performance | 79 | 83 |
| First Contentful Paint | 3.8 s | 3.3 s |
| Largest Contentful Paint | 3.8 s | 3.6 s |
| Total Blocking Time | 100 ms | 0 ms |

### 3. Accesibilidad y SEO

- Contraste de las burbujas de chat de la landing (de 3.1:1 a más de 4.5:1)
- Orden correcto de encabezados en la landing y en `game-card` / `user-card`
- Nombre accesible para el botón de notificaciones
- `meta description` y `robots.txt`

| Página | Accesibilidad | SEO |
| --- | --- | --- |
| Landing | 93 → 100 | 75 → 91 |
| Login | 100 → 100 | 82 → 100 |

### Resumen Lighthouse (móvil, build de producción)

| Página | Performance | Accesibilidad | Best Practices | SEO |
| --- | --- | --- | --- | --- |
| Landing antes | 79 | 93 | 100 | 75 |
| Landing después | **83** | **100** | 100 | **91** |
| Login antes | 79 | 100 | 100 | 82 |
| Login después | **80** | 100 | 100 | **100** |

Además subimos el budget `anyComponentStyle` a 10 kB, porque cuatro pantallas (landing, perfil, detalle de juego y detalle de grupo) tienen estilos más grandes que los 6 kB por defecto; con eso el build sale sin warnings.

---

## Accesibilidad y responsive

- angular-eslint revisa en el CI las reglas de accesibilidad de las plantillas (`alt`, `label`, foco por teclado, eventos de clic con su equivalente de teclado)
- Formularios con `label` asociado, mensajes de error con `role="alert"` y `aria-invalid`
- Estados de carga con `role="status"` y toasts anunciados a lectores de pantalla
- Botones solo con ícono llevan `aria-label` y el ícono `aria-hidden`
- Revisamos las vistas a 375 px de ancho; la prueba `tiempo-real.spec.ts` además comprueba que el chat no tenga scroll horizontal a 375 px

---

## Funcionalidad por entrega

- **Entrega 3, autenticación:** registro con confirmación por correo, login, recuperar sesión al recargar, logout, roles (`usuario`, `moderador`, `administrador`), guards, interceptores y directiva `*appHasRole`
- **Entrega 4, API, archivos y tiempo real:** CRUD de grupos conectado al back (lista con búsqueda y paginación, detalle, crear, editar, eliminar), catálogo/detalle/gestión RAWG de juegos y perfil de usuario (foto en Cloudinary, rotación de juegos y baja de cuenta), publicaciones y comentarios, integrantes, solicitudes y matches, reportes para moderación, portada del grupo con drag and drop, vista previa, progreso, cancelación y descarga, chat de grupo y privado con Socket.IO e indicador de conexión
- **Entrega 5, pruebas y cierre:** pruebas unitarias, de componente y e2e, ESLint, CI, optimizaciones medidas con Lighthouse y documentación (etiqueta `entrega-5-tests`)
- **Entrega 6, despliegue y presentación:** front en Cloudflare Workers y API en EC2 con HTTPS, despliegue automático desde `main` condicionado al CI, configuración por ambiente, CORS y e2e contra producción (etiqueta `entrega-final`)

---

## Estructura del proyecto

```
PlaynSeek/
  e2e/                     pruebas e2e y setup de sesiones
  scripts/lighthouse.mjs   medición con Lighthouse
  src/app/
    core/                  servicios, interceptores, guards y layout
    features/              una carpeta por sección, cada una con sus rutas
    shared/                modelos, componentes, directivas y validadores
docs/lighthouse/           reportes antes y después
docs/presentacion.pdf      diapositivas de la presentación final
infra/crear-back.sh        crea la EC2 de la API en el Learner Lab
wrangler.jsonc             configuración del Worker que sirve el front
.github/workflows/ci.yml   integración continua y despliegue
```

---

## Problemas conocidos

- La API depende del AWS Learner Lab: las sesiones duran 4 horas y al terminar la EC2 se detiene. Hay que iniciar el laboratorio antes de usar la aplicación; la EC2 arranca con la misma IP elástica y Docker levanta los contenedores solo
- El dominio de la API es de sslip.io porque no tenemos dominio propio; resuelve `23-22-94-63.sslip.io` a la IP elástica y con eso Caddy obtiene el certificado
- Algunas pantallas todavía usan datos de ejemplo en lugar del API: administración de usuarios y el dashboard
- El performance del login en Lighthouse queda justo en 80; varía uno o dos puntos entre corridas por la simulación de red móvil
- Las pruebas e2e necesitan la API encendida y los usuarios de prueba en la base de datos, por eso no corren en el CI; las corremos a mano en local y contra producción
