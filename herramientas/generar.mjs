// Genera el sitio estático de la inmobiliaria a partir de datos/config.json y datos/inmuebles.json.
import { cp, mkdir, readFile, readdir, rm, stat, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { validarCatalogo } from './lib/modelo.mjs';
import {
  aplicarPlantilla,
  escaparHtml,
  fichaHTML,
  robotsTXT,
  sitemapXML,
  textoTipo,
  variante640
} from './lib/render.mjs';
import { formatearPrecio, slugDe } from '../web/js/formato.mjs';
import { barriosDe, paginaBarrio } from './lib/barrios.mjs';

const aqui = dirname(fileURLToPath(import.meta.url));

async function existe(ruta) {
  try {
    await stat(ruta);
    return true;
  } catch {
    return false;
  }
}

async function listarArchivos(directorio, prefijo = '') {
  if (!(await existe(directorio))) return [];
  const salida = [];
  const entradas = await readdir(directorio, { withFileTypes: true });
  for (const entrada of entradas) {
    const relativo = prefijo ? `${prefijo}/${entrada.name}` : entrada.name;
    if (entrada.isDirectory()) {
      salida.push(...await listarArchivos(join(directorio, entrada.name), relativo));
    } else if (entrada.isFile()) {
      salida.push(relativo);
    }
  }
  return salida;
}

async function copiarSiExiste(origen, destino) {
  if (await existe(origen)) {
    await cp(origen, destino, { recursive: true, force: true });
  }
}

async function copiarModulosJS(origen, destino) {
  await copiarSiExiste(origen, destino);
  await mkdir(destino, { recursive: true });
  // Los archivos de prueba no se publican.
  for (const nombre of await readdir(destino)) {
    if (/\.test\.mjs$/.test(nombre)) {
      await rm(join(destino, nombre), { force: true });
    }
  }
}

async function copiarPanel(origen, destino) {
  if (!(await existe(origen))) return;
  // Se rehace la carpeta para no dejar pruebas viejas ni archivos retirados.
  await rm(destino, { recursive: true, force: true });
  await mkdir(destino, { recursive: true });
  for (const archivo of await listarArchivos(origen)) {
    if (/\.test\.mjs$/.test(archivo)) continue;
    const destinoArchivo = join(destino, ...archivo.split('/'));
    await mkdir(dirname(destinoArchivo), { recursive: true });
    await cp(join(origen, ...archivo.split('/')), destinoArchivo);
  }
}

function leerCatalogo(datos) {
  if (Array.isArray(datos)) return datos;
  if (datos && Array.isArray(datos.inmuebles)) return datos.inmuebles;
  return [];
}

function publicadosDe(inmuebles) {
  return inmuebles.filter((inmueble) => {
    const estado = String(inmueble.estado || '').toLowerCase();
    return estado === 'disponible' || estado === 'reservado';
  });
}

function fotoTarjeta(inmueble) {
  const fotos = Array.isArray(inmueble.fotos) ? inmueble.fotos.filter(Boolean) : [];
  if (fotos.length === 0) {
    return `<div class="foto-vacia">Foto de demostración<br><span class="foto-vacia-tipo">${escaparHtml(textoTipo(inmueble.tipo))}</span></div>`;
  }
  return `<img src="./fotos/${escaparHtml(inmueble.ref)}/${escaparHtml(variante640(fotos[0]))}" alt="${escaparHtml(inmueble.titulo)}">`;
}

function fallbackHTML({ config, inmuebles, titulo, encabezado, introduccion }) {
  const tituloCompleto = titulo.includes(config.marca?.nombre || 'Inmobiliaria')
    ? titulo
    : `${titulo} | ${config.marca?.nombre || 'Inmobiliaria'}`;
  const marca = escaparHtml(config.marca?.nombre || 'Inmobiliaria');
  const demo = config.demo === true
    ? '<p class="aviso-demo">Contenido de demostración. Los inmuebles son ficticios.</p>'
    : '';
  const tarjetas = inmuebles.map((inmueble) => `
      <li class="tarjeta">
        ${fotoTarjeta(inmueble)}
        <a href="./inmueble/${escaparHtml(slugDe(inmueble))}.html">${escaparHtml(inmueble.titulo)}</a>
        <span>${escaparHtml(formatearPrecio(inmueble.precio))}</span>
        <span>${escaparHtml(inmueble.zona)}</span>
        <span>Ref. ${escaparHtml(inmueble.ref)}</span>
      </li>`).join('');
  return `<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${escaparHtml(tituloCompleto)}</title>
  <link rel="stylesheet" href="./assets/css/tema.css">
  <style>
    body{font-family:system-ui,sans-serif;margin:0;color:#20242b;background:#f7f7f5}
    header,main,footer{max-width:960px;margin:auto;padding:1rem}
    header{background:var(--marca,#1F3A5F);color:#fff}
    header a{color:inherit}
    .aviso-demo{background:#fff3cd;color:#5c4500;padding:.75rem 1rem;margin:0}
    ul{list-style:none;padding:0;display:grid;gap:.75rem}
    .tarjeta{display:grid;gap:.25rem;background:#fff;padding:1rem;border:1px solid #d8dbe0}
    .tarjeta a{font-weight:700;color:var(--marca,#1F3A5F)}
    .tarjeta img{display:block;width:auto;max-width:480px;height:180px;object-fit:cover}
    .foto-vacia{display:grid;place-items:center;gap:.25rem;min-height:140px;border:2px dashed #d8dbe0;color:#5a6470;text-align:center}
    .foto-vacia-tipo{font-weight:700;color:#20242b}
  </style>
</head>
<body>
  ${demo}
  <header><a href="./index.html">${marca}</a></header>
  <main>
    <h1>${escaparHtml(encabezado)}</h1>
    <p>${escaparHtml(introduccion)}</p>
    <ul>${tarjetas}</ul>
    <!--DATOS-->
  </main>
  <footer><p>&copy; {{anio}} ${marca}</p></footer>
</body>
</html>`;
}

async function plantillaDe(ruta, respaldo) {
  if (await existe(ruta)) return readFile(ruta, 'utf8');
  return respaldo();
}

async function copiarFotos({ raiz, destino, publicados }) {
  const origenFotos = join(raiz, 'datos', 'fotos');
  const destinoFotos = join(destino, 'fotos');
  const esperadas = new Set();
  if (!(await existe(origenFotos))) return esperadas;

  for (const inmueble of publicados) {
    const origen = join(origenFotos, inmueble.ref);
    if (!(await existe(origen))) continue;
    const archivos = await listarArchivos(origen);
    if (archivos.length === 0) continue;
    const destinoRef = join(destinoFotos, inmueble.ref);
    await mkdir(destinoRef, { recursive: true });
    for (const archivo of archivos) {
      const destinoArchivo = join(destinoRef, ...archivo.split('/'));
      await mkdir(dirname(destinoArchivo), { recursive: true });
      await cp(join(origen, ...archivo.split('/')), destinoArchivo);
      esperadas.add(`fotos/${inmueble.ref}/${archivo}`);
    }
  }
  return esperadas;
}

export async function generar({ raiz, destino }) {
  const config = JSON.parse(await readFile(join(raiz, 'datos', 'config.json'), 'utf8'));
  const crudo = JSON.parse(await readFile(join(raiz, 'datos', 'inmuebles.json'), 'utf8'));
  const inmuebles = leerCatalogo(crudo);
  const errores = validarCatalogo(inmuebles, { demo: config.demo === true });
  if (errores.length > 0) {
    const error = new Error(`El catálogo no es válido:\n${errores.join('\n')}`);
    error.errores = errores;
    throw error;
  }

  const publicados = publicadosDe(inmuebles);
  const paginasDir = join(destino, 'inmueble');
  const fotosDir = join(destino, 'fotos');
  const paginasPrevias = (await listarArchivos(paginasDir))
    .filter((archivo) => archivo.endsWith('.html'))
    .map((archivo) => `inmueble/${archivo}`);
  const fotosPrevias = (await listarArchivos(fotosDir)).map((archivo) => `fotos/${archivo}`);

  // Limpieza previa: evita páginas y fotos de inmuebles vendidos o retirados.
  await rm(paginasDir, { recursive: true, force: true });
  await rm(fotosDir, { recursive: true, force: true });
  await mkdir(paginasDir, { recursive: true });
  await mkdir(fotosDir, { recursive: true });

  const paginas = [];
  const plantillaIndex = await plantillaDe(
    join(raiz, 'web', 'index.html'),
    () => fallbackHTML({
      config,
      inmuebles: publicados,
      titulo: config.marca?.nombre || 'Inmobiliaria',
      encabezado: 'Inmuebles en venta y alquiler',
      introduccion: 'Catálogo de inmuebles en La Habana.'
    })
  );
  await writeFile(join(destino, 'index.html'),
    aplicarPlantilla(plantillaIndex, { config, datos: publicados }), 'utf8');
  paginas.push('index.html');

  const plantillaCatalogo = await plantillaDe(
    join(raiz, 'web', 'catalogo.html'),
    () => fallbackHTML({
      config,
      inmuebles: publicados,
      titulo: `Catálogo | ${config.marca?.nombre || 'Inmobiliaria'}`,
      encabezado: 'Catálogo de inmuebles',
      introduccion: 'Todos los inmuebles disponibles y reservados.'
    })
  );
  await writeFile(join(destino, 'catalogo.html'),
    aplicarPlantilla(plantillaCatalogo, { config, datos: publicados }), 'utf8');
  paginas.push('catalogo.html');

  const plantillaLegal = await plantillaDe(
    join(raiz, 'web', 'legal.html'),
    () => fallbackHTML({
      config,
      inmuebles: publicados,
      titulo: `Información legal | ${config.marca?.nombre || 'Inmobiliaria'}`,
      encabezado: 'Información legal',
      introduccion: 'Aviso legal, condiciones, pagos y política de trabajo.'
    })
  );
  await writeFile(join(destino, 'legal.html'),
    aplicarPlantilla(plantillaLegal, { config, datos: publicados }), 'utf8');
  paginas.push('legal.html');

  const plantillaComparar = await plantillaDe(
    join(raiz, 'web', 'comparar.html'),
    () => fallbackHTML({
      config,
      inmuebles: publicados,
      titulo: `Comparar inmuebles | ${config.marca?.nombre || 'Inmobiliaria'}`,
      encabezado: 'Comparar inmuebles',
      introduccion: 'Hasta tres viviendas lado a lado.'
    })
  );
  await writeFile(join(destino, 'comparar.html'),
    aplicarPlantilla(plantillaComparar, { config, datos: publicados }), 'utf8');
  paginas.push('comparar.html');

  const plantillaQuienes = await plantillaDe(
    join(raiz, 'web', 'quienes-somos.html'),
    () => fallbackHTML({
      config,
      inmuebles: publicados,
      titulo: `Nosotros | ${config.marca?.nombre || 'Inmobiliaria'}`,
      encabezado: 'Nosotros',
      introduccion: 'El equipo y la forma de trabajar de Casa a la Vista.'
    })
  );
  await writeFile(join(destino, 'quienes-somos.html'),
    aplicarPlantilla(plantillaQuienes, { config, datos: publicados }), 'utf8');
  paginas.push('quienes-somos.html');

  const plantillaContacto = await plantillaDe(
    join(raiz, 'web', 'contacto.html'),
    () => fallbackHTML({
      config,
      inmuebles: publicados,
      titulo: `Contacto | ${config.marca?.nombre || 'Inmobiliaria'}`,
      encabezado: 'Contacto',
      introduccion: 'WhatsApp, correo, redes y horario de atención.'
    })
  );
  await writeFile(join(destino, 'contacto.html'),
    aplicarPlantilla(plantillaContacto, { config, datos: publicados }), 'utf8');
  paginas.push('contacto.html');

  const plantillaCuenta = await plantillaDe(
    join(raiz, 'web', 'cuenta.html'),
    () => null
  );
  if (plantillaCuenta) {
    await writeFile(join(destino, 'cuenta.html'),
      aplicarPlantilla(plantillaCuenta, { config, datos: publicados }), 'utf8');
    paginas.push('cuenta.html');
  }

  const plantilla404 = await plantillaDe(
    join(raiz, 'web', '404.html'),
    () => fallbackHTML({
      config,
      inmuebles: publicados,
      titulo: `Página no encontrada | ${config.marca?.nombre || 'Inmobiliaria'}`,
      encabezado: 'Página no encontrada',
      introduccion: 'La página que busca no existe o cambió de lugar.'
    })
  );
  await writeFile(join(destino, '404.html'),
    aplicarPlantilla(plantilla404, { config, datos: publicados }), 'utf8');
  paginas.push('404.html');

  for (const inmueble of publicados) {
    const archivo = `${slugDe(inmueble)}.html`;
    await writeFile(join(paginasDir, archivo), fichaHTML(inmueble, config, publicados), 'utf8');
    paginas.push(`inmueble/${archivo}`);
  }

  const barrios = barriosDe(publicados);
  const barriosDir = join(destino, 'barrio');
  await rm(barriosDir, { recursive: true, force: true });
  await mkdir(barriosDir, { recursive: true });
  for (const barrio of barrios) {
    await writeFile(join(barriosDir, `${barrio.slug}.html`),
      paginaBarrio({ barrio, barrios, config, inmuebles: publicados }), 'utf8');
    paginas.push(`barrio/${barrio.slug}.html`);
  }

  const fotosEsperadas = await copiarFotos({ raiz, destino, publicados });

  const esperadasPaginas = new Set(paginas.filter((pagina) => pagina.startsWith('inmueble/')));
  const eliminadas = [
    ...paginasPrevias.filter((pagina) => !esperadasPaginas.has(pagina)),
    ...fotosPrevias.filter((foto) => !fotosEsperadas.has(foto))
  ].sort();

  // Recursos compartidos.
  const cssDir = join(destino, 'assets', 'css');
  const jsDir = join(destino, 'assets', 'js');
  await mkdir(cssDir, { recursive: true });
  await mkdir(jsDir, { recursive: true });
  await copiarSiExiste(join(raiz, 'web', 'estilos'), cssDir);
  await writeFile(join(cssDir, 'tema.css'),
    `:root{--marca:${config.marca?.color || ''};--marca-oscuro:${config.marca?.colorOscuro || config.marca?.color || ''}}`,
    'utf8');
  await copiarModulosJS(join(raiz, 'web', 'js'), jsDir);
  if (config.appwrite && config.appwrite.endpoint && config.appwrite.proyecto) {
    const publico = {
      endpoint: String(config.appwrite.endpoint),
      proyecto: String(config.appwrite.proyecto),
      funcion: String(config.appwrite.funcion || 'panel-github'),
      funcionBorrarCuenta: String(config.appwrite.funcionBorrarCuenta || 'borrar-cuenta'),
      funcionResolverAcceso: String(config.appwrite.funcionResolverAcceso || 'borrar-cuenta')
    };
    await writeFile(join(jsDir, 'appwrite-config.mjs'),
      `// Generado desde datos/config.json. Datos públicos del proyecto de Appwrite.\nexport const APPWRITE = Object.freeze(${JSON.stringify(publico, null, 2)});\n`,
      'utf8');
  }
  await copiarSiExiste(join(raiz, 'web', 'fuentes'), join(destino, 'assets', 'fuentes'));
  await copiarSiExiste(join(raiz, 'web', 'img'), join(destino, 'assets', 'img'));
  // Resto de la versión anterior: el manifest pasó de .webmanifest a .json.
  await rm(join(destino, 'manifest.webmanifest'), { force: true });
  await copiarSiExiste(join(raiz, 'web', 'manifest.json'), join(destino, 'manifest.json'));
// El panel en solo lectura lee el catálogo desde el propio sitio, sin token.
await mkdir(join(destino, 'datos'), { recursive: true });
await copiarSiExiste(join(raiz, 'datos', 'inmuebles.json'), join(destino, 'datos', 'inmuebles.json'));
  await copiarSiExiste(join(aqui, 'lib', 'modelo.mjs'), join(jsDir, 'modelo.mjs'));
  await copiarPanel(join(raiz, 'web', 'panel'), join(destino, 'panel'));

  // Primer pintado de la barra de cuenta: si hay sesión guardada se muestra el
  // perfil antes de cargar los módulos, para que no aparezca «Iniciar sesión».
  const BOOT_SESION = "(function(){try{var g=window.localStorage;if(!g||g.getItem('sd_cuenta')!=='1')return;var caja=document.querySelector('.cuenta-nav');if(!caja)return;var p=null;try{p=JSON.parse(g.getItem('sd_cuenta_perfil')||'null');}catch(e){p=null;}var nombre=String((p&&(p.nombre||p.email))||'Cuenta').split('@')[0]||'Cuenta';var marca=document.createElement('span');marca.className='cuenta-nav__boton cuenta-nav__boton--carga';marca.setAttribute('aria-hidden','true');if(p&&typeof p.foto==='string'&&p.foto.indexOf('data:image/')===0){var foto=document.createElement('img');foto.className='cuenta-nav__foto';foto.src=p.foto;foto.alt='';foto.width=28;foto.height=28;marca.appendChild(foto);}else{var inicial=document.createElement('span');inicial.className='cuenta-nav__inicial';inicial.textContent=nombre.slice(0,1).toUpperCase();marca.appendChild(inicial);}var texto=document.createElement('span');texto.className='cuenta-nav__nombre';texto.textContent=nombre;marca.appendChild(texto);caja.replaceChildren(marca);}catch(e){}})();";
  const BOOT_MARCA = "(function(){try{if(window.localStorage&&window.localStorage.getItem('sd_cuenta')==='1')document.documentElement.classList.add('cuenta-con-sesion');}catch(e){}})();";
  for (const pagina of paginas) {
    const rutaPagina = join(destino, ...pagina.split('/'));
    let html = await readFile(rutaPagina, 'utf8');
    if (!html.includes('</body>')) continue;
    let cambio = false;
    if (!html.includes('data-cuenta-marca') && html.includes('</head>')) {
      html = html.replace('</head>', `<script data-cuenta-marca>${BOOT_MARCA}</script>\n</head>`);
      cambio = true;
    }
    if (!html.includes('data-cuenta-boot')) {
      const etiqueta = `<script data-cuenta-boot>${BOOT_SESION}</script>`;
      if (html.includes('</header>')) html = html.replace('</header>', `</header>\n${etiqueta}`);
      else html = html.replace('</body>', `${etiqueta}\n</body>`);
      cambio = true;
    }
    if (cambio) await writeFile(rutaPagina, html, 'utf8');
  }

  await writeFile(join(destino, 'sitemap.xml'), sitemapXML(publicados, config, barrios), 'utf8');
  await writeFile(join(destino, 'robots.txt'), robotsTXT(config), 'utf8');

  return { paginas, eliminadas };
}

const esPrincipal = process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (esPrincipal) {
  const raiz = process.cwd();
  try {
    const resultado = await generar({ raiz, destino: join(raiz, 'sitio') });
    const eliminadas = resultado.eliminadas.length > 0
      ? `; eliminadas: ${resultado.eliminadas.join(', ')}`
      : '';
    console.log(`Sitio generado: ${resultado.paginas.length} páginas${eliminadas}`);
  } catch (error) {
    if (Array.isArray(error.errores) && error.errores.length > 0) {
      console.error('El catálogo no es válido:');
      for (const detalle of error.errores) console.error(`- ${detalle}`);
    } else {
      console.error(error.message);
    }
    process.exit(1);
  }
}