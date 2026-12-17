// Agrega, cambia o quita un usuario del portero de Cloudflare.
//
// Uso (PowerShell), desde PROYECTOS/activos/INMOBILIARIA_WEB:
//   $env:PANEL_CLAVE = 'la contraseña del cliente'
//   node herramientas/agregar-usuario.mjs --usuario cliente --rol admin
//
// Para quitarlo:
//   node herramientas/agregar-usuario.mjs --usuario cliente --quitar
//
// Lee `worker/usuarios.json` y `worker/.secretos.json` (los dos ignorados por
// git), añade o reemplaza la huella del usuario y vuelve a imprimir el valor
// `USUARIOS` que hay que pegar como secreto en Cloudflare. No guarda ninguna
// contraseña en claro.

import { createHmac, randomBytes } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const aqui = dirname(fileURLToPath(import.meta.url));
const carpeta = join(aqui, '..', 'worker');
const rutaSecretos = join(carpeta, '.secretos.json');
const rutaUsuarios = join(carpeta, 'usuarios.json');

const args = process.argv.slice(2);
const valor = (nombre) => {
  const i = args.indexOf(nombre);
  return i >= 0 ? args[i + 1] : null;
};

const usuario = String(valor('--usuario') || '').trim().toLowerCase();
const rol = String(valor('--rol') || 'admin').trim().toLowerCase();
const nombreVisible = String(valor('--nombre') || usuario).trim();
const quitar = args.includes('--quitar');
const clave = process.env.PANEL_CLAVE || '';

if (!/^[a-z0-9._-]{3,20}$/.test(usuario)) {
  console.error('Falta --usuario con un nombre de 3 a 20 caracteres (letras, números, punto, guion o guion bajo).');
  process.exit(1);
}
if (!['admin', 'consulta'].includes(rol)) {
  console.error('--rol debe ser "admin" (edita) o "consulta" (solo mira).');
  process.exit(1);
}
if (!existsSync(rutaSecretos) || !existsSync(rutaUsuarios)) {
  console.error('Faltan worker/.secretos.json o worker/usuarios.json. Ejecuta antes: node herramientas/preparar-worker.mjs');
  process.exit(1);
}
if (!quitar && clave.length < 8) {
  console.error('Falta PANEL_CLAVE con la contraseña del usuario (mínimo 8 caracteres).');
  process.exit(1);
}

const secretos = JSON.parse(readFileSync(rutaSecretos, 'utf8'));
const datos = JSON.parse(readFileSync(rutaUsuarios, 'utf8'));
const previos = Array.isArray(datos.usuarios) ? datos.usuarios : [];

const sinEse = previos.filter((u) => String(u.usuario).toLowerCase() !== usuario);

let usuarios;
if (quitar) {
  if (sinEse.length === previos.length) {
    console.error(`El usuario "${usuario}" no existe; no hay nada que quitar.`);
    process.exit(1);
  }
  usuarios = sinEse;
} else {
  const salt = randomBytes(16).toString('hex');
  const hash = createHmac('sha256', secretos.pepper)
    .update(`${usuario}:${salt}:${clave}`)
    .digest('hex');
  usuarios = [...sinEse, { usuario, nombre: nombreVisible, rol, salt, hash }];
}

const contenido = `${JSON.stringify({ version: 1, usuarios }, null, 2)}\n`;
writeFileSync(rutaUsuarios, contenido, 'utf8');

console.log('');
console.log(quitar
  ? `Usuario "${usuario}" quitado. Quedan: ${usuarios.map((u) => u.usuario).join(', ') || 'ninguno'}.`
  : `Usuario "${usuario}" (${nombreVisible}) con rol ${rol} guardado. Quedan: ${usuarios.map((u) => u.usuario).join(', ')}.`);
console.log('');
console.log('=== Pegar en Cloudflare → Worker → Settings → Variables ===');
console.log('Secreto USUARIOS (una sola línea; reemplaza el valor anterior):');
console.log(JSON.stringify({ version: 1, usuarios }));
console.log('');
console.log('Después pulsa "Add variable and deploy" para que el Worker use la lista nueva.');
console.log('El resto de secretos (PEPPER, TOKEN_SECRETO, GH_TOKEN) no cambian.');
