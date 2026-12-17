// Prepara los secretos del portero de Cloudflare en un solo paso.
//
// Uso (PowerShell), desde PROYECTOS/activos/INMOBILIARIA_WEB:
//   $env:PANEL_CLAVE = 'la contraseña que usará el cliente'
//   node herramientas/preparar-worker.mjs
//
// Escribe `worker/usuarios.json` y `worker/.secretos.json` (los dos ignorados
// por git) e imprime los tres valores que hay que pegar en Cloudflare:
// USUARIOS, PEPPER y TOKEN_SECRETO. Vuelve a ejecutarlo para cambiar la
// contraseña: el pepper y el token de firma se conservan.

import { createHmac, randomBytes } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const aqui = dirname(fileURLToPath(import.meta.url));
const carpeta = join(aqui, '..', 'worker');
const rutaSecretos = join(carpeta, '.secretos.json');
const rutaUsuarios = join(carpeta, 'usuarios.json');

const clave = process.env.PANEL_CLAVE || '';
if (clave.length < 8) {
  console.error('Falta PANEL_CLAVE (mínimo 8 caracteres).');
  process.exit(1);
}

let secretos;
if (existsSync(rutaSecretos)) {
  secretos = JSON.parse(readFileSync(rutaSecretos, 'utf8'));
} else {
  secretos = {
    pepper: randomBytes(32).toString('hex'),
    token: randomBytes(32).toString('hex')
  };
  writeFileSync(rutaSecretos, `${JSON.stringify(secretos, null, 2)}\n`, 'utf8');
}

const usuarios = [
  { usuario: 'admin', rol: 'admin' },
  { usuario: 'user', rol: 'consulta' }
].map(({ usuario, rol }) => {
  const salt = randomBytes(16).toString('hex');
  const hash = createHmac('sha256', secretos.pepper).update(`${usuario}:${salt}:${clave}`).digest('hex');
  return { usuario, rol, salt, hash };
});

const contenido = `${JSON.stringify({ version: 1, usuarios }, null, 2)}\n`;
writeFileSync(rutaUsuarios, contenido, 'utf8');

console.log('');
console.log('=== Secretos del Worker (Cloudflare → Settings → Variables) ===');
console.log('');
console.log('USUARIOS (secreto, una sola línea):');
console.log(JSON.stringify({ version: 1, usuarios }));
console.log('');
console.log('PEPPER (secreto):');
console.log(secretos.pepper);
console.log('');
console.log('TOKEN_SECRETO (secreto):');
console.log(secretos.token);
console.log('');
console.log('Copia también estas dos líneas si las necesitas luego:');
console.log(`  ${rutaSecretos}`);
console.log(`  ${rutaUsuarios}`);
