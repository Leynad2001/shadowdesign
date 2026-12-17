// Pruebas de la cuenta de Appwrite: etiquetas, favoritos, acceso y sesión.
import { test } from 'node:test';
import assert from 'node:assert/strict';

const almacen = new Map();
globalThis.localStorage = {
  getItem: (clave) => (almacen.has(clave) ? almacen.get(clave) : null),
  setItem: (clave, valor) => almacen.set(clave, String(valor)),
  removeItem: (clave) => almacen.delete(clave)
};
globalThis.location = { origin: 'https://casa.test', pathname: '/cuenta.html', search: '' };
const historial = [];
globalThis.history = { replaceState: (...args) => historial.push(args) };

const llamadas = [];
const fallos = {};
let usuarioFake = {
  $id: 'u1',
  email: 'ana@example.cu',
  name: 'Ana',
  labels: [],
  passwordUpdate: ''
};

const respuesta = (nombre, datos) => {
  llamadas.push([nombre, datos]);
  if (fallos[nombre]) throw fallos[nombre];
};

const accountFake = {
  get: async () => {
    llamadas.push(['get']);
    if (fallos.get) throw fallos.get;
    return usuarioFake;
  },
  createEmailPasswordSession: async (datos) => respuesta('createEmailPasswordSession', datos),
  create: async (datos) => respuesta('create', datos),
  createRecovery: async (datos) => respuesta('createRecovery', datos),
  updateRecovery: async (datos) => respuesta('updateRecovery', datos),
  updatePassword: async (datos) => respuesta('updatePassword', datos),
  getPrefs: async () => {
    llamadas.push(['getPrefs']);
    return {};
  },
  updatePrefs: async (datos) => respuesta('updatePrefs', datos),
  createSession: async (datos) => respuesta('createSession', datos),
  deleteSession: async (datos) => respuesta('deleteSession', datos)
};

globalThis.Appwrite = {
  Client: class {
    setEndpoint() { return this; }
    setProject() { return this; }
  },
  Account: class {
    constructor() { return accountFake; }
  },
  Functions: class {
    async createExecution(datos) {
      llamadas.push(['createExecution', datos]);
      return { responseStatusCode: 200, responseBody: '{}', status: 'completed' };
    }
  },
  ID: { unique: () => 'nuevo-id' }
};

function limpiarEntorno() {
  almacen.clear();
  llamadas.length = 0;
  historial.length = 0;
  for (const clave of Object.keys(fallos)) delete fallos[clave];
  usuarioFake = {
    $id: 'u1',
    email: 'ana@example.cu',
    name: 'Ana',
    labels: [],
    passwordUpdate: ''
  };
  globalThis.location.search = '';
  globalThis.location.pathname = '/cuenta.html';
}

const cuenta = await import('./cuenta.mjs');
const favoritos = await import('./favoritos.mjs');

test('esAdmin solo acepta la etiqueta admin', () => {
  assert.equal(cuenta.esAdmin({ labels: ['admin'] }), true);
  assert.equal(cuenta.esAdmin({ labels: ['verificado', 'admin'] }), true);
  assert.equal(cuenta.esAdmin({ labels: ['verificado'] }), false);
  assert.equal(cuenta.esAdmin({ labels: 'admin' }), false);
  assert.equal(cuenta.esAdmin(null), false);
});

test('usuarioDeSesion normaliza los datos de Appwrite', () => {
  assert.deepEqual(cuenta.usuarioDeSesion({ $id: 'u1', email: 'a@b.cu', name: 'Ana', labels: ['admin'] }), {
    id: 'u1',
    email: 'a@b.cu',
    nombre: 'Ana',
    labels: ['admin'],
    admin: true,
    tieneContrasena: false,
    foto: ''
  });
  assert.deepEqual(cuenta.usuarioDeSesion({
    $id: 'u2', email: 'c@d.cu', name: 'Leo', labels: [], passwordUpdate: '2026-12-16T10:00:00.000+00:00'
  }), {
    id: 'u2',
    email: 'c@d.cu',
    nombre: 'Leo',
    labels: [],
    admin: false,
    tieneContrasena: true,
    foto: ''
  });
  assert.equal(cuenta.usuarioDeSesion(null), null);
});

test('unirListas y sanearLista quitan repetidos y respetan el máximo', () => {
  assert.deepEqual(favoritos.sanearLista(['REF-1', ' REF-1 ', '', 'REF-2']), ['REF-1', 'REF-2']);
  assert.deepEqual(favoritos.unirListas(['REF-1'], ['REF-2', 'REF-1']), ['REF-1', 'REF-2']);
  const muchas = Array.from({ length: 60 }, (_, i) => `REF-${i}`);
  assert.equal(favoritos.sanearLista(muchas, favoritos.MAX_FAVORITOS).length, 50);
});

test('cerrarSesion borra el marcador, los favoritos y la comparación locales', async () => {
  limpiarEntorno();
  almacen.set(cuenta.CLAVE_SESION, '1');
  almacen.set(favoritos.CLAVE_FAVORITOS, JSON.stringify(['REF-1', 'REF-2']));
  almacen.set(favoritos.CLAVE_COMPARAR, JSON.stringify(['REF-3']));
  almacen.set(cuenta.CLAVE_DESTINO, 'panel');

  await cuenta.cerrarSesion();

  assert.equal(almacen.has(cuenta.CLAVE_SESION), false);
  assert.deepEqual(favoritos.leerLista(favoritos.CLAVE_FAVORITOS), []);
  assert.deepEqual(favoritos.leerLista(favoritos.CLAVE_COMPARAR), []);
  assert.equal(cuenta.leerDestino(), '');
});

test('leerEnlaceCuenta prioriza recuperación sobre el enlace mágico', () => {
  assert.deepEqual(cuenta.leerEnlaceCuenta('?recuperar=1&userId=u1&secret=s1'), {
    tipo: 'recuperacion', valido: true, userId: 'u1', secret: 's1'
  });
  assert.deepEqual(cuenta.leerEnlaceCuenta('?recuperar=1'), {
    tipo: 'recuperacion', valido: false, userId: '', secret: ''
  });
  assert.deepEqual(cuenta.leerEnlaceCuenta('?userId=u1&secret=s1'), {
    tipo: 'magico', valido: true, tokenId: 'u1', secret: 's1'
  });
  assert.equal(cuenta.leerEnlaceCuenta('').tipo, '');
});

test('sesionActual reconoce la sesión aunque falte la marca local', async () => {
  limpiarEntorno();
  assert.equal(await cuenta.sesionActual(), null);
  assert.equal(llamadas.length, 0);
  almacen.set('cookieFallback', JSON.stringify({ a_session_6b2298850021a6c23c9c: 'token' }));
  const usuario = await cuenta.sesionActual();
  assert.equal(usuario.email, 'ana@example.cu');
  assert.equal(almacen.get(cuenta.CLAVE_SESION), '1');
  assert.deepEqual(llamadas.map(([nombre]) => nombre), ['get']);

  limpiarEntorno();
  almacen.set(cuenta.CLAVE_SESION, '1');
  fallos.get = Object.assign(new Error('Unauthorized'), { code: 401 });
  assert.equal(await cuenta.sesionActual(), null);
  assert.equal(almacen.has(cuenta.CLAVE_SESION), false);
});

test('iniciarSesionConCorreo usa correo y contraseña y marca la sesión', async () => {
  limpiarEntorno();
  const usuario = await cuenta.iniciarSesionConCorreo('ana@example.cu', 'ClaveSegura1');
  assert.equal(usuario.email, 'ana@example.cu');
  assert.deepEqual(llamadas[0], ['createEmailPasswordSession', { email: 'ana@example.cu', password: 'ClaveSegura1' }]);
  assert.equal(almacen.get(cuenta.CLAVE_SESION), '1');

  limpiarEntorno();
  fallos.createEmailPasswordSession = Object.assign(new Error('Invalid credentials'), { code: 401 });
  await assert.rejects(() => cuenta.iniciarSesionConCorreo('ana@example.cu', 'mala'), /Correo o contraseña incorrectos\./);
  assert.equal(almacen.has(cuenta.CLAVE_SESION), false);
});

test('crearCuenta valida, crea la cuenta y avisa si el correo ya existe', async () => {
  limpiarEntorno();
  await cuenta.crearCuenta('nuevo@example.cu', 'ClaveSegura1', 'ClaveSegura1');
  assert.deepEqual(llamadas[0], ['create', { userId: 'nuevo-id', email: 'nuevo@example.cu', password: 'ClaveSegura1' }]);
  assert.ok(llamadas.some(([nombre]) => nombre === 'createEmailPasswordSession'));
  assert.ok(llamadas.some(([nombre]) => nombre === 'getPrefs'));
  assert.equal(almacen.get(cuenta.CLAVE_SESION), '1');

  limpiarEntorno();
  await assert.rejects(() => cuenta.crearCuenta('nuevo@example.cu', 'corta', 'corta'), /al menos 8 caracteres/);
  await assert.rejects(() => cuenta.crearCuenta('nuevo@example.cu', 'ClaveSegura1', 'OtraClave1'), /no coinciden/);
  assert.equal(llamadas.length, 0);

  limpiarEntorno();
  fallos.create = Object.assign(new Error('User already exists'), { code: 409 });
  await assert.rejects(
    () => cuenta.crearCuenta('ana@example.cu', 'ClaveSegura1', 'ClaveSegura1'),
    (error) => error.codigo === 'existe' && /Ya existe una cuenta/.test(error.message)
  );
  assert.equal(llamadas.some(([nombre]) => nombre === 'createEmailPasswordSession'), false);
});

test('solicitarRecuperacion responde igual exista o no la cuenta', async () => {
  limpiarEntorno();
  assert.equal(await cuenta.solicitarRecuperacion('ana@example.cu'), 'ana@example.cu');
  assert.deepEqual(
    llamadas.find(([nombre]) => nombre === 'createRecovery')[1],
    { email: 'ana@example.cu', url: 'https://casa.test/cuenta.html?recuperar=1' }
  );

  limpiarEntorno();
  fallos.createRecovery = Object.assign(new Error('Not found'), { code: 404 });
  assert.equal(await cuenta.solicitarRecuperacion('nadie@example.cu'), 'nadie@example.cu');
});

test('restablecerContrasena guarda la nueva y limpia la URL', async () => {
  limpiarEntorno();
  assert.equal(await cuenta.restablecerContrasena('u1', 's1', 'NuevaClave1', 'NuevaClave1'), true);
  assert.deepEqual(
    llamadas.find(([nombre]) => nombre === 'updateRecovery')[1],
    { userId: 'u1', secret: 's1', password: 'NuevaClave1' }
  );
  assert.deepEqual(historial.at(-1), [{}, '', '/cuenta.html']);

  limpiarEntorno();
  await assert.rejects(
    () => cuenta.restablecerContrasena('u1', 's1', 'NuevaClave1', 'OtraClave1'),
    /no coinciden/
  );
  assert.equal(llamadas.length, 0);

  limpiarEntorno();
  fallos.updateRecovery = Object.assign(new Error('Invalid secret'), { code: 401 });
  await assert.rejects(
    () => cuenta.restablecerContrasena('u1', 's1', 'NuevaClave1', 'NuevaClave1'),
    /El enlace de recuperación no es válido o ya caducó/
  );
});

test('cambiarContrasena envía oldPassword solo si la cuenta ya tiene contraseña', async () => {
  limpiarEntorno();
  await cuenta.cambiarContrasena('', 'NuevaClave1', 'NuevaClave1', usuarioFake);
  const sinVieja = llamadas.find(([nombre]) => nombre === 'updatePassword')[1];
  assert.deepEqual(sinVieja, { password: 'NuevaClave1' });
  assert.equal(Object.hasOwn(sinVieja, 'oldPassword'), false);

  limpiarEntorno();
  const conClave = { ...usuarioFake, passwordUpdate: '2026-12-16T10:00:00.000+00:00' };
  await cuenta.cambiarContrasena('Actual123', 'NuevaClave1', 'NuevaClave1', conClave);
  assert.deepEqual(
    llamadas.find(([nombre]) => nombre === 'updatePassword')[1],
    { password: 'NuevaClave1', oldPassword: 'Actual123' }
  );
  assert.ok(llamadas.some(([nombre]) => nombre === 'get'));

  limpiarEntorno();
  await assert.rejects(
    () => cuenta.cambiarContrasena('', 'NuevaClave1', 'NuevaClave1', conClave),
    /Escribe tu contraseña actual/
  );
  assert.equal(llamadas.length, 0);

  limpiarEntorno();
  fallos.updatePassword = Object.assign(new Error('Invalid credentials'), { code: 401 });
  await assert.rejects(
    () => cuenta.cambiarContrasena('mala', 'NuevaClave1', 'NuevaClave1', conClave),
    /La contraseña actual no es correcta/
  );
});
