// Pruebas del transporte remoto del panel con Appwrite Functions.
import { test } from 'node:test';
import assert from 'node:assert/strict';

const { cargarRemoto, guardarRemoto, leerArchivoRemoto, comprobarSesion, prepararLote } = await import('./api-worker.mjs');

const depsFalsas = (ejecutar) => ({
  config: { funcion: 'panel-github' },
  ejecutarFuncion: ejecutar
});

const ejecucionOk = (datos) => ({
  status: 'completed',
  responseStatusCode: 200,
  responseBody: JSON.stringify(datos)
});

test('cargarRemoto pide /datos con GET a la Function configurada', async () => {
  let pedido = null;
  const deps = depsFalsas(async (funcionId, peticion) => {
    pedido = { funcionId, peticion };
    return ejecucionOk({ inmuebles: [{ ref: 'REF-001' }] });
  });
  const datos = await cargarRemoto({ deps });
  assert.equal(datos.inmuebles.length, 1);
  assert.equal(pedido.funcionId, 'panel-github');
  assert.deepEqual(pedido.peticion, { method: 'GET', xpath: '/datos' });
});

test('guardarRemoto manda el lote con bytes en base64 en una sola ejecución', async () => {
  let pedido = null;
  const deps = depsFalsas(async (funcionId, peticion) => {
    pedido = { funcionId, peticion };
    return ejecucionOk({ ok: true, commit: 'abc1234' });
  });
  const resultado = await guardarRemoto([
    { ruta: 'datos/inmuebles.json', texto: '{"inmuebles":[]}' },
    { ruta: 'datos/fotos/REF-001/1.jpg', bytes: new Uint8Array([1, 2, 3]) },
    { ruta: 'datos/fotos/REF-001/2.jpg', borrar: true }
  ], { deps });

  const cuerpo = JSON.parse(pedido.peticion.body);
  assert.equal(resultado.commit, 'abc1234');
  assert.equal(pedido.funcionId, 'panel-github');
  assert.equal(pedido.peticion.method, 'PUT');
  assert.equal(pedido.peticion.xpath, '/lote');
  assert.equal(cuerpo.archivos[0].texto, '{"inmuebles":[]}');
  assert.equal(cuerpo.archivos[1].bytesBase64, globalThis.btoa('\u0001\u0002\u0003'));
  assert.equal(cuerpo.archivos[2].borrar, true);
});

test('guardarRemoto explica el rechazo de la Function', async () => {
  const deps = depsFalsas(async () => ({
    status: 'completed',
    responseStatusCode: 403,
    responseBody: JSON.stringify({ error: 'Tu usuario es de consulta: no puede guardar.' })
  }));
  await assert.rejects(
    () => guardarRemoto([{ ruta: 'datos/inmuebles.json', texto: '{}' }], { deps }),
    /usuario es de consulta/
  );
});

test('guardarRemoto rechaza un lote demasiado grande antes de salir a la red', async () => {
  let llamadas = 0;
  const deps = depsFalsas(async () => {
    llamadas++;
    return ejecucionOk({ ok: true });
  });
  await assert.rejects(
    () => guardarRemoto([{ ruta: 'datos/fotos/REF-001/1.jpg', texto: 'x'.repeat(4_000_001) }], { deps }),
    /demasiado grande/
  );
  assert.equal(llamadas, 0);
});

test('leerArchivoRemoto decodifica el base64 que devuelve la Function', async () => {
  const deps = depsFalsas(async (funcionId, peticion) => {
    assert.equal(peticion.xpath, '/archivo?ruta=datos%2Ffotos%2FREF-001%2F1.jpg');
    return ejecucionOk({ ok: true, bytesBase64: globalThis.btoa('\u0009\u0008\u0007') });
  });
  const bytes = await leerArchivoRemoto('datos/fotos/REF-001/1.jpg', { deps });
  assert.deepEqual([...bytes], [9, 8, 7]);
});

test('comprobarSesion traduce etiquetas de Appwrite al rol del panel', async () => {
  const admin = await comprobarSesion({
    deps: {
      sesionActual: async () => ({ $id: 'u1', email: 'admin@example.com', name: 'Admin', labels: ['admin'] }),
      esAdmin: (usuario) => usuario.labels.includes('admin')
    }
  });
  assert.deepEqual(admin, { usuario: 'u1', nombre: 'Admin', rol: 'admin' });

  const consulta = await comprobarSesion({
    deps: {
      sesionActual: async () => ({ $id: 'u2', email: 'visita@example.com', labels: [] }),
      esAdmin: () => false
    }
  });
  assert.equal(consulta.rol, 'consulta');
});

test('prepararLote conserva texto, bytes y borrado', () => {
  const lote = prepararLote([
    { ruta: 'datos/a.json', texto: 'hola' },
    { ruta: 'datos/fotos/a.jpg', bytes: new Uint8Array([4, 5]) },
    { ruta: 'datos/fotos/b.jpg', borrar: true }
  ]);
  assert.equal(lote[0].texto, 'hola');
  assert.equal(lote[1].bytesBase64, globalThis.btoa('\u0004\u0005'));
  assert.equal(lote[2].borrar, true);
});
