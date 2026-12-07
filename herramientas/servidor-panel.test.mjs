// Pruebas del servidor local del panel: endpoints, validación y regeneración.

import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, readFile, rm, stat, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { crearServidor } from './servidor-panel.mjs';

const CONFIG = {
  marca: { nombre: 'Inmobiliaria de prueba', color: '#1F3A5F' },
  sitio: 'https://ejemplo.test',
  whatsapp: '5350000000'
};

const INMUEBLE = {
  ref: 'REF-001',
  titulo: 'Casa de prueba',
  tipo: 'casa',
  operacion: 'venta',
  precio: 45000,
  zona: 'Vedado',
  municipio: 'Plaza de la Revolución',
  habitaciones: 3,
  banos: 2,
  metros: 120,
  plantas: 2,
  caracteristicas: ['patio'],
  descripcion: 'Casa de prueba para el servidor local.',
  fotos: ['01.jpg'],
  destacado: false,
  estado: 'disponible',
  asesor: 'Daniel',
  demo: false
};

async function preparar() {
  const raiz = await mkdtemp(join(tmpdir(), 'panel-'));
  await mkdir(join(raiz, 'datos'), { recursive: true });
  await mkdir(join(raiz, 'web', 'panel'), { recursive: true });
  await writeFile(join(raiz, 'web', 'index.html'), '<html><body><!--DATOS--></body></html>');
  await writeFile(join(raiz, 'web', 'panel', 'index.html'), '<html>panel local</html>');
  await writeFile(join(raiz, 'datos', 'config.json'), JSON.stringify(CONFIG));
  await writeFile(join(raiz, 'datos', 'inmuebles.json'), JSON.stringify({ inmuebles: [] }, null, 2));
  return raiz;
}

async function montar(t) {
  const raiz = await preparar();
  const servidor = await crearServidor({ raiz, puerto: 0 });
  t.after(async () => {
    await servidor.cerrar();
    await rm(raiz, { recursive: true, force: true });
  });
  return { raiz, base: `http://127.0.0.1:${servidor.puerto}` };
}

function catalogoTexto(inmuebles) {
  return `${JSON.stringify({ inmuebles }, null, 2)}\n`;
}

test('GET /api/salud anuncia el modo local', async (t) => {
  const { base } = await montar(t);
  const r = await fetch(`${base}/api/salud`);
  assert.equal(r.status, 200);
  assert.deepEqual(await r.json(), { modo: 'local' });
});

test('GET /api/datos devuelve el catálogo del archivo', async (t) => {
  const { raiz, base } = await montar(t);
  const r = await fetch(`${base}/api/datos`);
  assert.equal(r.status, 200);
  assert.equal(await r.text(), await readFile(join(raiz, 'datos', 'inmuebles.json'), 'utf8'));
});

test('PUT /api/lote guarda un catálogo válido y regenera el sitio', async (t) => {
  const { raiz, base } = await montar(t);
  const texto = catalogoTexto([INMUEBLE]);
  const r = await fetch(`${base}/api/lote`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ archivos: [{ ruta: 'datos/inmuebles.json', texto }] })
  });
  assert.equal(r.status, 200);
  const resultado = await r.json();
  assert.equal(resultado.ok, true);
  assert.ok(Array.isArray(resultado.eliminadas));
  assert.equal(await readFile(join(raiz, 'datos', 'inmuebles.json'), 'utf8'), texto);

  const ficha = await stat(join(raiz, 'sitio', 'inmueble', 'casa-de-prueba-ref-001.html'));
  assert.ok(ficha.isFile());
  const portada = await readFile(join(raiz, 'sitio', 'index.html'), 'utf8');
  assert.match(portada, /Casa de prueba/);
});

test('PUT /api/lote escribe bytes base64 y borra archivos', async (t) => {
  const { raiz, base } = await montar(t);
  await mkdir(join(raiz, 'datos', 'fotos', 'REF-001'), { recursive: true });
  await writeFile(join(raiz, 'datos', 'fotos', 'REF-001', 'viejo.jpg'), 'viejo');

  const bytes = Buffer.from([0xff, 0xd8, 0xff, 0xdb, 0x00, 0x01]);
  const r = await fetch(`${base}/api/lote`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      archivos: [
        { ruta: 'datos/inmuebles.json', texto: catalogoTexto([INMUEBLE]) },
        { ruta: 'datos/fotos/REF-001/01.jpg', bytesBase64: bytes.toString('base64') },
        { ruta: 'datos/fotos/REF-001/viejo.jpg', borrar: true }
      ]
    })
  });
  assert.equal(r.status, 200);
  assert.deepEqual(await readFile(join(raiz, 'datos', 'fotos', 'REF-001', '01.jpg')), bytes);
  await assert.rejects(stat(join(raiz, 'datos', 'fotos', 'REF-001', 'viejo.jpg')));
});

test('un catálogo inválido responde 400 y no toca el archivo', async (t) => {
  const { raiz, base } = await montar(t);
  const antes = await readFile(join(raiz, 'datos', 'inmuebles.json'), 'utf8');
  const r = await fetch(`${base}/api/lote`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      archivos: [{ ruta: 'datos/inmuebles.json', texto: catalogoTexto([{ ref: 'X' }]) }]
    })
  });
  assert.equal(r.status, 400);
  const cuerpo = await r.json();
  assert.match(cuerpo.error, /no es válido/);
  assert.equal(await readFile(join(raiz, 'datos', 'inmuebles.json'), 'utf8'), antes);
});

test('rechaza rutas que se salen de datos/', async (t) => {
  const { raiz, base } = await montar(t);
  const r = await fetch(`${base}/api/lote`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      archivos: [
        { ruta: 'datos/inmuebles.json', texto: catalogoTexto([]) },
        { ruta: 'datos/../evil.jpg', texto: 'x' }
      ]
    })
  });
  assert.equal(r.status, 400);
  await assert.rejects(stat(join(raiz, 'evil.jpg')));
});

test('GET /api/archivo lee fotos dentro de datos/ y rechaza lo de fuera', async (t) => {
  const { raiz, base } = await montar(t);
  await mkdir(join(raiz, 'datos', 'fotos', 'REF-001'), { recursive: true });
  await writeFile(join(raiz, 'datos', 'fotos', 'REF-001', '01.jpg'), Buffer.from([1, 2, 3]));

  const ok = await fetch(`${base}/api/archivo?ruta=${encodeURIComponent('datos/fotos/REF-001/01.jpg')}`);
  assert.equal(ok.status, 200);
  assert.deepEqual(new Uint8Array(await ok.arrayBuffer()), new Uint8Array([1, 2, 3]));

  const fuera = await fetch(`${base}/api/archivo?ruta=${encodeURIComponent('datos/../config.json')}`);
  assert.equal(fuera.status, 400);
});

test('sirve el panel montado y los módulos compartidos', async (t) => {
  const { base } = await montar(t);
  const panel = await fetch(`${base}/panel/`);
  assert.equal(panel.status, 200);
  assert.match(await panel.text(), /panel local/);

  const modelo = await fetch(`${base}/assets/js/modelo.mjs`);
  assert.equal(modelo.status, 200);
  assert.match(modelo.headers.get('content-type') || '', /javascript/);
});

test('el estático no se sale de la carpeta servida', async (t) => {
  const { base } = await montar(t);
  const r = await fetch(`${base}/..%2f..%2fdatos%2finmuebles.json`);
  assert.ok([403, 404].includes(r.status));
});
