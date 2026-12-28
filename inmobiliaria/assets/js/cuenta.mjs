// Cuenta de visitante con Appwrite (enlace mágico por correo) y sincronización
// de favoritos. La comparación sigue siendo solo local.
import { APPWRITE } from './appwrite-config.mjs';
import {
  CLAVE_FAVORITOS,
  CLAVE_COMPARAR,
  leerLista,
  guardarLista,
  vaciarFavoritos,
  vaciarComparar,
  sanearLista,
  unirListas,
  MAX_FAVORITOS
} from './favoritos.mjs';

export const CLAVE_SESION = 'sd_cuenta';
export const CLAVE_DESTINO = 'sd_cuenta_destino';
export const CLAVE_NOMBRES = 'sd_cuenta_nombres';
export const CLAVE_PERFIL = 'sd_cuenta_perfil';

/** Guarda una copia mínima del perfil para pintar la barra al instante. */
function guardarPerfilCache(usuario) {
  try {
    const n = usuarioDeSesion(usuario);
    if (n) localStorage.setItem(CLAVE_PERFIL, JSON.stringify(n));
  } catch {
    // sin almacenamiento se pinta cuando responde el servidor
  }
}

function perfilCache() {
  try {
    const p = JSON.parse(localStorage.getItem(CLAVE_PERFIL) || 'null');
    if (!p || !p.email) return null;
    return {
      $id: p.id || '',
      email: p.email,
      name: p.nombre || p.email,
      labels: Array.isArray(p.labels) ? p.labels : [],
      passwordUpdate: p.tieneContrasena ? 'cache' : null
    };
  } catch {
    return null;
  }
}

function fotoCache() {
  try {
    const p = JSON.parse(localStorage.getItem(CLAVE_PERFIL) || 'null');
    return p && typeof p.foto === 'string' ? p.foto : '';
  } catch {
    return '';
  }
}
export const EVENTO_FAVORITOS = 'sd:favoritos';
export const EVENTO_CUENTA = 'sd:cuenta';
export const MIN_CLAVE = 8;

const URL_RAIZ = new URL('../../', import.meta.url).href;
export const URL_CUENTA = new URL('cuenta.html', URL_RAIZ).href;
export const URL_FAVORITOS = new URL('catalogo.html?favoritos=1', URL_RAIZ).href;
export const URL_PANEL = new URL('panel/panel.html', URL_RAIZ).href;
export const URL_PANEL_ACCESO = new URL('panel/index.html', URL_RAIZ).href;
export const URL_LEGAL = new URL('legal.html#informacion-legal', URL_RAIZ).href;

let promesaSDK = null;
let cliente = null;
let cuenta = null;
let funciones = null;
let colaFavoritos = Promise.resolve();
let usuarioActual = null;
let fotoPerfil = '';

/** Carga la librería local de Appwrite solo cuando hace falta. */
export function cargarSDK() {
  if (globalThis.Appwrite?.Client) return Promise.resolve(globalThis.Appwrite);
  if (promesaSDK) return promesaSDK;
  promesaSDK = new Promise((resolver, rechazar) => {
    if (typeof document === 'undefined') {
      rechazar(new Error('Sin navegador.'));
      return;
    }
    const script = document.createElement('script');
    script.src = new URL('./vendor/appwrite.js', import.meta.url).href;
    script.async = true;
    script.onload = () => {
      if (globalThis.Appwrite?.Client) resolver(globalThis.Appwrite);
      else rechazar(new Error('No se pudo cargar Appwrite.'));
    };
    script.onerror = () => rechazar(new Error('No se pudo cargar la librería de cuentas.'));
    document.head.append(script);
  }).catch((error) => {
    promesaSDK = null;
    throw error;
  });
  return promesaSDK;
}

async function obtenerCuenta() {
  const SDK = await cargarSDK();
  if (!cliente) {
    cliente = new SDK.Client().setEndpoint(APPWRITE.endpoint).setProject(APPWRITE.proyecto);
    cuenta = new SDK.Account(cliente);
  }
  return cuenta;
}

async function obtenerFunciones() {
  const SDK = await cargarSDK();
  if (!cliente) {
    cliente = new SDK.Client().setEndpoint(APPWRITE.endpoint).setProject(APPWRITE.proyecto);
    cuenta = new SDK.Account(cliente);
  }
  if (!funciones) funciones = new SDK.Functions(cliente);
  return funciones;
}

function conSesionMarcada() {
  try {
    return globalThis.localStorage?.getItem(CLAVE_SESION) === '1';
  } catch {
    return false;
  }
}

function hayPistaSesion() {
  if (conSesionMarcada()) return true;
  try {
    const respaldo = globalThis.localStorage?.getItem('cookieFallback') || '';
    if (respaldo.includes('a_session_')) return true;
  } catch {}
  try {
    if (typeof document !== 'undefined' && /(?:^|;\s*)a_session_/.test(document.cookie)) return true;
  } catch {}
  return false;
}

function marcarSesion(activa) {
  try {
    if (activa) globalThis.localStorage?.setItem(CLAVE_SESION, '1');
    else globalThis.localStorage?.removeItem(CLAVE_SESION);
  } catch {
    // sin almacenamiento local
  }
}

export function esAdmin(usuario) {
  return Boolean(usuario && Array.isArray(usuario.labels) && usuario.labels.includes('admin'));
}

export function usuarioDeSesion(usuario) {
  if (!usuario) return null;
  return {
    id: usuario.$id || usuario.userId || '',
    email: usuario.email || '',
    nombre: usuario.name || usuario.email || 'Cuenta',
    labels: Array.isArray(usuario.labels) ? usuario.labels : [],
    admin: esAdmin(usuario),
    tieneContrasena: Boolean(usuario.passwordUpdate),
    foto: fotoPerfil || ''
  };
}

/** Foto de perfil de la sesión actual (data URL) o cadena vacía. */
export function fotoCuenta() {
  return fotoPerfil || '';
}

function esErrorDeSesion(error) {
  return error?.code === 401 || /unauthorized|session|sesión|invalid credentials/i.test(String(error?.message || ''));
}

/** Devuelve el usuario de Appwrite si hay sesión, o null. */
export async function sesionActual() {
  if (!hayPistaSesion()) return null;
  try {
    const account = await obtenerCuenta();
    const usuario = await account.get();
    marcarSesion(true);
    usuarioActual = usuario;
    return usuario;
  } catch (error) {
    if (esErrorDeSesion(error)) marcarSesion(false);
    usuarioActual = null;
    return null;
  }
}

function urlActualLimpia() {
  return `${location.origin}${location.pathname}`;
}

function normalizarCorreo(email) {
  const correo = String(email || '').trim();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(correo)) {
    throw new Error('Escribe un correo válido, por ejemplo nombre@dominio.cu.');
  }
  return correo;
}

const TIENE_MAYUSCULA = /\p{Lu}/u;
const TIENE_MINUSCULA = /\p{Ll}/u;
const TIENE_ESPECIAL = /[^\p{L}\p{N}\s]/u;

function validarClave(clave, repetir) {
  const nueva = String(clave || '');
  if (nueva.length < MIN_CLAVE) {
    throw new Error(`La contraseña debe tener al menos ${MIN_CLAVE} caracteres.`);
  }
  if (!TIENE_MAYUSCULA.test(nueva)) {
    throw new Error('La contraseña debe tener al menos una letra mayúscula.');
  }
  if (!TIENE_MINUSCULA.test(nueva)) {
    throw new Error('La contraseña debe tener al menos una letra minúscula.');
  }
  if (!TIENE_ESPECIAL.test(nueva)) {
    throw new Error('La contraseña debe tener al menos un carácter especial (por ejemplo: !@#$%).');
  }
  if (String(repetir ?? clave) !== nueva) {
    throw new Error('Las contraseñas no coinciden.');
  }
  return nueva;
}

/** Evalúa en vivo la contraseña de registro (nivel 0 a 4 y texto de ayuda). */
export function evaluarFortalezaClave(clave) {
  const valor = String(clave || '');
  const requisitos = [
    valor.length >= MIN_CLAVE,
    TIENE_MAYUSCULA.test(valor),
    TIENE_MINUSCULA.test(valor),
    TIENE_ESPECIAL.test(valor)
  ];
  if (!valor) {
    return {
      nivel: 0,
      texto: 'Mínimo 8 caracteres, una mayúscula, una minúscula y un carácter especial.'
    };
  }
  const nivel = requisitos.filter(Boolean).length;
  if (nivel < 4) {
    const faltan = [];
    if (!requisitos[0]) faltan.push(`${MIN_CLAVE} caracteres`);
    if (!requisitos[1]) faltan.push('una mayúscula');
    if (!requisitos[2]) faltan.push('una minúscula');
    if (!requisitos[3]) faltan.push('un carácter especial');
    return { nivel, texto: `Te falta: ${faltan.join(', ')}.` };
  }
  return {
    nivel: 4,
    texto: valor.length >= 12
      ? 'Contraseña muy segura: cumple todos los requisitos.'
      : 'Contraseña segura: cumple todos los requisitos.'
  };
}

/** Distingue el enlace de recuperación del enlace mágico en la URL. */
export function leerEnlaceCuenta(search = '') {
  const params = new URLSearchParams(search);
  const secret = params.get('secret') || '';
  if (params.get('recuperar') === '1') {
    const userId = params.get('userId') || '';
    return { tipo: 'recuperacion', valido: Boolean(userId && secret), userId, secret };
  }
  const tokenId = params.get('tokenId') || params.get('userId') || '';
  if (tokenId && secret) return { tipo: 'magico', valido: true, tokenId, secret };
  return { tipo: '', valido: false };
}

/** Envía un enlace mágico al correo indicado. */
export async function enviarEnlaceMagico(email, { url = urlActualLimpia() } = {}) {
  const correo = normalizarCorreo(email);
  const SDK = await cargarSDK();
  const account = await obtenerCuenta();
  await account.createMagicURLToken({ userId: SDK.ID.unique(), email: correo, url });
  return correo;
}

/** Inicia sesión con correo y contraseña y une los favoritos. */
export async function iniciarSesionConCorreo(email, clave) {
  const correo = normalizarCorreo(email);
  const contrasena = String(clave || '');
  if (!contrasena) throw new Error('Escribe tu contraseña.');
  const account = await obtenerCuenta();
  try {
    await account.createEmailPasswordSession({ email: correo, password: contrasena });
  } catch (error) {
    if (Number(error?.code) === 401 || /invalid credentials|unauthorized/i.test(String(error?.message || ''))) {
      throw new Error('Correo o contraseña incorrectos.');
    }
    throw new Error('No se pudo iniciar sesión. Comprueba tu conexión e inténtalo de nuevo.');
  }
  marcarSesion(true);
  const usuario = await account.get();
  usuarioActual = usuario;
  recordarNombreAcceso(usuario);
  guardarPerfilCache(usuario);
  await sincronizarAlIniciar(usuario);
  return usuario;
}

/** Recuerda en este dispositivo qué correo hay detrás de cada nombre. */
function recordarNombreAcceso(usuario) {
  try {
    const correo = normalizarCorreo(usuario?.email);
    if (!correo) return;
    const mapa = leerMapaNombres();
    const claves = new Set([nombreCorto({ email: correo, nombre: usuario?.name })]);
    if (usuario?.name) claves.add(String(usuario.name).trim());
    if (usuario?.$id) claves.add(String(usuario.$id));
    for (const clave of claves) {
      if (clave) mapa[clave.toLowerCase()] = correo;
    }
    localStorage.setItem(CLAVE_NOMBRES, JSON.stringify(mapa));
  } catch {
    // sin almacenamiento se sigue pudiendo entrar con el correo
  }
}

function leerMapaNombres() {
  try {
    const crudo = JSON.parse(localStorage.getItem(CLAVE_NOMBRES) || '{}');
    return crudo && typeof crudo === 'object' ? crudo : {};
  } catch {
    return {};
  }
}

/** Crea una cuenta con correo y contraseña y deja la sesión iniciada. */
export async function crearCuenta(email, clave, repetir) {
  const correo = normalizarCorreo(email);
  if (!/@gmail\.com$/i.test(correo)) {
    throw new Error('Para crear tu cuenta, usa un correo de Gmail válido (terminado en @gmail.com).');
  }
  const contrasena = validarClave(clave, repetir);
  const SDK = await cargarSDK();
  const account = await obtenerCuenta();
  try {
    await account.create({ userId: SDK.ID.unique(), email: correo, password: contrasena });
  } catch (error) {
    if (Number(error?.code) === 409 || /already exists|ya existe/i.test(String(error?.message || ''))) {
      const duplicado = new Error('Ya existe una cuenta con ese correo. Inicia sesión.');
      duplicado.codigo = 'existe';
      throw duplicado;
    }
    throw new Error('No se pudo crear la cuenta. Inténtalo de nuevo más tarde.');
  }
  try {
    await account.createEmailPasswordSession({ email: correo, password: contrasena });
  } catch {
    throw new Error('La cuenta se creó, pero no se pudo iniciar sesión. Entra con tu correo y contraseña.');
  }
  marcarSesion(true);
  const usuario = await account.get();
  usuarioActual = usuario;
  await sincronizarAlIniciar(usuario);
  return usuario;
}

/** Entra con correo o con el nombre de usuario, indistintamente. */
export async function iniciarSesion(identificador, clave) {
  const texto = String(identificador || '').trim();
  const contrasena = String(clave || '');
  if (!texto) throw new Error('Escribe tu correo o tu nombre de usuario.');
  if (!contrasena) throw new Error('Escribe tu contraseña.');
  if (texto.includes('@')) return iniciarSesionConCorreo(texto, contrasena);

  // 1) Si este dispositivo ya conoce el nombre, entra directo.
  const conocido = leerMapaNombres()[texto.toLowerCase()];
  if (conocido) return iniciarSesionConCorreo(conocido, contrasena);

  // 2) Si no, se resuelve en el servidor (Function de cuentas, ruta /resolver-acceso).
  const functionId = APPWRITE.funcionResolverAcceso || APPWRITE.funcionBorrarCuenta || 'borrar-cuenta';
  let ejecucion = null;
  let fallo = null;
  try {
    ejecucion = await ejecutarFuncion(functionId, {
      method: 'POST',
      xpath: '/resolver-acceso',
      body: JSON.stringify({ usuario: texto, clave: contrasena })
    });
  } catch (error) {
    ejecucion = null;
    fallo = error;
  }
  let datos = {};
  try {
    datos = JSON.parse(ejecucion?.responseBody || '{}');
  } catch {
    datos = {};
  }
  const estado = Number(ejecucion?.responseStatusCode || 0);
  if (estado === 401 || estado === 400) {
    throw new Error(datos.error || 'Usuario o contraseña incorrectos.');
  }
  if (!datos.email) {
    if (fallo) throw new Error('No se pudo comprobar el nombre de usuario. Revisa la conexión e inténtalo de nuevo, o entra con tu correo y contraseña.');
    throw new Error('Para entrar con tu nombre, primero entra una vez con tu correo en este dispositivo. Después podrás usar el nombre.');
  }
  return iniciarSesionConCorreo(String(datos.email), contrasena);
}

/** Pide un enlace para restablecer la contraseña; respuesta siempre neutra. */
export async function solicitarRecuperacion(email) {
  const correo = normalizarCorreo(email);
  const url = `${urlActualLimpia()}?recuperar=1`;
  const account = await obtenerCuenta();
  try {
    await account.createRecovery({ email: correo, url });
  } catch {
    // No se revela si el correo tiene cuenta.
  }
  return correo;
}

/** Guarda la contraseña nueva desde el enlace de recuperación. */
export async function restablecerContrasena(userId, secret, clave, repetir) {
  const contrasena = validarClave(clave, repetir);
  const account = await obtenerCuenta();
  try {
    await account.updateRecovery({ userId, secret, password: contrasena });
  } catch (error) {
    if (esErrorDeSesion(error) || Number(error?.code) === 404 || /invalid|expired|expirado|caduc/i.test(String(error?.message || ''))) {
      throw new Error('El enlace de recuperación no es válido o ya caducó. Pide uno nuevo.');
    }
    throw new Error('No se pudo guardar la contraseña. Comprueba tu conexión e inténtalo de nuevo.');
  }
  limpiarUrlMagica();
  return true;
}

/** Cambia (o fija por primera vez) la contraseña de la cuenta con sesión. */
export async function cambiarContrasena(actual, nueva, repetir, usuario = null) {
  const contrasena = validarClave(nueva, repetir);
  const account = await obtenerCuenta();
  const quien = usuario || await account.get();
  const tenia = Boolean(quien?.passwordUpdate);
  const actualTexto = String(actual || '');
  if (tenia && !actualTexto) throw new Error('Escribe tu contraseña actual.');
  const datos = { password: contrasena };
  if (tenia) datos.oldPassword = actualTexto;
  try {
    await account.updatePassword(datos);
  } catch (error) {
    if (Number(error?.code) === 401 || /invalid credentials|mismatch/i.test(String(error?.message || ''))) {
      throw new Error('La contraseña actual no es correcta.');
    }
    throw new Error('No se pudo guardar la contraseña. Inténtalo de nuevo más tarde.');
  }
  const fresco = await account.get();
  usuarioActual = fresco;
  return fresco;
}

function guardarDestino(destino) {
  try {
    if (destino) globalThis.localStorage?.setItem(CLAVE_DESTINO, String(destino));
    else globalThis.localStorage?.removeItem(CLAVE_DESTINO);
  } catch {
    // sin almacenamiento
  }
}

export function leerDestino() {
  try {
    return globalThis.localStorage?.getItem(CLAVE_DESTINO) || '';
  } catch {
    return '';
  }
}

function limpiarUrlMagica() {
  try {
    history.replaceState({}, '', location.pathname);
  } catch {
    // sin history
  }
}

/** Canjea el enlace mágico que llega en la URL (tokenId/userId + secret). */
export async function procesarEnlaceMagico() {
  if (typeof location === 'undefined') return null;
  const enlace = leerEnlaceCuenta(location.search);
  if (enlace.tipo !== 'magico') return null;
  try {
    const account = await obtenerCuenta();
    await account.createSession({ tokenId: enlace.tokenId, secret: enlace.secret });
    marcarSesion(true);
    limpiarUrlMagica();
    const usuario = await account.get();
    usuarioActual = usuario;
    await sincronizarAlIniciar(usuario);
    return usuario;
  } catch (error) {
    limpiarUrlMagica();
    if (esErrorDeSesion(error)) {
      throw new Error('El enlace no es válido o ya caducó. Pide uno nuevo.');
    }
    throw new Error('No se pudo completar el acceso. Comprueba tu conexión e inténtalo de nuevo.');
  }
}

/** Une los favoritos del navegador y de la cuenta y guarda el resultado en ambos. */
export async function sincronizarAlIniciar(usuario = null) {
  const account = await obtenerCuenta();
  const quien = usuario || await account.get();
  let prefs = {};
  try {
    prefs = await account.getPrefs();
  } catch {
    prefs = {};
  }
  const remotas = sanearLista(prefs?.favoritos, MAX_FAVORITOS);
  fotoPerfil = typeof prefs?.foto === 'string' && /^data:image\/(png|jpeg|webp);base64,/.test(prefs.foto)
    ? prefs.foto
    : '';
  const localas = leerLista(CLAVE_FAVORITOS);
  const unidas = unirListas(localas, remotas);
  if (JSON.stringify(localas) !== JSON.stringify(unidas)) {
    guardarLista(CLAVE_FAVORITOS, unidas);
    avisarFavoritos();
  }
  if (JSON.stringify(remotas) !== JSON.stringify(unidas)) {
    try {
      await account.updatePrefs({ prefs: { ...(prefs && typeof prefs === 'object' ? prefs : {}), favoritos: unidas } });
    } catch {
      // se reintentará en el próximo cambio
    }
  }
  guardarPerfilCache(quien);
  return { usuario: quien, favoritos: unidas };
}

/** Manda la lista local de favoritos a la cuenta (cola para no pisar cambios). */
export function sincronizarFavoritos() {
  if (!conSesionMarcada()) return Promise.resolve(false);
  const tarea = async () => {
    try {
      const account = await obtenerCuenta();
      let prefs = {};
      try {
        prefs = await account.getPrefs();
      } catch {
        prefs = {};
      }
      const favoritos = leerLista(CLAVE_FAVORITOS);
      await account.updatePrefs({ prefs: { ...(prefs && typeof prefs === 'object' ? prefs : {}), favoritos } });
      return true;
    } catch {
      return false;
    }
  };
  colaFavoritos = colaFavoritos.then(tarea, tarea);
  return colaFavoritos;
}

function limpiarEstadoLocal() {
  marcarSesion(false);
  vaciarFavoritos();
  vaciarComparar();
  guardarDestino('');
  try {
    localStorage.removeItem(CLAVE_PERFIL);
  } catch {
    // sin almacenamiento local
  }
  usuarioActual = null;
  fotoPerfil = '';
}

/** Descarga la foto de perfil guardada en la cuenta (o cadena vacía). */
export async function leerFotoPerfil() {
  if (!conSesionMarcada()) {
    fotoPerfil = '';
    return '';
  }
  try {
    const account = await obtenerCuenta();
    const prefs = await account.getPrefs();
    fotoPerfil = typeof prefs?.foto === 'string' && /^data:image\/(png|jpeg|webp);base64,/.test(prefs.foto)
      ? prefs.foto
      : '';
  } catch {
    // se conserva la última foto conocida
  }
  return fotoPerfil;
}

/** Cambia el nombre visible de la cuenta. */
export async function cambiarNombre(nombre) {
  const nuevo = String(nombre || '').trim().replace(/\s+/g, ' ');
  if (nuevo.length < 2 || nuevo.length > 80) {
    throw new Error('El nombre debe tener entre 2 y 80 caracteres.');
  }
  const account = await obtenerCuenta();
  try {
    const usuario = await account.updateName({ name: nuevo });
    usuarioActual = usuario;
    guardarPerfilCache(usuario);
    return usuarioDeSesion(usuario);
  } catch {
    throw new Error('No se pudo guardar el nombre. Inténtalo de nuevo.');
  }
}

/** Guarda o quita la foto de perfil (data URL pequeña, máximo 160×160). */
export async function guardarFotoPerfil(dataUrl) {
  const foto = String(dataUrl || '');
  if (foto && (!/^data:image\/(png|jpeg|webp);base64,/.test(foto) || foto.length > 60000)) {
    throw new Error('La foto no es válida o es demasiado grande.');
  }
  const account = await obtenerCuenta();
  let prefs = {};
  try {
    prefs = await account.getPrefs();
  } catch {
    prefs = {};
  }
  try {
    await account.updatePrefs({ prefs: { ...(prefs && typeof prefs === 'object' ? prefs : {}), foto } });
  } catch {
    throw new Error('No se pudo guardar la foto. Inténtalo de nuevo.');
  }
  fotoPerfil = foto;
  if (usuarioActual) guardarPerfilCache(usuarioActual);
  return foto;
}

/** Cierra la sesión de Appwrite y borra favoritos y comparación locales. */
export async function cerrarSesion() {
  let aviso = '';
  if (conSesionMarcada()) {
    try {
      const account = await obtenerCuenta();
      await account.deleteSession({ sessionId: 'current' });
    } catch (error) {
      if (!esErrorDeSesion(error)) aviso = 'No se pudo avisar al servidor, pero se cerró la sesión en este dispositivo.';
    }
  }
  limpiarEstadoLocal();
  return { ok: true, aviso };
}

/** Elimina la cuenta autenticada mediante la Function de Appwrite. */
export async function eliminarCuenta() {
  const account = await obtenerCuenta();
  const actual = await account.get();
  if (!actual?.$id) throw new Error('No hay una sesión activa.');
  const funcs = await obtenerFunciones();
  const functionId = APPWRITE.funcionBorrarCuenta || 'borrar-cuenta';
  const ejecucion = await funcs.createExecution({
    functionId,
    method: 'DELETE',
    xpath: '/',
    body: JSON.stringify({})
  });
  const estado = Number(ejecucion?.responseStatusCode || 0);
  let datos = null;
  try {
    datos = JSON.parse(ejecucion?.responseBody || '{}');
  } catch {
    datos = null;
  }
  if (estado < 200 || estado >= 300 || ejecucion?.status === 'failed') {
    throw new Error(datos?.error || 'No se pudo eliminar la cuenta. Inténtalo de nuevo más tarde.');
  }
  limpiarEstadoLocal();
  return { ok: true };
}

/** Ejecuta una Function de Appwrite con la sesión actual del navegador. */
export async function ejecutarFuncion(functionId, { method = 'GET', xpath = '/', body = '', limiteMs = 15000 } = {}) {
  const funcs = await obtenerFunciones();
  const ejecucion = funcs.createExecution({
    functionId,
    method,
    xpath,
    body: body ?? '',
    async: false
  });
  // Si el servidor no responde, el botón no puede quedarse bloqueado para siempre.
  ejecucion.catch(() => {});
  let temporizador;
  const limite = new Promise((_, rechazar) => {
    temporizador = setTimeout(() => rechazar(new Error('La función tardó demasiado en responder.')), limiteMs);
  });
  try {
    return await Promise.race([ejecucion, limite]);
  } finally {
    clearTimeout(temporizador);
  }
}

/** Emite un aviso para que las páginas abiertas refresquen favoritos. */
export function avisarFavoritos() {
  if (typeof document === 'undefined') return;
  document.dispatchEvent(new CustomEvent(EVENTO_FAVORITOS));
}

function crear(etiqueta, clase, texto) {
  const el = document.createElement(etiqueta);
  if (clase) el.className = clase;
  if (texto !== undefined) el.textContent = texto;
  return el;
}

const ICONOS = {
  usuario: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/></svg>',
  corazon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/></svg>',
  ajustes: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M4 21v-7M4 10V3M12 21v-9M12 8V3M20 21v-5M20 12V3"/><path d="M1 14h6M9 8h6M17 16h6"/></svg>',
  panel: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M3 21h18"/><path d="M5 21V7l7-4 7 4v14"/><path d="M9 21v-6h6v6"/></svg>',
  salir: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><path d="m16 17 5-5-5-5"/><path d="M21 12H9"/></svg>'
};

function iconoNav(nombre) {
  const caja = crear('span', 'cuenta-nav__icono');
  caja.setAttribute('aria-hidden', 'true');
  caja.innerHTML = ICONOS[nombre] || '';
  return caja;
}

function nombreCorto(usuario) {
  const nombre = usuario?.nombre || usuario?.email || 'Cuenta';
  return String(nombre).split('@')[0] || 'Cuenta';
}

function actualizarMenu() {
  try {
    document.documentElement.classList.toggle('cuenta-con-sesion', Boolean(usuarioActual));
  } catch {
    // sin documento
  }
  const caja = document.querySelector('.cuenta-nav');
  if (!caja) return;
  const usuario = usuarioActual ? usuarioDeSesion(usuarioActual) : null;
  caja.replaceChildren();

  if (!usuario) {
    const enlace = crear('a', 'cuenta-nav__entrar');
    enlace.href = `${URL_CUENTA}?entrar=1`;
    enlace.append(iconoNav('usuario'), crear('span', '', 'Iniciar sesión'));
    caja.append(enlace);
    return;
  }

  const boton = crear('button', 'cuenta-nav__boton');
  boton.type = 'button';
  boton.setAttribute('aria-expanded', 'false');
  boton.setAttribute('aria-haspopup', 'true');
  boton.setAttribute('aria-controls', 'menu-cuenta');
  boton.setAttribute('aria-label', `Menú de cuenta de ${usuario.email || 'invitado'}`);
  let avatar;
  if (usuario.foto) {
    avatar = crear('img', 'cuenta-nav__foto');
    avatar.src = usuario.foto;
    avatar.alt = '';
    avatar.width = 28;
    avatar.height = 28;
  } else {
    avatar = crear('span', 'cuenta-nav__inicial', nombreCorto(usuario).slice(0, 1).toUpperCase());
  }
  avatar.setAttribute('aria-hidden', 'true');
  const texto = crear('span', 'cuenta-nav__nombre', nombreCorto(usuario));
  const flecha = crear('span', 'cuenta-nav__flecha');
  flecha.setAttribute('aria-hidden', 'true');
  flecha.innerHTML = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="m6 9 6 6 6-6"/></svg>';
  boton.append(avatar, texto, flecha);
  boton.title = usuario.email || 'Mi cuenta';
  caja.append(boton);

  const menu = crear('ul', 'cuenta-nav__menu');
  menu.id = 'menu-cuenta';
  menu.hidden = true;

  const itemFavoritos = crear('li');
  const favoritos = crear('a');
  favoritos.href = URL_FAVORITOS;
  favoritos.append(iconoNav('corazon'), crear('span', '', `Favoritos (${leerLista(CLAVE_FAVORITOS).length})`));
  itemFavoritos.append(favoritos);
  menu.append(itemFavoritos);

  const itemConfig = crear('li');
  const config = crear('a');
  config.href = URL_CUENTA;
  config.append(iconoNav('ajustes'), crear('span', '', 'Configuración'));
  itemConfig.append(config);
  menu.append(itemConfig);

  if (usuario.admin) {
    const itemPanel = crear('li');
    const panel = crear('a');
    panel.href = URL_PANEL;
    panel.append(iconoNav('panel'), crear('span', '', 'Panel de propiedades'));
    itemPanel.append(panel);
    menu.append(itemPanel);
  }

  const itemSalir = crear('li');
  const salir = crear('button', 'cuenta-nav__salir');
  salir.type = 'button';
  salir.append(iconoNav('salir'), crear('span', '', 'Salir'));
  salir.addEventListener('click', async () => {
    salir.disabled = true;
    await cerrarSesion();
    location.reload();
  });
  itemSalir.append(salir);
  menu.append(itemSalir);
  caja.append(menu);

  const cerrar = () => {
    menu.hidden = true;
    boton.setAttribute('aria-expanded', 'false');
  };
  const abrir = (valor) => {
    menu.hidden = !valor;
    boton.setAttribute('aria-expanded', String(valor));
  };
  boton.addEventListener('click', (evento) => {
    evento.stopPropagation();
    abrir(menu.hidden);
  });
  document.addEventListener('click', (evento) => {
    if (!caja.contains(evento.target)) cerrar();
  });
  document.addEventListener('keydown', (evento) => {
    if (evento.key === 'Escape' && !menu.hidden) {
      cerrar();
      boton.focus();
    }
  });
  menu.addEventListener('click', (evento) => {
    if (evento.target.closest('a')) cerrar();
  });
}

function montarMenu() {
  const nav = document.querySelector('.cabecera-nav');
  if (!nav) return false;
  if (!nav.querySelector('.cuenta-nav')) {
    const caja = crear('div', 'cuenta-nav');
    nav.append(caja);
  }
  return true;
}

function campo(id) {
  return document.getElementById(id);
}

function mostrarAviso(texto, tipo = 'info') {
  const caja = campo('cuenta-aviso');
  if (!caja) return;
  caja.textContent = texto || '';
  caja.dataset.tipo = tipo;
  caja.hidden = !texto;
}

function activarPestana(nombre) {
  const crear = nombre === 'crear';
  const tabEntrar = campo('tab-entrar');
  const tabCrear = campo('tab-crear');
  const panelEntrar = campo('panel-entrar');
  const panelCrear = campo('panel-crear');
  if (tabEntrar) {
    tabEntrar.setAttribute('aria-selected', String(!crear));
    tabEntrar.tabIndex = crear ? -1 : 0;
  }
  if (tabCrear) {
    tabCrear.setAttribute('aria-selected', String(crear));
    tabCrear.tabIndex = crear ? 0 : -1;
  }
  if (panelEntrar) panelEntrar.hidden = crear;
  if (panelCrear) panelCrear.hidden = !crear;
}

function mostrarVistaCuenta(vista) {
  const principal = document.querySelector('main.acceso');
  if (principal) principal.classList.toggle('acceso--sesion', vista === 'sesion');
  const vistas = [
    ['invitado', 'cuenta-invitado'],
    ['enviado', 'cuenta-enviado'],
    ['recuperacion', 'cuenta-recuperacion'],
    ['sesion', 'cuenta-sesion']
  ];
  for (const [clave, id] of vistas) {
    const bloque = campo(id);
    if (bloque) bloque.hidden = clave !== vista;
  }
}

function mostrarAccesoNormal() {
  const pestanas = document.querySelector('#cuenta-invitado .cuenta__pestanas');
  if (pestanas) pestanas.hidden = false;
  const recuperar = campo('form-recuperar');
  if (recuperar) recuperar.hidden = true;
  const enviado = campo('recuperar-enviado');
  if (enviado) enviado.hidden = true;
  activarPestana('entrar');
}

function mostrarSolicitudRecuperacion() {
  const pestanas = document.querySelector('#cuenta-invitado .cuenta__pestanas');
  if (pestanas) pestanas.hidden = true;
  const panelEntrar = campo('panel-entrar');
  if (panelEntrar) panelEntrar.hidden = true;
  const panelCrear = campo('panel-crear');
  if (panelCrear) panelCrear.hidden = true;
  const recuperar = campo('form-recuperar');
  if (recuperar) recuperar.hidden = false;
  const enviado = campo('recuperar-enviado');
  if (enviado) enviado.hidden = true;
  const emailRecuperar = campo('email-recuperar');
  if (emailRecuperar) {
    emailRecuperar.value = campo('email')?.value || '';
    emailRecuperar.focus();
  }
}

function prepararVerClaves(raiz) {
  if (!raiz) return;
  for (const boton of raiz.querySelectorAll('.cuenta__ver')) {
    boton.addEventListener('click', () => {
      const input = campo(boton.dataset.objetivo || '');
      if (!input) return;
      const mostrar = input.type === 'password';
      input.type = mostrar ? 'text' : 'password';
      boton.setAttribute('aria-pressed', String(mostrar));
      boton.setAttribute('aria-label', mostrar ? 'Ocultar contraseña' : 'Mostrar contraseña');
      input.focus({ preventScroll: true });
    });
  }
}

function prepararPestanas() {
  const tabEntrar = campo('tab-entrar');
  const tabCrear = campo('tab-crear');
  if (!tabEntrar || !tabCrear) return;
  tabEntrar.addEventListener('click', () => {
    mostrarAviso('', 'info');
    activarPestana('entrar');
  });
  tabCrear.addEventListener('click', () => {
    mostrarAviso('', 'info');
    activarPestana('crear');
  });
  const lista = tabEntrar.closest('[role="tablist"]');
  if (!lista) return;
  lista.addEventListener('keydown', (evento) => {
    if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(evento.key)) return;
    evento.preventDefault();
    const actual = tabEntrar.getAttribute('aria-selected') === 'true' ? 'entrar' : 'crear';
    let destino = actual;
    if (evento.key === 'Home') destino = 'entrar';
    else if (evento.key === 'End') destino = 'crear';
    else if (evento.key === 'ArrowLeft') destino = actual === 'crear' ? 'entrar' : 'crear';
    else if (evento.key === 'ArrowRight') destino = actual === 'entrar' ? 'crear' : 'entrar';
    mostrarAviso('', 'info');
    activarPestana(destino);
    campo(destino === 'crear' ? 'tab-crear' : 'tab-entrar')?.focus();
  });
}

function pintarPaginaCuenta(usuario) {
  const invitado = campo('cuenta-invitado');
  const enviado = campo('cuenta-enviado');
  const sesion = campo('cuenta-sesion');
  if (!invitado || !enviado || !sesion) return;
  const norm = usuario ? usuarioDeSesion(usuario) : null;
  mostrarVistaCuenta(norm ? 'sesion' : 'invitado');
  if (!norm) {
    actualizarMenu();
    return;
  }
  const email = campo('cuenta-email');
  if (email) email.textContent = norm.email || '(sin correo)';
  pintarPerfil(norm);
  const cuentaFavoritos = campo('cuenta-favoritos');
  if (cuentaFavoritos) {
    const total = leerLista(CLAVE_FAVORITOS).length;
    cuentaFavoritos.textContent = total === 0
      ? 'Todavía no tienes favoritos guardados.'
      : `Tienes ${total} ${total === 1 ? 'favorito guardado' : 'favoritos guardados'}.`;
  }
  const panel = campo('cuenta-panel');
  if (panel) panel.hidden = !norm.admin;
  const avisoPanel = campo('cuenta-sin-panel');
  if (avisoPanel) avisoPanel.hidden = !(leerDestino() === 'panel' && !norm.admin);
  const campoActual = campo('cuenta-campo-actual');
  if (campoActual) campoActual.hidden = !norm.tieneContrasena;
  const notaClave = campo('cuenta-clave-nota');
  if (notaClave) notaClave.hidden = norm.tieneContrasena;
  actualizarMenu();
}

/** Pinta el bloque de perfil: avatar, nombre y botón de quitar foto. */
function pintarPerfil(norm) {
  const nombre = norm?.nombre || norm?.email || 'Cuenta';
  const actual = campo('perfil-nombre-actual');
  if (actual) actual.textContent = nombre;
  const entrada = campo('perfil-nombre');
  if (entrada && document.activeElement !== entrada) entrada.value = norm?.nombre || '';
  const img = campo('perfil-avatar-img');
  const inicial = campo('perfil-avatar-inicial');
  const foto = norm?.foto || '';
  if (img) {
    if (foto) {
      img.src = foto;
      img.hidden = false;
    } else {
      img.removeAttribute('src');
      img.hidden = true;
    }
  }
  if (inicial) {
    inicial.textContent = String(nombre).trim().slice(0, 1).toUpperCase() || 'C';
    inicial.hidden = Boolean(foto);
  }
  const quitar = campo('perfil-quitar-foto');
  if (quitar) quitar.hidden = !foto;
}

/** Reduce una imagen a 160×160 JPEG para guardarla en las preferencias. */
function reducirFoto(archivo) {
  return new Promise((resolver, rechazar) => {
    if (!archivo || !/^image\/(png|jpeg|webp)$/.test(archivo.type)) {
      rechazar(new Error('Elige una imagen PNG, JPG o WebP.'));
      return;
    }
    const lector = new FileReader();
    lector.onerror = () => rechazar(new Error('No se pudo leer la imagen.'));
    lector.onload = () => {
      const imagen = new Image();
      imagen.onerror = () => rechazar(new Error('La imagen no es válida.'));
      imagen.onload = () => {
        const lado = 160;
        const lienzo = document.createElement('canvas');
        lienzo.width = lado;
        lienzo.height = lado;
        const ctx = lienzo.getContext('2d');
        if (!ctx) {
          rechazar(new Error('No se pudo preparar la imagen.'));
          return;
        }
        const escala = Math.max(lado / imagen.width, lado / imagen.height);
        const ancho = imagen.width * escala;
        const alto = imagen.height * escala;
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, lado, lado);
        ctx.drawImage(imagen, (lado - ancho) / 2, (lado - alto) / 2, ancho, alto);
        resolver(lienzo.toDataURL('image/jpeg', 0.82));
      };
      imagen.src = String(lector.result || '');
    };
    lector.readAsDataURL(archivo);
  });
}

async function iniciarPaginaCuenta() {
  const raiz = campo('cuenta');
  if (!raiz) return;
  const params = new URLSearchParams(location.search);
  const entrada = params.get('entrar') === '1';
  const destino = params.get('destino') || '';
  if (destino === 'panel') guardarDestino('panel');
  const enlace = leerEnlaceCuenta(location.search);

  prepararVerClaves(raiz);
  prepararPestanas();

  if (enlace.tipo === 'recuperacion') {
    mostrarVistaCuenta('recuperacion');
    if (!enlace.valido) {
      mostrarAccesoNormal();
      pintarPaginaCuenta(null);
      limpiarUrlMagica();
      mostrarAviso('El enlace de recuperación no es válido o ya caducó. Pide uno nuevo.', 'error');
      return;
    }
    const formRecuperacion = campo('form-recuperacion');
    formRecuperacion?.addEventListener('submit', async (evento) => {
      evento.preventDefault();
      mostrarAviso('', 'info');
      const boton = campo('btn-guardar-recuperacion');
      if (boton) boton.disabled = true;
      try {
        await restablecerContrasena(
          enlace.userId,
          enlace.secret,
          campo('recuperar-clave')?.value || '',
          campo('recuperar-clave-repetir')?.value || ''
        );
        limpiarUrlMagica();
        mostrarVistaCuenta('invitado');
        mostrarAccesoNormal();
        mostrarAviso('Contraseña actualizada. Inicia sesión con tu nueva contraseña.', 'ok');
        campo('email')?.focus();
      } catch (error) {
        mostrarAviso(error.message || 'No se pudo guardar la contraseña.', 'error');
      } finally {
        if (boton) boton.disabled = false;
      }
    });
    campo('btn-recuperacion-cancelar')?.addEventListener('click', () => {
      limpiarUrlMagica();
      mostrarVistaCuenta('invitado');
      mostrarAccesoNormal();
      mostrarAviso('', 'info');
    });
    return;
  }

  const terminarAcceso = (usuario, { aviso = '' } = {}) => {
    pintarPaginaCuenta(usuario);
    if (aviso) mostrarAviso(aviso, 'ok');
    if (usuario && leerDestino() === 'panel' && esAdmin(usuario)) {
      guardarDestino('');
      location.replace(URL_PANEL);
      return true;
    }
    if (usuario && leerDestino() === 'panel' && !esAdmin(usuario)) {
      mostrarAviso('Esta cuenta no tiene acceso al panel. Puedes seguir usando tus favoritos o entrar con la cuenta de administración.', 'error');
    }
    return false;
  };

  campo('form-entrar')?.addEventListener('submit', async (evento) => {
    evento.preventDefault();
    mostrarAviso('', 'info');
    const boton = campo('btn-entrar');
    if (boton) boton.disabled = true;
    try {
      const usuario = await iniciarSesion(campo('email')?.value || '', campo('clave')?.value || '');
      terminarAcceso(usuario);
    } catch (error) {
      mostrarAviso(error.message || 'No se pudo iniciar sesión.', 'error');
    } finally {
      if (boton) boton.disabled = false;
    }
  });

  const entradaClaveCrear = campo('clave-crear');
  const medidorClave = campo('medidor-clave');
  const textoMedidorClave = campo('medidor-clave-texto');
  const pintarMedidorClave = () => {
    if (!medidorClave) return;
    const { nivel, texto } = evaluarFortalezaClave(entradaClaveCrear?.value || '');
    medidorClave.dataset.nivel = String(nivel);
    if (textoMedidorClave) textoMedidorClave.textContent = texto;
  };
  entradaClaveCrear?.addEventListener('input', pintarMedidorClave);
  pintarMedidorClave();

  campo('form-crear')?.addEventListener('submit', async (evento) => {
    evento.preventDefault();
    mostrarAviso('', 'info');
    const correo = campo('email-crear')?.value || '';
    const boton = campo('btn-crear');
    if (boton) boton.disabled = true;
    try {
      const usuario = await crearCuenta(correo, campo('clave-crear')?.value || '', campo('clave-crear-repetir')?.value || '');
      terminarAcceso(usuario);
    } catch (error) {
      if (error.codigo === 'existe') {
        activarPestana('entrar');
        const email = campo('email');
        if (email) email.value = correo.trim();
        mostrarAviso(error.message, 'error');
        campo('clave')?.focus();
      } else {
        mostrarAviso(error.message || 'No se pudo crear la cuenta.', 'error');
      }
    } finally {
      if (boton) boton.disabled = false;
    }
  });

  campo('btn-olvido')?.addEventListener('click', () => {
    mostrarAviso('', 'info');
    mostrarSolicitudRecuperacion();
  });

  campo('form-recuperar')?.addEventListener('submit', async (evento) => {
    evento.preventDefault();
    mostrarAviso('', 'info');
    const boton = campo('btn-recuperar');
    if (boton) boton.disabled = true;
    try {
      await solicitarRecuperacion(campo('email-recuperar')?.value || '');
      const form = campo('form-recuperar');
      if (form) form.hidden = true;
      const enviado = campo('recuperar-enviado');
      if (enviado) enviado.hidden = false;
    } catch (error) {
      mostrarAviso(error.message || 'No se pudo enviar el enlace.', 'error');
    } finally {
      if (boton) boton.disabled = false;
    }
  });

  const volverAlLogin = () => {
    mostrarAviso('', 'info');
    mostrarVistaCuenta('invitado');
    mostrarAccesoNormal();
    campo('email')?.focus();
  };
  campo('btn-volver-entrar')?.addEventListener('click', volverAlLogin);
  campo('btn-recuperar-volver')?.addEventListener('click', volverAlLogin);
  campo('btn-otro-correo')?.addEventListener('click', volverAlLogin);

  campo('btn-enlace-magico')?.addEventListener('click', async () => {
    mostrarAviso('', 'info');
    const correo = campo('email')?.value?.trim() || '';
    if (!correo) {
      mostrarAviso('Escribe tu correo y pulsa «Entrar con enlace al correo».', 'error');
      campo('email')?.focus();
      return;
    }
    const boton = campo('btn-enlace-magico');
    if (boton) boton.disabled = true;
    try {
      await enviarEnlaceMagico(correo, {
        url: destino === 'panel'
          ? `${location.origin}${location.pathname}?destino=panel`
          : undefined
      });
      mostrarVistaCuenta('enviado');
      const destinoCorreo = campo('cuenta-correo-enviado');
      if (destinoCorreo) destinoCorreo.textContent = correo;
    } catch (error) {
      mostrarAviso(error.message || 'No se pudo enviar el enlace.', 'error');
    } finally {
      if (boton) boton.disabled = false;
    }
  });

  campo('cuenta-borrar-favoritos')?.addEventListener('click', async () => {
    vaciarFavoritos();
    avisarFavoritos();
    if (usuarioActual) await sincronizarFavoritos();
    pintarPaginaCuenta(usuarioActual);
    mostrarAviso('Favoritos borrados de este dispositivo y de tu cuenta.', 'ok');
  });

  campo('cuenta-salir')?.addEventListener('click', async () => {
    await cerrarSesion();
    location.replace(`${URL_CUENTA}?salir=1`);
  });

  campo('cuenta-eliminar')?.addEventListener('click', async () => {
    if (!confirm('¿Eliminar tu cuenta y todos tus favoritos? Esta acción no se puede deshacer.')) return;
    const boton = campo('cuenta-eliminar');
    if (boton) boton.disabled = true;
    try {
      await eliminarCuenta();
      usuarioActual = null;
      mostrarVistaCuenta('invitado');
      mostrarAccesoNormal();
      pintarPaginaCuenta(null);
      mostrarAviso('Tu cuenta y tus favoritos se eliminaron.', 'ok');
    } catch (error) {
      mostrarAviso(error.message || 'No se pudo eliminar la cuenta.', 'error');
    } finally {
      if (boton) boton.disabled = false;
    }
  });

  campo('form-perfil-nombre')?.addEventListener('submit', async (evento) => {
    evento.preventDefault();
    mostrarAviso('', 'info');
    const boton = campo('btn-guardar-nombre');
    if (boton) boton.disabled = true;
    try {
      const norm = await cambiarNombre(campo('perfil-nombre')?.value || '');
      pintarPaginaCuenta(norm);
      if (usuarioActual) usuarioActual = { ...usuarioActual, name: norm.nombre };
      mostrarAviso('Nombre guardado.', 'ok');
    } catch (error) {
      mostrarAviso(error.message || 'No se pudo guardar el nombre.', 'error');
    } finally {
      if (boton) boton.disabled = false;
    }
  });

  campo('perfil-foto')?.addEventListener('change', async (evento) => {
    const archivo = evento.target.files && evento.target.files[0];
    if (!archivo) return;
    mostrarAviso('', 'info');
    try {
      const reducida = await reducirFoto(archivo);
      await guardarFotoPerfil(reducida);
      pintarPaginaCuenta(usuarioActual);
      mostrarAviso('Foto de perfil guardada.', 'ok');
    } catch (error) {
      mostrarAviso(error.message || 'No se pudo guardar la foto.', 'error');
    } finally {
      if (evento.target) evento.target.value = '';
    }
  });

  campo('perfil-quitar-foto')?.addEventListener('click', async () => {
    mostrarAviso('', 'info');
    try {
      await guardarFotoPerfil('');
      pintarPaginaCuenta(usuarioActual);
      mostrarAviso('Foto de perfil quitada.', 'ok');
    } catch (error) {
      mostrarAviso(error.message || 'No se pudo quitar la foto.', 'error');
    }
  });

  campo('form-clave')?.addEventListener('submit', async (evento) => {
    evento.preventDefault();
    mostrarAviso('', 'info');
    const boton = campo('btn-cambiar-clave');
    if (boton) boton.disabled = true;
    try {
      const fresco = await cambiarContrasena(
        campo('clave-actual')?.value || '',
        campo('clave-nueva')?.value || '',
        campo('clave-nueva-repetir')?.value || '',
        usuarioActual
      );
      campo('form-clave')?.reset();
      pintarPaginaCuenta(fresco);
      mostrarAviso('Contraseña guardada. Ya puedes entrar con ella.', 'ok');
    } catch (error) {
      mostrarAviso(error.message || 'No se pudo guardar la contraseña.', 'error');
    } finally {
      if (boton) boton.disabled = false;
    }
  });

  let usuario = null;
  try {
    if (enlace.tipo === 'magico') {
      mostrarAviso('Comprobando el enlace de acceso…', 'info');
      usuario = await procesarEnlaceMagico();
    }
  } catch (error) {
    mostrarAviso(error.message || 'El enlace no es válido o ya caducó.', 'error');
  }

  if (!usuario) usuario = await sesionActual();
  if (usuario) {
    try {
      await sincronizarAlIniciar(usuario);
    } catch {
      // se muestra la sesión aunque falle la lectura de preferencias
    }
    if (enlace.tipo === 'magico') {
      mostrarAviso('Acceso hecho. Ya puedes ver tus favoritos.', 'ok');
    }
  }
  pintarPaginaCuenta(usuario);

  if (usuario && leerDestino() === 'panel' && esAdmin(usuario)) {
    guardarDestino('');
    location.replace(URL_PANEL);
    return;
  }
  if (usuario && leerDestino() === 'panel' && !esAdmin(usuario)) {
    mostrarAviso('Esta cuenta no tiene acceso al panel. Puedes seguir usando tus favoritos o entrar con la cuenta de administración.', 'error');
  }
  if (!usuario && entrada && campo('email')) campo('email').focus();

  if (params.get('salir') === '1' && !usuario) {
    mostrarAccesoNormal();
    mostrarAviso('Sesión cerrada. Puedes volver a entrar cuando quieras.', 'ok');
  }
  if (!usuario && enlace.tipo === '') mostrarAccesoNormal();
}

function refrescarMenuPorAlmacen() {
  actualizarMenu();
  const pagina = campo('cuenta');
  if (pagina) {
    const total = leerLista(CLAVE_FAVORITOS).length;
    const caja = campo('cuenta-favoritos');
    if (caja) {
      caja.textContent = total === 0
        ? 'Todavía no tienes favoritos guardados.'
        : `Tienes ${total} ${total === 1 ? 'favorito guardado' : 'favoritos guardados'}.`;
    }
  }
}

/** Punto de entrada desde nav.mjs: monta el menú y, si existe, la página de cuenta. */
export async function iniciarCuenta() {
  montarMenu();
  if (typeof document !== 'undefined') {
    document.addEventListener(EVENTO_FAVORITOS, refrescarMenuPorAlmacen);
    document.addEventListener(EVENTO_CUENTA, async () => {
      usuarioActual = await sesionActual({ forzar: true });
      actualizarMenu();
    });
    window.addEventListener('storage', (evento) => {
      if (!evento.key || evento.key === CLAVE_FAVORITOS || evento.key === CLAVE_COMPARAR || evento.key === CLAVE_SESION) {
        refrescarMenuPorAlmacen();
      }
    });
  }
  const pagina = campo('cuenta-invitado') || campo('cuenta-sesion');
  if (pagina) {
    await iniciarPaginaCuenta();
  } else {
    // Pintar la barra al instante con el último perfil conocido, sin esperar a la red.
    if (hayPistaSesion()) {
      const pista = perfilCache();
      if (pista) {
        usuarioActual = pista;
        fotoPerfil = fotoCache();
        actualizarMenu();
      }
    } else {
      // Sin sesión guardada se pinta el enlace de entrada de inmediato.
      actualizarMenu();
    }
    usuarioActual = await sesionActual();
    actualizarMenu();
    if (usuarioActual) {
      try {
        await sincronizarAlIniciar(usuarioActual);
      } catch {
        // sin conexión se conservan los favoritos locales
      }
    }
    actualizarMenu();
  }
}

