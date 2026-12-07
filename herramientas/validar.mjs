import { readFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { validarCatalogo } from './lib/modelo.mjs';

const aqui = dirname(fileURLToPath(import.meta.url));
const raiz = join(aqui, '..');
const ruta = join(raiz, 'datos', 'inmuebles.json');

const crudo = await readFile(ruta, 'utf8');
let datos;
try {
  datos = JSON.parse(crudo);
} catch (error) {
  console.error('El archivo datos/inmuebles.json no es un JSON válido.');
  process.exit(1);
}

const lista = Array.isArray(datos) ? datos : datos.inmuebles;
const errores = validarCatalogo(lista, { demo: true });

if (errores.length > 0) {
  for (const error of errores) {
    console.error(error);
  }
  process.exit(1);
}

console.log(`Catálogo válido: ${lista.length} inmuebles`);
