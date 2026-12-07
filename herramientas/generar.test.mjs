import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, readFile, readdir, stat, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { generar } from './generar.mjs';

async function preparar() {
  const raiz = await mkdtemp(join(tmpdir(), 'inmob-'));
  await mkdir(join(raiz, 'datos'), { recursive: true });
  await mkdir(join(raiz, 'web'), { recursive: true });
  await writeFile(join(raiz, 'web', 'index.html'), '<html><body><!--DATOS--></body></html>');
  await writeFile(join(raiz, 'datos', 'config.json'), JSON.stringify({
    marca: { nombre: 'X', color: '#000', colorOscuro: '#111' },
    sitio: 'https://x.test', whatsapp: '5350000000', asesor: 'D', demo: true
  }));
  const casa = { ref: 'REF-001', titulo: 'Casa Uno', tipo: 'casa', operacion: 'venta', precio: 1000,
    zona: 'Vedado', municipio: 'Plaza de la Revolución', habitaciones: 1, banos: 1, metros: 50,
    plantas: 1, caracteristicas: [], descripcion: 'd', fotos: ['01.jpg'], destacado: false,
    estado: 'disponible', asesor: 'D', demo: true };
  await writeFile(join(raiz, 'datos', 'inmuebles.json'), JSON.stringify({ inmuebles: [casa] }));
  return { raiz, casa };
}

test('genera una página por inmueble disponible y borra la del vendido', async () => {
  const { raiz, casa } = await preparar();
  try {
    await generar({ raiz, destino: join(raiz, 'sitio') });
    assert.deepEqual((await readdir(join(raiz, 'sitio', 'inmueble'))).sort(), ['casa-uno-ref-001.html']);

    await writeFile(join(raiz, 'datos', 'inmuebles.json'),
      JSON.stringify({ inmuebles: [{ ...casa, estado: 'vendido' }] }));
    const segunda = await generar({ raiz, destino: join(raiz, 'sitio') });
    assert.deepEqual(await readdir(join(raiz, 'sitio', 'inmueble')), []);
    assert.deepEqual(segunda.eliminadas, ['inmueble/casa-uno-ref-001.html']);
  } finally {
    await rm(raiz, { recursive: true, force: true });
  }
});

test('genera sitemap, robots, tema y copia los módulos aunque falten directorios opcionales', async () => {
  const { raiz } = await preparar();
  try {
    await mkdir(join(raiz, 'web', 'js'), { recursive: true });
    await writeFile(join(raiz, 'web', 'js', 'formato.mjs'), 'export const x = 1;\n');
    await writeFile(join(raiz, 'web', 'js', 'formato.test.mjs'), '// prueba\n');
    const sitio = join(raiz, 'sitio');
    await generar({ raiz, destino: sitio });
    const index = await readFile(join(sitio, 'index.html'), 'utf8');
    assert.match(index, /window\.INMUEBLES = \[/);
    assert.match(await readFile(join(sitio, 'sitemap.xml'), 'utf8'), /casa-uno-ref-001/);
    assert.match(await readFile(join(sitio, 'robots.txt'), 'utf8'), /Disallow: \/panel\//);
    assert.match(await readFile(join(sitio, 'assets', 'css', 'tema.css'), 'utf8'), /--marca:#000/);
    assert.match(await readFile(join(sitio, 'assets', 'css', 'tema.css'), 'utf8'), /--marca-oscuro:#111/);
    assert.match(await readFile(join(sitio, 'assets', 'js', 'modelo.mjs'), 'utf8'), /validarCatalogo/);
    assert.match(await readFile(join(sitio, 'assets', 'js', 'formato.mjs'), 'utf8'), /export const x/);
    assert.deepEqual((await readdir(join(sitio, 'assets', 'js'))).sort(), ['formato.mjs', 'modelo.mjs']);
    await stat(join(sitio, 'assets', 'js'));
  } finally {
    await rm(raiz, { recursive: true, force: true });
  }
});

test('copia las fotos del inmueble y las borra cuando pasa a vendido', async () => {
  const { raiz, casa } = await preparar();
  try {
    await mkdir(join(raiz, 'datos', 'fotos', 'REF-001'), { recursive: true });
    await writeFile(join(raiz, 'datos', 'fotos', 'REF-001', '01.jpg'), 'foto');
    await writeFile(join(raiz, 'datos', 'fotos', 'REF-001', '01-640.jpg'), 'foto640');
    const sitio = join(raiz, 'sitio');
    await generar({ raiz, destino: sitio });
    assert.deepEqual((await readdir(join(sitio, 'fotos', 'REF-001'))).sort(), ['01-640.jpg', '01.jpg']);

    await writeFile(join(raiz, 'datos', 'inmuebles.json'),
      JSON.stringify({ inmuebles: [{ ...casa, estado: 'vendido' }] }));
    const segunda = await generar({ raiz, destino: sitio });
    assert.deepEqual(await readdir(join(sitio, 'fotos')), []);
    assert.deepEqual(segunda.eliminadas, [
      'fotos/REF-001/01-640.jpg',
      'fotos/REF-001/01.jpg',
      'inmueble/casa-uno-ref-001.html'
    ]);
  } finally {
    await rm(raiz, { recursive: true, force: true });
  }
});

test('sin web/index.html genera una portada con marcador cuando no hay fotos', async () => {
  const { raiz, casa } = await preparar();
  try {
    await rm(join(raiz, 'web', 'index.html'));
    await writeFile(join(raiz, 'datos', 'inmuebles.json'),
      JSON.stringify({ inmuebles: [{ ...casa, fotos: [] }] }));
    const sitio = join(raiz, 'sitio');
    await generar({ raiz, destino: sitio });
    const index = await readFile(join(sitio, 'index.html'), 'utf8');
    assert.match(index, /Foto de demostración/);
    assert.match(index, /class="foto-vacia"/);
    assert.doesNotMatch(index, /<img[^>]+src="[^"]*fotos\//i);
    const ficha = await readFile(join(sitio, 'inmueble', 'casa-uno-ref-001.html'), 'utf8');
    assert.doesNotMatch(ficha, /og:image/);
  } finally {
    await rm(raiz, { recursive: true, force: true });
  }
});

test('un catálogo inválido aborta sin escribir nada', async () => {
  const { raiz } = await preparar();
  try {
    await writeFile(join(raiz, 'datos', 'inmuebles.json'), JSON.stringify({ inmuebles: [{ ref: 'MAL' }] }));
    await assert.rejects(() => generar({ raiz, destino: join(raiz, 'sitio') }), /REF-001/);
    await assert.rejects(() => stat(join(raiz, 'sitio')));
  } finally {
    await rm(raiz, { recursive: true, force: true });
  }
});
