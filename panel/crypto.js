// Cifrado del panel: PBKDF2-SHA256 + AES-GCM 256.
// Funciona en el navegador y en Node 24 con globalThis.crypto.subtle.

export const ITER_DEFECTO = 310000;

const KDF = 'PBKDF2-SHA256';
const AAD_DATOS = 'sd-datos-v1';
const AAD_TOKEN = 'sd-token-v1';

const utf8 = (texto) => new TextEncoder().encode(texto);

function aBase64(bytes) {
  let binario = '';
  const paso = 0x8000;
  for (let i = 0; i < bytes.length; i += paso) {
    binario += String.fromCharCode(...bytes.subarray(i, i + paso));
  }
  return btoa(binario);
}

function deBase64(texto) {
  return Uint8Array.from(atob(texto), (c) => c.charCodeAt(0));
}

function aleatorio(n) {
  return crypto.getRandomValues(new Uint8Array(n));
}

function bytesDe(valor) {
  return typeof valor === 'string' ? deBase64(valor) : valor;
}

export function validarSobre(sobre) {
  if (!sobre || typeof sobre !== 'object' || Array.isArray(sobre)) {
    throw new Error('Sobre inválido: se esperaba un objeto');
  }
  if (sobre.v !== 1) {
    throw new Error('Sobre inválido: versión no soportada');
  }
  if (sobre.kdf !== KDF) {
    throw new Error('Sobre inválido: kdf no soportado');
  }
  if (!Number.isInteger(sobre.iter) || sobre.iter < 100000 || sobre.iter > 1000000) {
    throw new Error('Sobre inválido: iteraciones fuera de rango');
  }
  for (const clave of ['salt', 'iv', 'data']) {
    if (typeof sobre[clave] !== 'string' || sobre[clave].length === 0) {
      throw new Error(`Sobre inválido: falta ${clave}`);
    }
  }
  return true;
}

async function derivarClave(frase, sal, iter) {
  const base = await crypto.subtle.importKey('raw', utf8(frase), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', salt: sal, iterations: iter, hash: 'SHA-256' },
    base,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt'],
  );
}

export async function crearSobre(texto, frase, { iter = ITER_DEFECTO, aad = AAD_DATOS, salt, iv } = {}) {
  const sal = salt ? bytesDe(salt) : aleatorio(16);
  const ivBytes = iv ? bytesDe(iv) : aleatorio(12);
  const clave = await derivarClave(frase, sal, iter);
  const cifrado = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv: ivBytes, additionalData: utf8(aad) },
    clave,
    utf8(texto),
  );
  return {
    v: 1,
    kdf: KDF,
    iter,
    salt: aBase64(sal),
    iv: aBase64(ivBytes),
    data: aBase64(new Uint8Array(cifrado)),
  };
}

export async function abrirSobre(sobre, frase, { aad = AAD_DATOS } = {}) {
  validarSobre(sobre);
  try {
    const clave = await derivarClave(frase, deBase64(sobre.salt), sobre.iter);
    const plano = await crypto.subtle.decrypt(
      { name: 'AES-GCM', iv: deBase64(sobre.iv), additionalData: utf8(aad) },
      clave,
      deBase64(sobre.data),
    );
    return new TextDecoder().decode(plano);
  } catch {
    throw new Error('No se pudo descifrar: frase incorrecta o archivo dañado');
  }
}

export function cifrarToken(token, frase) {
  return crearSobre(token, frase, { aad: AAD_TOKEN });
}

export function descifrarToken(sobre, frase) {
  return abrirSobre(sobre, frase, { aad: AAD_TOKEN });
}
