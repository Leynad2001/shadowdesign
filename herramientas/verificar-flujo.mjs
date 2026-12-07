// Comprueba que el flujo de publicación existe y que la última ejecución de `main` salió bien.
// Uso: node herramientas/verificar-flujo.mjs [--repo usuario/repositorio]
//
// Usa `gh api`, porque `git` no resuelve DNS en este equipo.
// Sale con 1 solo cuando hay una ejecución fallida; si el repositorio todavía
// no existe en GitHub, lo dice y termina sin error.

import { execFile } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';

const ejecutar = promisify(execFile);
const raiz = dirname(dirname(fileURLToPath(import.meta.url)));

function leerArgumentos(argv) {
  const args = { repo: '' };
  for (let i = 0; i < argv.length; i += 1) {
    if (argv[i] === '--repo' && argv[i + 1]) args.repo = argv[i + 1];
  }
  return args;
}

async function repoDesdeConfig() {
  try {
    const config = JSON.parse(await readFile(join(raiz, 'datos', 'config.json'), 'utf8'));
    const url = new URL(String(config.sitio || ''));
    const partes = url.pathname.split('/').filter(Boolean);
    const repositorio = partes[0] || '';
    return repositorio ? `${url.hostname.split('.')[0]}/${repositorio}` : '';
  } catch {
    return '';
  }
}

async function gh(ruta) {
  const { stdout } = await ejecutar('gh', ['api', ruta], { cwd: raiz, maxBuffer: 8 * 1024 * 1024 });
  return stdout.trim();
}

async function main() {
  const { repo: repoArg } = leerArgumentos(process.argv.slice(2));
  const repo = repoArg || await repoDesdeConfig();
  if (!repo) {
    console.log('No se pudo deducir el repositorio. Pasa --repo usuario/repositorio.');
    process.exit(1);
  }

  let flujos;
  try {
    flujos = JSON.parse(await gh(`repos/${repo}/actions/workflows`));
  } catch (error) {
    const texto = String(error.stderr || error.message || '');
    if (/Not Found|404/i.test(texto)) {
      console.log(`El repositorio ${repo} todavía no existe en GitHub.`);
      return;
    }
    console.log(`No se pudo consultar GitHub: ${texto.split('\n')[0]}`);
    process.exit(1);
  }

  const nombres = (flujos.workflows || []).map((flujo) => flujo.name || flujo.path);
  if (nombres.length === 0) {
    console.log(`El repositorio ${repo} no tiene flujos de trabajo.`);
    process.exit(1);
  }
  console.log(`Flujos: ${nombres.join(', ')}`);

  let ejecuciones;
  try {
    ejecuciones = JSON.parse(await gh(`repos/${repo}/actions/runs?branch=main&per_page=1`));
  } catch (error) {
    console.log(`No se pudieron leer las ejecuciones: ${String(error.stderr || error.message).split('\n')[0]}`);
    process.exit(1);
  }

  const ultima = (ejecuciones.workflow_runs || [])[0];
  if (!ultima) {
    console.log('Todavía no hay ejecuciones.');
    return;
  }

  const estado = ultima.conclusion || ultima.status || 'desconocido';
  console.log(`Última ejecución: ${estado} ${ultima.html_url}`);
  if (estado !== 'success') {
    process.exit(1);
  }
}

main().catch((error) => {
  console.error(error.message);
  process.exit(1);
});
