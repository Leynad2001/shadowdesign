import test from 'node:test';
import assert from 'node:assert/strict';
import { guardar, cargar, leerArchivo } from './api-github.mjs';

function falso(respuestas) {
  const llamadas = [];
  const fetchImpl = async (url, opciones = {}) => {
    llamadas.push({ url, metodo: opciones.method || 'GET', cuerpo: opciones.body });
    const clave = `${opciones.method || 'GET'} ${new URL(url).pathname}`;
    const r = respuestas[clave];
    if (!r) throw new Error('llamada inesperada: ' + clave);
    return { ok: r.ok !== false, status: r.status || 200, json: async () => r.cuerpo, text: async () => JSON.stringify(r.cuerpo) };
  };
  return { fetchImpl, llamadas };
}

test('sube los archivos en un solo commit', async () => {
  const { fetchImpl, llamadas } = falso({
    'GET /repos/o/r/git/ref/heads/main': { cuerpo: { object: { sha: 'padre' } } },
    'GET /repos/o/r/git/commits/padre': { cuerpo: { tree: { sha: 'arbol-padre' } } },
    'POST /repos/o/r/git/blobs': { cuerpo: { sha: 'blob-1' } },
    'POST /repos/o/r/git/trees': { cuerpo: { sha: 'arbol-nuevo' } },
    'POST /repos/o/r/git/commits': { cuerpo: { sha: 'commit-nuevo' } },
    'PATCH /repos/o/r/git/refs/heads/main': { cuerpo: { object: { sha: 'commit-nuevo' } } }
  });
  const r = await guardar({ token: 't', owner: 'o', repo: 'r', branch: 'main',
    archivos: [{ ruta: 'datos/inmuebles.json', texto: '{"inmuebles":[]}' }], fetchImpl });
  assert.equal(r.commit, 'commit-nuevo');
  assert.equal(llamadas.filter(l => l.url.endsWith('/git/commits') && l.metodo === 'POST').length, 1);
});

test('si falla un blob no mueve la rama', async () => {
  const { fetchImpl, llamadas } = falso({
    'GET /repos/o/r/git/ref/heads/main': { cuerpo: { object: { sha: 'padre' } } },
    'GET /repos/o/r/git/commits/padre': { cuerpo: { tree: { sha: 'arbol-padre' } } },
    'POST /repos/o/r/git/blobs': { ok: false, status: 401, cuerpo: { message: 'Bad credentials' } }
  });
  await assert.rejects(() => guardar({ token: 't', owner: 'o', repo: 'r', branch: 'main',
    archivos: [{ ruta: 'datos/inmuebles.json', texto: '{}' }], fetchImpl }), /token|credenciales/i);
  assert.equal(llamadas.some(l => l.metodo === 'PATCH'), false);
});

test('un archivo borrado viaja con sha null', async () => {
  const { fetchImpl, llamadas } = falso({
    'GET /repos/o/r/git/ref/heads/main': { cuerpo: { object: { sha: 'padre' } } },
    'GET /repos/o/r/git/commits/padre': { cuerpo: { tree: { sha: 'arbol-padre' } } },
    'POST /repos/o/r/git/trees': { cuerpo: { sha: 'arbol-nuevo' } },
    'POST /repos/o/r/git/commits': { cuerpo: { sha: 'c2' } },
    'PATCH /repos/o/r/git/refs/heads/main': { cuerpo: { object: { sha: 'c2' } } }
  });
  await guardar({ token: 't', owner: 'o', repo: 'r', branch: 'main',
    archivos: [{ ruta: 'sitio/inmueble/vieja.html', borrar: true }], fetchImpl });
  const arbol = JSON.parse(llamadas.find(l => l.url.endsWith('/git/trees')).cuerpo);
  assert.deepEqual(arbol.tree[0], { path: 'sitio/inmueble/vieja.html', mode: '100644', type: 'blob', sha: null });
});

test('un 422 al crear el commit avisa de otro dispositivo', async () => {
  const { fetchImpl, llamadas } = falso({
    'GET /repos/o/r/git/ref/heads/main': { cuerpo: { object: { sha: 'padre' } } },
    'GET /repos/o/r/git/commits/padre': { cuerpo: { tree: { sha: 'arbol-padre' } } },
    'POST /repos/o/r/git/blobs': { cuerpo: { sha: 'blob-1' } },
    'POST /repos/o/r/git/trees': { cuerpo: { sha: 'arbol-nuevo' } },
    'POST /repos/o/r/git/commits': { ok: false, status: 422, cuerpo: { message: 'not a fast forward' } }
  });
  await assert.rejects(() => guardar({ token: 't', owner: 'o', repo: 'r', branch: 'main',
    archivos: [{ ruta: 'datos/inmuebles.json', texto: '{}' }], fetchImpl }),
  /otro dispositivo guardó antes/i);
  assert.equal(llamadas.some(l => l.metodo === 'PATCH'), false);
});

test('sin red lo dice en español y no hace el PATCH', async () => {
  const fetchImpl = async () => { throw new TypeError('Failed to fetch'); };
  await assert.rejects(() => guardar({ token: 't', owner: 'o', repo: 'r', branch: 'main',
    archivos: [{ ruta: 'datos/inmuebles.json', texto: '{}' }], fetchImpl }),
  /sin conexión con github/i);
});

test('lee el catálogo del repositorio', async () => {
  const contenido = JSON.stringify({ inmuebles: [{ ref: 'REF-001', titulo: 'Casa en Vedado' }] });
  const { fetchImpl } = falso({
    'GET /repos/o/r/contents/datos/inmuebles.json': {
      cuerpo: { content: Buffer.from(contenido, 'utf8').toString('base64'), encoding: 'base64' }
    }
  });
  const r = await cargar({ token: 't', owner: 'o', repo: 'r', branch: 'main', fetchImpl });
  assert.equal(r.inmuebles.length, 1);
  assert.equal(r.inmuebles[0].ref, 'REF-001');
  assert.equal(r.inmuebles[0].titulo, 'Casa en Vedado');
});

test('si el catálogo no existe avisa con claridad', async () => {
  const { fetchImpl } = falso({
    'GET /repos/o/r/contents/datos/inmuebles.json': {
      ok: false, status: 404, cuerpo: { message: 'Not Found' }
    }
  });
  await assert.rejects(
    () => cargar({ token: 't', owner: 'o', repo: 'r', branch: 'main', fetchImpl }),
    /no se encontró datos\/inmuebles\.json/i
  );
});

test('lee un archivo binario del repositorio', async () => {
  const bytes = Uint8Array.from([0xff, 0xd8, 0xff, 0xe0]);
  const { fetchImpl } = falso({
    'GET /repos/o/r/contents/datos/fotos/REF-001/01.jpg': {
      cuerpo: { content: Buffer.from(bytes).toString('base64'), encoding: 'base64' }
    }
  });
  const r = await leerArchivo({ token: 't', owner: 'o', repo: 'r', branch: 'main',
    ruta: 'datos/fotos/REF-001/01.jpg', fetchImpl });
  assert.deepEqual([...r], [...bytes]);
});
