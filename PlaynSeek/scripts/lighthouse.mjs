// Mide el build de produccion con Lighthouse en modo movil
// Uso: node scripts/lighthouse.mjs antes|despues
// Deja los reportes en ../docs/lighthouse y el log del build para comparar el bundle

import { spawn } from 'node:child_process';
import { createReadStream, existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join, resolve } from 'node:path';
import { createGzip } from 'node:zlib';

const etapa = process.argv[2] ?? 'antes';
const puerto = 4300;
const raizDist = resolve('dist/PlaynSeek/browser');
const salida = resolve('../docs/lighthouse');
const paginas = [
  { nombre: 'landing', ruta: '/' },
  { nombre: 'login', ruta: '/login' },
];
const tipos = {
  '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
};

// Corre un comando mostrando su salida y devuelve todo lo que imprimio
function correr(comando) {
  return new Promise((ok, falla) => {
    let texto = '';
    const proceso = spawn(comando, { shell: true });
    proceso.stdout.on('data', (d) => { texto += d; process.stdout.write(d); });
    proceso.stderr.on('data', (d) => { texto += d; process.stderr.write(d); });
    proceso.on('close', (codigo) => (codigo === 0 ? ok(texto) : falla(new Error(`${comando} termino con ${codigo}`))));
  });
}

// Servidor estatico con gzip y fallback a index.html como lo haria un hosting de SPA
function servir() {
  return createServer((req, res) => {
    const ruta = decodeURIComponent((req.url ?? '/').split('?')[0]);
    let archivo = join(raizDist, ruta);
    if (!archivo.startsWith(raizDist) || !existsSync(archivo) || statSync(archivo).isDirectory()) {
      archivo = join(raizDist, 'index.html');
    }
    const tipo = tipos[extname(archivo)] ?? 'application/octet-stream';
    const comprimir = /gzip/.test(req.headers['accept-encoding'] ?? '') && /text|javascript|json|svg/.test(tipo);
    res.writeHead(200, {
      'Content-Type': tipo,
      'Cache-Control': archivo.endsWith('index.html') ? 'no-cache' : 'public, max-age=31536000, immutable',
      ...(comprimir ? { 'Content-Encoding': 'gzip' } : {}),
    });
    const flujo = createReadStream(archivo);
    (comprimir ? flujo.pipe(createGzip()) : flujo).pipe(res);
  }).listen(puerto);
}

mkdirSync(salida, { recursive: true });
const log = await correr(process.env.PNS_BUILD ?? 'npx ng build --configuration production');
writeFileSync(join(salida, `build-${etapa}.txt`), log.replace(/\x1b\[[0-9;]*m/g, ''));

const servidor = servir();
try {
  for (const { nombre, ruta } of paginas) {
    const base = join(salida, `${etapa}-${nombre}`);
    await correr(
      `npx -y lighthouse@12 http://localhost:${puerto}${ruta} --form-factor=mobile ` +
        `--only-categories=performance,accessibility,best-practices,seo ` +
        `--output=html --output=json --output-path="${base}" --chrome-flags="--headless=new" --quiet`,
    );
    const reporte = JSON.parse(readFileSync(`${base}.report.json`, 'utf8'));
    const puntos = Object.values(reporte.categories).map((c) => `${c.title}: ${Math.round(c.score * 100)}`);
    console.log(`\n${etapa} ${nombre} -> ${puntos.join(' | ')}\n`);
  }
} finally {
  servidor.close();
}
