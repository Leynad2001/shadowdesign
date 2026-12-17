// Genera `worker/usuarios.json` para el portero de Cloudflare.
//
// El Worker no puede gastar tiempo de CPU en PBKDF2, así que guarda una huella
// HMAC con un "pepper" secreto que solo vive en el Worker. Sin ese secreto, el
// archivo no permite probar contraseñas.
//
// Uso (PowerShell):
//   $env:PANEL_CLAVE  = 'la contraseña del cliente'
//   $env:PANEL_PEPPER = 'cadena aleatoria larga (32 bytes en hexadecimal)'
//   node herramientas/crear-usuarios-worker.mjs
//
// La misma PANEL_PEPPER debe quedar como secreto `PEPPER` en el Worker.
// `worker/usuarios.json` NO se versiona: su contenido se pega como secreto
// `USUARIOS` en el panel de Cloudflare.

import { createHmac, randomBytes } from 'node:crypto';
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const aqui = dirname(fileURLToPath(import.meta.url));
const salida = join(aqui, '..', 'worker', 'usuarios.json');

const usuarios = [
  { usuario: 'admin', rol: 'admin' },
  { usuario: 'user', rol: 'consulta' }
];

const clave = process.env.PANEL_CLAVE || '';
const pepper = process.env.PANEL_PEPPER || '';

if (clave.length < 8) {
  console.error('Falta PANEL_CLAVE (mínimo 8 caracteres).');
  process.exit(1);
}
if (pepper.length < 32) {
  console.error('Falta PANEL_PEPPER (mínimo 32 caracteres; genera uno con randomBytes(32).toString("hex")).');
  process.exit(1);
}

const filas = usuarios.map(({ usuario, rol }) => {
  const salt = randomBytes(16).toString('hex');
  const hash = createHmac('sha256', pepper).update(`${usuario}:${salt}:${clave}`).digest('hex');
  return { usuario, rol, salt, hash };
});

const datos = { version: 1, usuarios: filas };
writeFileSync(salida, `${JSON.stringify(datos, null, 2)}\n`, 'utf8');
console.log(`Usuarios escritos: ${usuarios.map((f) => f.usuario).join(', ')} → ${salida}`);
console.log('Copia el contenido de ese archivo como secreto USUARIOS en el Worker.');
