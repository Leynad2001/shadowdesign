// Contador de visitas por inmueble.
// Usa Abacus (https://abacus.jasoncameron.dev), un contador público gratuito
// que no pide cuenta ni clave. Si no responde, el sitio sigue funcionando y
// simplemente no se muestra el número.
import { idPublico } from './formato.mjs';

const BASE = 'https://abacus.jasoncameron.dev';
const ESPACIO = 'casaalavista';
const CACHE = 'sd_visitas_cache';
const COMO_MUCHO = 10 * 60 * 1000;

export function claveDe(ref) {
  const limpia = idPublico(ref)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return limpia ? `id-${limpia}` : '';
}

function leerCache() {
  try {
    return JSON.parse(sessionStorage.getItem(CACHE) || '{}') || {};
  } catch {
    return {};
  }
}

function guardarCache(datos) {
  try {
    sessionStorage.setItem(CACHE, JSON.stringify(datos));
  } catch {
    // sin almacenamiento: se sigue pidiendo a la red
  }
}

async function pedir(ruta) {
  if (typeof fetch !== 'function') return null;
  const opciones = { headers: { accept: 'application/json' } };
  if (typeof AbortSignal !== 'undefined' && AbortSignal.timeout) {
    opciones.signal = AbortSignal.timeout(4000);
  }
  try {
    const respuesta = await fetch(`${BASE}${ruta}`, opciones);
    if (!respuesta.ok) return null;
    const datos = await respuesta.json();
    const valor = Number(datos && datos.value);
    return Number.isFinite(valor) ? valor : null;
  } catch {
    return null;
  }
}

/** Cuenta una visita de esta sesión (una sola vez por inmueble y pestaña). */
export async function sumarVisita(ref) {
  const clave = claveDe(ref);
  if (!clave) return null;
  const marca = `sd_visita_${clave}`;
  try {
    if (sessionStorage.getItem(marca)) {
      const cache = leerCache();
      return cache[ref] ?? null;
    }
  } catch {
    // sin sessionStorage se cuenta igual
  }
  const valor = await pedir(`/hit/${ESPACIO}/${clave}`);
  if (valor != null) {
    const cache = leerCache();
    cache[ref] = valor;
    cache.__t = Date.now();
    guardarCache(cache);
    try {
      sessionStorage.setItem(marca, '1');
    } catch {
      // nada
    }
  }
  return valor;
}

/** Lee los contadores que falten. Devuelve { [ref]: número | null }. */
export async function leerVisitas(refs = []) {
  const cache = leerCache();
  const fresco = Date.now() - Number(cache.__t || 0) < COMO_MUCHO;
  const resultado = {};
  const faltan = [];

  for (const ref of refs) {
    const guardado = cache[ref];
    if (fresco && Number.isFinite(guardado)) resultado[ref] = guardado;
    else faltan.push(ref);
  }

  if (faltan.length > 0) {
    const valores = await Promise.all(faltan.map((ref) => pedir(`/get/${ESPACIO}/${claveDe(ref)}`)));
    faltan.forEach((ref, i) => {
      resultado[ref] = valores[i];
      if (valores[i] != null) cache[ref] = valores[i];
    });
    cache.__t = Date.now();
    guardarCache(cache);
  }

  for (const ref of refs) {
    if (!(ref in resultado)) resultado[ref] = cache[ref] ?? null;
  }
  return resultado;
}

export function formatearVisitas(n) {
  const valor = Number(n);
  if (!Number.isFinite(valor)) return '';
  if (valor === 1) return '1 visita';
  return `${valor} visitas`;
}
