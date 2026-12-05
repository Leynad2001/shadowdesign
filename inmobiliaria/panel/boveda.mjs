// Bóveda del panel: deriva claves con PBKDF2, cifra con AES-GCM y verifica la
// contraseña. Usa solo WebCrypto (globalThis.crypto.subtle), así corre igual en
// el navegador y en Node. No importa módulos de Node.

const ITERACIONES = 150000;
const BYTES_SALT = 16;
const BYTES_IV = 12;
const BYTES_HASH = 32;

function aBase64(bytes) {
  const arreglo = new Uint8Array(bytes);
  let binario = '';
  for (let i = 0; i < arreglo.length; i += 1) {
    binario += String.fromCharCode(arreglo[i]);
  }
  return globalThis.btoa(binario);
}

function deBase64(texto) {
  const binario = globalThis.atob(texto);
  const arreglo = new Uint8Array(binario.length);
  for (let i = 0; i < binario.length; i += 1) {
    arreglo[i] = binario.charCodeAt(i);
  }
  return arreglo;
}

async function importarFrase(frase) {
  return globalThis.crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(frase),
    'PBKDF2',
    false,
    ['deriveKey', 'deriveBits']
  );
}

/** Genera un salt nuevo de 16 bytes en base64. */
export function nuevoSalt() {
  return aBase64(globalThis.crypto.getRandomValues(new Uint8Array(BYTES_SALT)));
}

/** Deriva una clave AES-GCM de 256 bits a partir de una frase y su salt. */
export async function derivarClave(frase, saltB64) {
  const base = await importarFrase(frase);
  return globalThis.crypto.subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt: deBase64(saltB64),
      iterations: ITERACIONES,
      hash: 'SHA-256'
    },
    base,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );
}

/** Cifra un texto y devuelve `{ iv, datos }` en base64. */
export async function cifrar(texto, clave) {
  const iv = globalThis.crypto.getRandomValues(new Uint8Array(BYTES_IV));
  const cifrado = await globalThis.crypto.subtle.encrypt(
    { name: 'AES-GCM', iv },
    clave,
    new TextEncoder().encode(texto)
  );
  return { iv: aBase64(iv), datos: aBase64(cifrado) };
}

/** Descifra un paquete `{ iv, datos }`; falla si la clave no es la correcta. */
export async function descifrar(paquete, clave) {
  const plano = await globalThis.crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: deBase64(paquete.iv) },
    clave,
    deBase64(paquete.datos)
  );
  return new TextDecoder().decode(plano);
}

/** Deriva 32 bytes de la contraseña y los devuelve en base64. */
export async function hashContrasena(contrasena, saltB64) {
  const base = await importarFrase(contrasena);
  const bits = await globalThis.crypto.subtle.deriveBits(
    {
      name: 'PBKDF2',
      salt: deBase64(saltB64),
      iterations: ITERACIONES,
      hash: 'SHA-256'
    },
    base,
    BYTES_HASH * 8
  );
  return aBase64(bits);
}

/** Compara la contraseña con su hash sin cortar en el primer byte distinto. */
export async function verificarContrasena(contrasena, saltB64, hash) {
  const calculado = await hashContrasena(contrasena, saltB64);
  if (calculado.length !== hash.length) return false;
  let diferencia = 0;
  for (let i = 0; i < calculado.length; i += 1) {
    diferencia |= calculado.charCodeAt(i) ^ hash.charCodeAt(i);
  }
  return diferencia === 0;
}
