// Crea `web/panel/usuarios.json` con los usuarios del panel y el hash de su
// contraseña. Ni la contraseña ni los nombres de usuario se guardan en claro:
// solo sus huellas, así que el repositorio puede ser público sin revelarlos.
//
// Uso (PowerShell):
//   $env:PANEL_CLAVE = 'la contraseña'
//   node herramientas/crear-usuarios.mjs
//
// Para cambiar la contraseña se vuelve a ejecutar; los dos usuarios la comparten.

import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { hashContrasena, huellaUsuario, nuevoSalt } from '../web/panel/boveda.mjs';

const aqui = dirname(fileURLToPath(import.meta.url));
const salida = join(aqui, '..', 'web', 'panel', 'usuarios.json');

// 600 000 vueltas: encarece mucho probar contraseñas fuera del navegador.
const ITERACIONES = 600000;

const usuarios = [
  { usuario: 'admin', rol: 'admin' },
  { usuario: 'user', rol: 'consulta' }
];

const clave = process.env.PANEL_CLAVE || '';
if (clave.length < 8) {
  console.error('Falta PANEL_CLAVE (mínimo 8 caracteres).');
  process.exit(1);
}

const filas = [];
for (const { usuario, rol } of usuarios) {
  const sal = nuevoSalt();
  const hash = await hashContrasena(clave, sal, ITERACIONES);
  filas.push({ usuario: await huellaUsuario(usuario), rol, sal, hash });
}

const datos = { version: 1, iteraciones: ITERACIONES, usuarios: filas };
writeFileSync(salida, `${JSON.stringify(datos, null, 2)}\n`, 'utf8');
console.log(`Usuarios escritos: ${usuarios.map((f) => f.usuario).join(', ')} → ${salida}`);
