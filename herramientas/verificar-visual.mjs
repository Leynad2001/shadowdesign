// Verificación visual del sitio generado.
// Uso: node herramientas/verificar-visual.mjs [--base http://127.0.0.1:8099]
//
// Abre Chrome/Edge headless por CDP y, para cada página y cada ancho,
// comprueba que no hay desbordamiento horizontal (scrollWidth === innerWidth),
// recoge errores de consola y peticiones fallidas, y guarda una captura.
// Sale con código 1 si algo falla.

import { spawn } from 'node:child_process';
import { existsSync, readdirSync } from 'node:fs';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const aqui = dirname(fileURLToPath(import.meta.url));
const raiz = dirname(aqui);
const shots = join(raiz, '.shots');

const ANCHOS = [1440, 820, 390];
const PAGINAS = [
  { nombre: 'portada', ruta: '/index.html' },
  { nombre: '404', ruta: '/404.html' },
  { nombre: 'catalogo', ruta: '/catalogo.html' },
  { nombre: 'legal', ruta: '/legal.html' },
  { nombre: 'comparar', ruta: '/comparar.html' },
  { nombre: 'quienes-somos', ruta: '/quienes-somos.html' },
  { nombre: 'contacto', ruta: '/contacto.html' },
  { nombre: 'cuenta', ruta: '/cuenta.html', opcional: true },
  { nombre: 'barrio-vedado', ruta: '/barrio/vedado.html', opcional: true },
  { nombre: 'barrio-centro-habana', ruta: '/barrio/centro-habana.html', opcional: true },
  { nombre: 'panel', ruta: '/panel/index.html', opcional: true }
];

const NAVEGADORES = [
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Microsoft/Edge/Application/msedge.exe'
];

function leerArgumentos(argv) {
  const args = { base: 'http://127.0.0.1:8099' };
  for (let i = 0; i < argv.length; i += 1) {
    if (argv[i] === '--base' && argv[i + 1]) args.base = argv[i + 1];
  }
  return args;
}

async function esperar(ms) {
  return new Promise((listo) => setTimeout(listo, ms));
}

async function puertoLibre() {
  const servidor = (await import('node:net')).createServer();
  await new Promise((listo) => servidor.listen(0, '127.0.0.1', listo));
  const { port } = servidor.address();
  await new Promise((listo) => servidor.close(listo));
  return port;
}

async function abrirNavegador() {
  const candidatos = NAVEGADORES.filter((ruta) => existsSync(ruta));
  if (candidatos.length === 0) throw new Error('No se encontró Chrome ni Edge instalado.');
  let ultimoError = null;
  for (const ruta of candidatos) {
    try {
      return await lanzar(ruta);
    } catch (error) {
      ultimoError = error;
    }
  }
  throw ultimoError || new Error('Ningún navegador abrió el puerto de depuración.');
}

async function lanzar(navegador) {
  const puerto = await puertoLibre();
  const perfil = await mkdtemp(join(tmpdir(), 'inmob-chrome-'));
  const proceso = spawn(navegador, [
    '--headless=new',
    `--remote-debugging-port=${puerto}`,
    `--user-data-dir=${perfil}`,
    '--no-first-run',
    '--no-default-browser-check',
    '--disable-gpu',
    '--hide-scrollbars',
    'about:blank'
  ], { stdio: 'ignore' });

  for (let intento = 0; intento < 60; intento += 1) {
    try {
      const respuesta = await fetch(`http://127.0.0.1:${puerto}/json/version`);
      if (respuesta.ok) {
        const info = await respuesta.json();
        return { proceso, perfil, wsUrl: info.webSocketDebuggerUrl };
      }
    } catch {
      // todavía arrancando
    }
    await esperar(200);
  }
  proceso.kill();
  throw new Error('Chrome no abrió el puerto de depuración.');
}

function crearConexion(wsUrl) {
  const ws = new WebSocket(wsUrl);
  let siguiente = 0;
  const pendientes = new Map();
  const oyentes = [];

  const listo = new Promise((resolve, reject) => {
    ws.addEventListener('open', () => resolve());
    ws.addEventListener('error', (evento) => reject(new Error(`WebSocket: ${evento.message || 'error'}`)));
  });

  ws.addEventListener('message', (evento) => {
    const mensaje = JSON.parse(evento.data);
    if (mensaje.id && pendientes.has(mensaje.id)) {
      const { resolve, reject } = pendientes.get(mensaje.id);
      pendientes.delete(mensaje.id);
      if (mensaje.error) reject(new Error(mensaje.error.message));
      else resolve(mensaje.result);
      return;
    }
    for (const oyente of oyentes) oyente(mensaje);
  });

  return {
    listo,
    enviar(metodo, params = {}, sessionId) {
      siguiente += 1;
      const id = siguiente;
      const cuerpo = { id, method: metodo, params };
      if (sessionId) cuerpo.sessionId = sessionId;
      ws.send(JSON.stringify(cuerpo));
      return new Promise((resolve, reject) => pendientes.set(id, { resolve, reject }));
    },
    escuchar(fn) {
      oyentes.push(fn);
    },
    cerrar() {
      ws.close();
    }
  };
}

async function abrirPagina(conexion, base, ruta) {
  const { targetId } = await conexion.enviar('Target.createTarget', { url: 'about:blank' });
  const { sessionId } = await conexion.enviar('Target.attachToTarget', { targetId, flatten: true });
  return { targetId, sessionId };
}

async function medir(conexion, sessionId, url, ancho) {
  const errores = [];
  const fallidas = [];
  const pedidos = new Map();
  let carga = null;

  const oyente = (mensaje) => {
    if (mensaje.method === 'Page.loadEventFired') carga?.();
    if (mensaje.method === 'Network.requestWillBeSent') {
      pedidos.set(mensaje.params.requestId, mensaje.params.request.url);
    }
    if (mensaje.method === 'Runtime.exceptionThrown') {
      errores.push(mensaje.params.exceptionDetails?.exception?.description || 'excepción');
    }
    if (mensaje.method === 'Runtime.consoleAPICalled' && mensaje.params.type === 'error') {
      errores.push(mensaje.params.args.map((a) => a.value ?? a.description ?? '').join(' '));
    }
    if (mensaje.method === 'Log.entryAdded' && mensaje.params.entry.level === 'error') {
      errores.push(mensaje.params.entry.text);
    }
    if (mensaje.method === 'Network.loadingFailed') {
      const url = pedidos.get(mensaje.params.requestId) || '';
      fallidas.push(`${mensaje.params.errorText || 'petición fallida'} ${url}`.trim());
    }
  };
  conexion.escuchar(oyente);

  await conexion.enviar('Page.enable', {}, sessionId);
  await conexion.enviar('Runtime.enable', {}, sessionId);
  await conexion.enviar('Log.enable', {}, sessionId);
  await conexion.enviar('Network.enable', {}, sessionId);
  await conexion.enviar('Emulation.setDeviceMetricsOverride',
    { width: ancho, height: 900, deviceScaleFactor: 1, mobile: ancho < 620 }, sessionId);

  let esperaCarga = new Promise((resolve) => { carga = resolve; });
  await conexion.enviar('Page.navigate', { url }, sessionId);
  await Promise.race([esperaCarga, esperar(8000)]);
  await esperar(900);
  const { result } = await conexion.enviar('Runtime.evaluate', {
    expression: '({ sw: document.documentElement.scrollWidth, iw: window.innerWidth })',
    returnByValue: true
  }, sessionId);

  const captura = await conexion.enviar('Page.captureScreenshot', { format: 'png' }, sessionId);
  const ruido = (texto) => /abacus|429|ERR_SSL_PROTOCOL_ERROR|Failed to load resource: net::/i.test(String(texto));

  return {
    desborda: result.value.sw > result.value.iw,
    medido: `${result.value.sw}/${result.value.iw}`,
    captura: captura.data,
    errores: errores.filter((e) => !ruido(e)),
    fallidas: fallidas.filter((e) => !ruido(e))
  };
}

async function main() {
  const { base } = leerArgumentos(process.argv.slice(2));
  await mkdir(shots, { recursive: true });

  const paginas = [...PAGINAS];
  const dirInmueble = join(raiz, 'sitio', 'inmueble');
  if (existsSync(dirInmueble)) {
    const primera = readdirSync(dirInmueble).filter((f) => f.endsWith('.html')).sort()[0];
    if (primera) paginas.splice(2, 0, { nombre: 'ficha', ruta: `/inmueble/${primera}` });
  }
  const { proceso, perfil, wsUrl } = await abrirNavegador();
  const conexion = crearConexion(wsUrl);
  await conexion.listo;

  const fallos = [];

  try {
    for (const pagina of paginas) {
      const url = `${base}${pagina.ruta}`;
      const respuesta = await fetch(url).catch(() => null);
      if (!respuesta || !respuesta.ok) {
        if (pagina.opcional) {
          console.log(`${pagina.nombre}: no existe todavía (${respuesta?.status || 'sin respuesta'})`);
          continue;
        }
        fallos.push(`${pagina.nombre}: la página no responde (${respuesta?.status || 'sin respuesta'})`);
        console.log(`${pagina.nombre}: SIN RESPUESTA`);
        continue;
      }

      for (const ancho of ANCHOS) {
        const { targetId, sessionId } = await abrirPagina(conexion, base, pagina.ruta);
        const resultado = await medir(conexion, sessionId, url, ancho);
        await conexion.enviar('Target.closeTarget', { targetId });

        if (resultado.captura) {
          await writeFile(join(shots, `${pagina.nombre}-${ancho}.png`),
            Buffer.from(resultado.captura, 'base64'));
        }

        const etiqueta = `${ancho} ${pagina.nombre}`;
        const problemas = [];
        if (resultado.desborda) problemas.push(`DESBORDA ${resultado.medido}`);
        if (resultado.errores.length > 0) problemas.push(`${resultado.errores.length} errores de consola`);
        if (resultado.fallidas.length > 0) problemas.push(`${resultado.fallidas.length} peticiones fallidas`);

        if (problemas.length > 0) {
          fallos.push(`${etiqueta}: ${problemas.join(', ')}`);
          console.log(`${etiqueta} ${problemas.join(', ')}`);
          for (const detalle of [...resultado.errores, ...resultado.fallidas].slice(0, 5)) {
            console.log(`    ${detalle}`);
          }
        } else {
          console.log(`${etiqueta} ok`);
        }
      }
    }
  } finally {
    conexion.cerrar();
    proceso.kill();
    await esperar(300);
    await rm(perfil, { recursive: true, force: true }).catch(() => {});
  }

  if (fallos.length > 0) {
    console.log(`\n${fallos.length} problemas.`);
    process.exit(1);
  }
  console.log('\nTodo correcto.');
}

main().catch((error) => {
  console.error(error.message);
  process.exit(1);
});
