// Panel de la inmobiliaria: lista, edición, fotos y guardado atómico contra
// GitHub. Se sirve en `sitio/panel/`, así que los módulos compartidos llegan
// por `../assets/js/`.

import { cargarLocal, esLocal, guardarLocal, leerArchivoLocal } from './api-local.mjs';
import { transporteRemoto } from './api-worker.mjs';
import { esAdmin, sesionActual, cerrarSesion, leerFotoPerfil } from '../assets/js/cuenta.mjs';
import { procesarArchivo } from './fotos.mjs';
import { validarCatalogo, ELECTRICIDAD, CARACTERISTICAS_COMUNES } from '../assets/js/modelo.mjs?v=5';
import { formatearPrecio, idPublico } from '../assets/js/formato.mjs';
import { MUNICIPIOS, BARRIOS, barriosDe } from '../assets/js/lugares.mjs';

const ESTADOS = [
  ['disponible', 'Disponible'],
  ['reservado', 'Reservado'],
  ['vendido', 'Vendido']
];
const TIPOS = [
  ['casa', 'Casa'],
  ['apartamento', 'Apartamento'],
  ['solar', 'Solar'],
  ['local', 'Local'],
  ['oficina', 'Oficina']
];

const $ = (id) => document.getElementById(id);

let sesion = null;
let transporte = null;
let catalogo = [];
let indiceEditando = -1;
let fotos = [];
let guardando = false;

const transporteLocal = {
  nombre: 'local',
  cargar: () => cargarLocal(),
  guardar: (archivos) => guardarLocal(archivos),
  leerArchivo: (ruta) => leerArchivoLocal(ruta)
};

function normalizar(texto) {
  return String(texto == null ? '' : texto)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

function nombreMini(nombre) {
  return String(nombre).replace(/\.(jpg|jpeg|png|webp)$/i, '-640.$1');
}

function entero(valor) {
  const numero = Number(valor);
  return Number.isFinite(numero) ? Math.trunc(numero) : 0;
}

function crear(etiqueta, clase, texto) {
  const el = document.createElement(etiqueta);
  if (clase) el.className = clase;
  if (texto !== undefined) el.textContent = texto;
  return el;
}

function avisar(texto, tipo = 'info') {
  const zona = $('estado-panel');
  zona.textContent = texto;
  zona.dataset.tipo = tipo;
}

function mostrarErrores(errores) {
  const caja = $('errores-validacion');
  caja.textContent = '';
  if (!errores || errores.length === 0) {
    caja.hidden = true;
    return;
  }
  const titulo = crear('strong', null, errores.length === 1
    ? 'Hay un dato por corregir:'
    : `Hay ${errores.length} datos por corregir:`);
  const lista = crear('ul');
  for (const error of errores) lista.append(crear('li', null, error));
  caja.append(titulo, lista);
  caja.hidden = false;
  caja.scrollIntoView({ block: 'nearest' });
}

function ocultarErrores() {
  const caja = $('errores-validacion');
  caja.hidden = true;
  caja.textContent = '';
}

function esDemo() {
  return catalogo.length > 0 && catalogo.every((inmueble) => inmueble.demo === true);
}

function estadoGuardando(activo) {
  guardando = activo;
  for (const id of ['btn-guardar', 'btn-vendido', 'btn-borrar']) {
    $(id).disabled = activo;
  }
  $('btn-guardar').textContent = activo ? 'Guardando…' : 'Guardar';
}

// ---------- Lista ----------

function mostrarLista() {
  $('vista-form').hidden = true;
  $('vista-lista').hidden = false;
  $('nota-demo').hidden = !esDemo();
  pintarLista();
}

function pintarLista() {
  const q = normalizar($('buscar').value);
  const estado = $('filtro-estado').value;
  const lista = $('lista-inmuebles');
  lista.textContent = '';

  const visibles = catalogo.filter((inmueble) => {
    if (estado && inmueble.estado !== estado) return false;
    if (!q) return true;
    const texto = normalizar(`${inmueble.titulo} ${inmueble.ref} ${inmueble.zona}`);
    return texto.includes(q);
  });

  $('resumen-lista').textContent = visibles.length === catalogo.length
    ? `${catalogo.length} inmuebles`
    : `${visibles.length} de ${catalogo.length} inmuebles`;

  if (visibles.length === 0) {
    lista.append(crear('li', 'lista-vacia', 'No hay inmuebles que coincidan con la búsqueda.'));
    return;
  }

  for (const inmueble of visibles) {
    const indice = catalogo.indexOf(inmueble);
    const fila = crear('li', 'fila');

    const datos = crear('div', 'fila-datos');
    datos.append(
      crear('span', 'fila-titulo', inmueble.titulo || '(sin título)'),
      crear('span', 'fila-meta',
        `ID ${idPublico(inmueble.ref)} · ${inmueble.zona} · ${formatearPrecio(inmueble.precio)}`)
    );

    const estadoEtiqueta = ESTADOS.find(([valor]) => valor === inmueble.estado);
    const chip = crear('span', `chip chip--${inmueble.estado || 'desconocido'}`,
      estadoEtiqueta ? estadoEtiqueta[1] : 'Sin estado');
    if (inmueble.demo === true) {
      const demo = crear('span', 'chip chip--demo', 'Demostración');
      chip.append(' ', demo);
    }

    const editar = crear('button', 'boton-secundario', 'Editar');
    editar.type = 'button';
    editar.addEventListener('click', () => abrirFormulario(indice));

    fila.append(datos, chip, editar);
    lista.append(fila);
  }
}

// ---------- Formulario ----------

function opciones(select, pares) {
  select.textContent = '';
  for (const [valor, etiqueta] of pares) {
    const opcion = crear('option', null, etiqueta);
    opcion.value = valor;
    select.append(opcion);
  }
}

function siguienteRef() {
  let mayor = 0;
  for (const inmueble of catalogo) {
    const coincidencia = /^REF-(\d{3})$/.exec(String(inmueble.ref || ''));
    if (coincidencia) mayor = Math.max(mayor, Number(coincidencia[1]));
  }
  return `REF-${String(mayor + 1).padStart(3, '0')}`;
}

function inmuebleVacio() {
  return {
    ref: siguienteRef(),
    titulo: '',
    tipo: 'casa',
    operacion: 'venta',
    precio: 0,
    zona: '',
    municipio: '',
    habitaciones: 0,
    banos: 0,
    metros: 0,
    plantas: 0,
    gasCalle: false,
    telefonoFijo: false,
    cisterna: false,
    electricidad: 'frecuentes',
    caracteristicas: [],
    descripcion: '',
    fotos: [],
    destacado: false,
    masBuscada: false,
    alta: new Date().toISOString().slice(0, 10),
    estado: 'disponible',
    asesor: 'Laura Patiño',
    whatsapp: '5350524448',
    demo: esDemo()
  };
}

const normalizarTexto = (texto) => String(texto || '').trim().toLowerCase().replace(/\s+/g, ' ');

function pintarCaracteristicas() {
  const caja = $('f-caracteristicas');
  if (!caja || caja.children.length > 0) return;
  caja.innerHTML = CARACTERISTICAS_COMUNES.map((nombre, i) => {
    const id = `f-c-${i}`;
    return `<label class="casilla" for="${id}"><input id="${id}" name="c" type="checkbox" value="${nombre}"><span>${nombre}</span></label>`;
  }).join('');
}

function opcionesLugar(select, valores, vacio) {
  select.innerHTML = '';
  const primera = document.createElement('option');
  primera.value = '';
  primera.textContent = vacio;
  select.append(primera);
  for (const valor of valores) {
    const opcion = document.createElement('option');
    opcion.value = valor;
    opcion.textContent = valor;
    select.append(opcion);
  }
}

function asegurarValor(select, valor) {
  if (!valor) return;
  if ([...select.options].some((opcion) => opcion.value === valor)) return;
  const opcion = document.createElement('option');
  opcion.value = valor;
  opcion.textContent = valor;
  select.append(opcion);
}

// Barrios de un municipio; sin municipio, todos agrupados por municipio.
function llenarBarrios(municipio, actual = '') {
  const select = $('f-zona');
  const grupos = municipio
    ? [[municipio, barriosDe(municipio)]]
    : MUNICIPIOS.map((m) => [m.nombre, barriosDe(m.nombre)]).filter(([, lista]) => lista.length > 0);
  select.innerHTML = '';
  const primera = document.createElement('option');
  primera.value = '';
  primera.textContent = municipio ? 'Elegir barrio' : 'Elegir municipio y barrio';
  select.append(primera);
  for (const [nombre, barrios] of grupos) {
    if (barrios.length === 0) continue;
    const grupo = document.createElement('optgroup');
    grupo.label = nombre;
    for (const barrio of barrios) {
      const opcion = document.createElement('option');
      opcion.value = barrio.nombre;
      opcion.textContent = barrio.nombre;
      grupo.append(opcion);
    }
    select.append(grupo);
  }
  if (actual) asegurarValor(select, actual);
  select.value = actual;
}

function prepararLugares() {
  opcionesLugar($('f-municipio'), MUNICIPIOS.map((m) => m.nombre), 'Elegir municipio');
  llenarBarrios('');
  $('f-municipio').addEventListener('change', () => {
    llenarBarrios($('f-municipio').value);
  });
}

function escribirFicha(inmueble) {
  $('f-ref').value = idPublico(inmueble.ref);
  $('f-titulo').value = inmueble.titulo || '';
  $('f-tipo').value = inmueble.tipo || 'casa';
  $('f-operacion').value = inmueble.operacion || 'venta';
  $('f-precio').value = Number.isFinite(inmueble.precio) ? inmueble.precio : '';
  const municipio = inmueble.municipio || '';
  asegurarValor($('f-municipio'), municipio);
  $('f-municipio').value = municipio;
  llenarBarrios(municipio, inmueble.zona || '');
  $('f-habitaciones').value = Number.isFinite(inmueble.habitaciones) ? inmueble.habitaciones : 0;
  $('f-banos').value = Number.isFinite(inmueble.banos) ? inmueble.banos : 0;
  $('f-metros').value = Number.isFinite(inmueble.metros) ? inmueble.metros : 0;
  $('f-plantas').value = Number.isFinite(inmueble.plantas) ? inmueble.plantas : 0;
  $('f-electricidad').value = ELECTRICIDAD.includes(inmueble.electricidad) ? inmueble.electricidad : 'frecuentes';
  $('f-gas').checked = inmueble.gasCalle === true;
  $('f-telefono').checked = inmueble.telefonoFijo === true;
  $('f-cisterna').checked = inmueble.cisterna === true;
  const caracteristicas = Array.isArray(inmueble.caracteristicas) ? inmueble.caracteristicas.map((c) => String(c)) : [];
  const conocidas = new Set(CARACTERISTICAS_COMUNES.map(normalizarTexto));
  const marcadas = new Set(caracteristicas.map(normalizarTexto));
  for (const casilla of document.querySelectorAll('#f-caracteristicas input[type="checkbox"]')) {
    casilla.checked = marcadas.has(normalizarTexto(casilla.value));
  }
  $('f-caracteristicas-otras').value = caracteristicas
    .filter((texto) => !conocidas.has(normalizarTexto(texto)))
    .join(', ');
  $('f-descripcion').value = inmueble.descripcion || '';
  $('f-destacado').checked = inmueble.destacado === true;
  $('f-masbuscada').checked = inmueble.masBuscada === true;
  $('f-alta').value = inmueble.alta || '';
  $('f-estado').value = inmueble.estado || 'disponible';
  $('f-asesor').value = inmueble.asesor || 'Laura Patiño';
  $('f-whatsapp').value = inmueble.whatsapp || '5350524448';
  $('f-anio').value = Number.isInteger(inmueble.anioConstruccion) ? inmueble.anioConstruccion : '';
  $('f-documentos').value = typeof inmueble.documentos === 'string' ? inmueble.documentos : '';
  $('f-forma-pago').value = typeof inmueble.formaPago === 'string' ? inmueble.formaPago : '';
  $('f-negociable').checked = inmueble.negociable === true;
  $('f-video').value = typeof inmueble.video === 'string' ? inmueble.video : '';
  $('f-plano').value = typeof inmueble.plano === 'string' ? inmueble.plano : '';
  actualizarBotonVendido();
}

function leerFicha() {
  const idEscrito = $('f-ref').value.trim();
  const zona = $('f-zona').value.trim();
  const municipioElegido = $('f-municipio').value.trim();
  const municipio = municipioElegido || (BARRIOS.find((b) => b.nombre === zona)?.municipio || '');
  const ficha = {
    ref: /^\d+$/.test(idEscrito) ? `REF-${idEscrito.padStart(3, '0')}` : idEscrito,
    titulo: $('f-titulo').value.trim(),
    tipo: $('f-tipo').value,
    operacion: $('f-operacion').value,
    precio: entero($('f-precio').value),
    zona,
    municipio,
    habitaciones: entero($('f-habitaciones').value),
    banos: entero($('f-banos').value),
    metros: entero($('f-metros').value),
    plantas: entero($('f-plantas').value),
    gasCalle: $('f-gas').checked,
    telefonoFijo: $('f-telefono').checked,
    cisterna: $('f-cisterna').checked,
    electricidad: $('f-electricidad').value,
    caracteristicas: [
      ...[...document.querySelectorAll('#f-caracteristicas input[type="checkbox"]:checked')].map((casilla) => casilla.value),
      ...$('f-caracteristicas-otras').value.split(',').map((texto) => texto.trim()).filter(Boolean)
    ].filter((valor, i, lista) => lista.findIndex((otro) => normalizarTexto(otro) === normalizarTexto(valor)) === i),
    descripcion: $('f-descripcion').value.trim(),
    fotos: [],
    destacado: $('f-destacado').checked,
    masBuscada: $('f-masbuscada').checked,
    alta: $('f-alta').value,
    estado: $('f-estado').value,
    asesor: $('f-asesor').value.trim(),
    whatsapp: $('f-whatsapp').value.replace(/\D/g, ''),
    demo: false
  };
  const anioTexto = $('f-anio').value.trim();
  if (anioTexto) ficha.anioConstruccion = entero(anioTexto);
  for (const [id, campo] of [['f-documentos', 'documentos'], ['f-forma-pago', 'formaPago'], ['f-video', 'video'], ['f-plano', 'plano']]) {
    const valor = $(id).value.trim();
    if (valor) ficha[campo] = valor;
  }
  if ($('f-negociable').checked) ficha.negociable = true;
  return ficha;
}

function actualizarBotonVendido() {
  const vendido = $('f-estado').value === 'vendido';
  $('btn-vendido').textContent = vendido ? 'Marcar disponible' : 'Marcar vendido';
}

function abrirFormulario(indice) {
  indiceEditando = indice;
  ocultarErrores();
  avisar('', 'info');

  const inmueble = indice >= 0 ? catalogo[indice] : inmuebleVacio();
  $('form-titulo').textContent = indice >= 0
    ? `Editar ID ${idPublico(inmueble.ref)}`
    : 'Nuevo inmueble';
  $('btn-borrar').hidden = indice < 0;
  escribirFicha(inmueble);

  fotos = (inmueble.fotos || []).map((nombre) => ({
    tipo: 'repo',
    nombre,
    rutaRef: inmueble.ref,
    url: `../fotos/${encodeURIComponent(inmueble.ref)}/${encodeURIComponent(nombreMini(nombre))}`,
    principal: null,
    mini: null
  }));
  pintarFotos();

  $('f-fotos').value = '';
  $('vista-lista').hidden = true;
  $('vista-form').hidden = false;
  $('vista-form').scrollIntoView({ block: 'start' });
  $('f-titulo').focus();
}

function pintarFotos() {
  const lista = $('fotos-lista');
  lista.textContent = '';
  $('fotos-vacio').hidden = fotos.length > 0;

  fotos.forEach((foto, i) => {
    const item = crear('li', 'foto');
    const marco = crear('div', 'foto-marco');
    const imagen = crear('img');
    imagen.src = foto.url;
    imagen.alt = `Foto ${i + 1}`;
    imagen.loading = 'lazy';
    marco.append(imagen);

    const pie = crear('div', 'foto-pie');
    pie.append(crear('span', 'foto-numero', i === 0 ? 'Principal' : `Foto ${i + 1}`));

    const botones = crear('div', 'foto-botones');
    const subir = crear('button', 'enlace', 'Subir');
    subir.type = 'button';
    subir.disabled = i === 0;
    subir.dataset.accion = 'subir';
    subir.dataset.indice = String(i);
    const bajar = crear('button', 'enlace', 'Bajar');
    bajar.type = 'button';
    bajar.disabled = i === fotos.length - 1;
    bajar.dataset.accion = 'bajar';
    bajar.dataset.indice = String(i);
    const quitar = crear('button', 'enlace peligro-texto', 'Quitar');
    quitar.type = 'button';
    quitar.dataset.accion = 'quitar';
    quitar.dataset.indice = String(i);

    botones.append(subir, bajar, quitar);
    pie.append(botones);
    item.append(marco, pie);
    lista.append(item);
  });
}

function moverFoto(indice, destino) {
  if (destino < 0 || destino >= fotos.length) return;
  const [foto] = fotos.splice(indice, 1);
  fotos.splice(destino, 0, foto);
  pintarFotos();
}

async function agregarFotos(archivos) {
  if (!archivos || archivos.length === 0) return;
  $('f-fotos').disabled = true;
  avisar('Preparando las fotos…', 'info');
  let fallos = 0;
  const lista = Array.from(archivos);
  const resultados = new Array(lista.length).fill(null);
  let siguiente = 0;
  const trabajador = async () => {
    while (siguiente < lista.length) {
      const indice = siguiente;
      siguiente += 1;
      try {
        resultados[indice] = await procesarArchivo(lista[indice]);
      } catch {
        fallos += 1;
      }
    }
  };
  await Promise.all(Array.from({ length: Math.min(3, lista.length) }, trabajador));
  for (const resultado of resultados) {
    if (!resultado) continue;
    const { principal, mini } = resultado;
    fotos.push({
      tipo: 'nuevo',
      nombre: '',
      rutaRef: '',
      url: URL.createObjectURL(principal),
      principal,
      mini
    });
  }
  $('f-fotos').disabled = false;
  $('f-fotos').value = '';
  pintarFotos();
  avisar(fallos > 0
    ? `No se pudieron preparar ${fallos} foto(s). Revisa que sean imágenes.`
    : 'Fotos listas. Pulsa Guardar para subirlas.', fallos > 0 ? 'error' : 'info');
}

// ---------- Guardado ----------

async function bytesDe(blob) {
  return new Uint8Array(await blob.arrayBuffer());
}

async function loteFotos(entrada, original) {
  const dir = `datos/fotos/${entrada.ref}`;
  const dirViejo = original ? `datos/fotos/${original.ref}` : null;
  const finales = entrada.fotos;
  const archivos = [];
  const contenido = new Array(fotos.length).fill(null);
  let siguiente = 0;
  const trabajador = async () => {
    while (siguiente < fotos.length) {
      const i = siguiente;
      siguiente += 1;
      const foto = fotos[i];
      const renombrada = !original || dirViejo !== dir || foto.nombre !== finales[i];
      if (foto.tipo === 'nuevo') {
        contenido[i] = {
          principal: await bytesDe(foto.principal),
          mini: await bytesDe(foto.mini)
        };
      } else if (renombrada) {
        const principal = await transporte.leerArchivo(`${dirViejo}/${foto.nombre}`);
        const mini = await transporte.leerArchivo(`${dirViejo}/${nombreMini(foto.nombre)}`);
        contenido[i] = { principal, mini };
      }
    }
  };
  await Promise.all(Array.from({ length: Math.min(4, fotos.length) }, trabajador));

  for (let i = 0; i < fotos.length; i += 1) {
    const datos = contenido[i];
    if (!datos) continue;
    archivos.push({ ruta: `${dir}/${finales[i]}`, bytes: datos.principal });
    archivos.push({ ruta: `${dir}/${nombreMini(finales[i])}`, bytes: datos.mini });
  }

  if (original) {
    const mismaCarpeta = dirViejo === dir;
    for (const nombre of original.fotos || []) {
      if (mismaCarpeta && finales.includes(nombre)) continue;
      archivos.push({ ruta: `${dirViejo}/${nombre}`, borrar: true });
      archivos.push({ ruta: `${dirViejo}/${nombreMini(nombre)}`, borrar: true });
    }
  }

  return archivos;
}

function textoCatalogo(lista) {
  return `${JSON.stringify({ inmuebles: lista }, null, 2)}\n`;
}

async function enviar(nuevoCatalogo, archivos, exito) {
  try {
    estadoGuardando(true);
    avisar('Guardando…', 'info');
    const resultado = await transporte.guardar(archivos);
    catalogo = nuevoCatalogo;
    estadoGuardando(false);
    mostrarLista();
    const mensajeExito = exito || (transporte.nombre === 'local'
      ? 'Guardado. El sitio se regeneró en sitio/.'
      : 'Guardado. El sitio se actualiza en un minuto.');
    avisar(mensajeExito, 'ok');
    return resultado;
  } catch (error) {
    estadoGuardando(false);
    avisar(error.message, 'error');
    return null;
  }
}

async function guardarFormulario() {
  if (guardando) return;
  const entrada = leerFicha();
  const original = indiceEditando >= 0 ? catalogo[indiceEditando] : null;
  entrada.fotos = fotos.map((_, i) => `${i + 1}.jpg`);
  entrada.demo = original ? original.demo === true : esDemo();

  const nuevoCatalogo = JSON.parse(JSON.stringify(catalogo));
  if (indiceEditando >= 0) nuevoCatalogo[indiceEditando] = entrada;
  else nuevoCatalogo.push(entrada);

  const errores = validarCatalogo(nuevoCatalogo, { demo: esDemo() });
  if (errores.length > 0) {
    mostrarErrores(errores);
    avisar('Revisa los datos marcados; no se envió nada.', 'error');
    return;
  }
  ocultarErrores();

  try {
    estadoGuardando(true);
    avisar('Guardando…', 'info');
    const archivos = [
      { ruta: 'datos/inmuebles.json', texto: textoCatalogo(nuevoCatalogo) },
      ...await loteFotos(entrada, original)
    ];
    await enviar(nuevoCatalogo, archivos);
  } catch (error) {
    estadoGuardando(false);
    avisar(error.message, 'error');
  }
}

async function marcarVendido() {
  if (guardando) return;
  const vendido = $('f-estado').value === 'vendido';
  const pregunta = vendido
    ? '¿Volver a marcar este inmueble como disponible? Su página reaparecerá en el sitio.'
    : '¿Marcar este inmueble como vendido? Su página saldrá del sitio.';
  if (!confirm(pregunta)) return;
  $('f-estado').value = vendido ? 'disponible' : 'vendido';
  actualizarBotonVendido();
  await guardarFormulario();
}

async function borrarInmueble() {
  if (guardando || indiceEditando < 0) return;
  const original = catalogo[indiceEditando];
  if (!confirm(`¿Borrar el inmueble ${original.ref}? Se quitará del catálogo y se borrarán sus fotos del repositorio. No se puede deshacer.`)) {
    return;
  }

  const nuevoCatalogo = catalogo.filter((_, i) => i !== indiceEditando);
  const archivos = [{ ruta: 'datos/inmuebles.json', texto: textoCatalogo(nuevoCatalogo) }];
  for (const nombre of original.fotos || []) {
    const dir = `datos/fotos/${original.ref}`;
    archivos.push({ ruta: `${dir}/${nombre}`, borrar: true });
    archivos.push({ ruta: `${dir}/${nombreMini(nombre)}`, borrar: true });
  }
  indiceEditando = -1;
  await enviar(nuevoCatalogo, archivos, 'Inmueble borrado. El sitio se actualiza en un minuto.');
}

// ---------- Arranque ----------

async function iniciar() {
  $('zona-reintentar').hidden = true;
  avisar('Cargando el catálogo…', 'info');
  try {
    const datos = await transporte.cargar();
    catalogo = datos.inmuebles;
    indiceEditando = -1;
    mostrarLista();
    avisar(`Catálogo cargado: ${catalogo.length} inmuebles.`, 'ok');
  } catch (error) {
    avisar(error.message, 'error');
    $('zona-reintentar').hidden = false;
  }
}

async function recargar() {
  if (guardando) return;
  const editando = !$('vista-form').hidden;
  if (editando && !confirm('Se perderán los cambios sin guardar de este inmueble. ¿Recargar el catálogo?')) {
    return;
  }
  await iniciar();
}

function pintarSesionPanel() {
  const caja = $('sesion-panel');
  if (!caja) return;
  if (!sesion) {
    caja.hidden = true;
    return;
  }
  caja.hidden = false;
  const nombre = sesion.nombre || sesion.usuario || 'Cuenta';
  const correo = sesion.email || '';
  if ($('sesion-panel-nombre')) $('sesion-panel-nombre').textContent = nombre;
  if ($('sesion-panel-correo')) $('sesion-panel-correo').textContent = correo;
  const avatar = $('sesion-panel-avatar');
  if (avatar) {
    avatar.replaceChildren();
    if (sesion.foto) {
      const img = document.createElement('img');
      img.src = sesion.foto;
      img.alt = '';
      img.width = 36;
      img.height = 36;
      avatar.append(img);
    } else {
      avatar.textContent = String(nombre).trim().slice(0, 1).toUpperCase() || 'C';
    }
  }
  const boton = $('sesion-panel-boton');
  if (boton) {
    boton.setAttribute('aria-label', `Menú de sesión de ${nombre}${correo ? ` (${correo})` : ''}`);
    boton.title = correo || nombre;
  }
}

function conectarMenuSesion() {
  const boton = $('sesion-panel-boton');
  const menu = $('sesion-panel-menu');
  if (!boton || !menu) return;
  const cerrar = () => {
    menu.hidden = true;
    boton.setAttribute('aria-expanded', 'false');
  };
  boton.addEventListener('click', (evento) => {
    evento.stopPropagation();
    const abrir = menu.hidden;
    menu.hidden = !abrir;
    boton.setAttribute('aria-expanded', String(abrir));
  });
  document.addEventListener('click', (evento) => {
    if (!menu.hidden && !evento.target.closest('#sesion-panel')) cerrar();
  });
  document.addEventListener('keydown', (evento) => {
    if (evento.key === 'Escape' && !menu.hidden) {
      cerrar();
      boton.focus();
    }
  });
  $('sesion-panel-salir')?.addEventListener('click', async () => {
    await cerrarSesion();
    location.href = './index.html?salir=1';
  });
}

function mostrarModo() {
  const chip = $('modo-panel');
  if (transporte.nombre === 'local') {
    $('sesion-repo').textContent = '';
    chip.textContent = 'Modo local';
    chip.title = 'Los cambios se guardan solo en este navegador';
    chip.hidden = false;
    $('btn-salir').hidden = false;
    pintarSesionPanel();
    return;
  }
  const admin = sesion.rol === 'admin';
  chip.textContent = admin ? 'Admin' : 'Consulta';
  chip.hidden = false;
  $('sesion-repo').textContent = sesion.nombre || sesion.usuario;
  $('btn-salir').hidden = false;
  pintarSesionPanel();
  for (const id of ['btn-guardar', 'btn-vendido', 'btn-borrar', 'btn-nuevo']) {
    const boton = $(id);
    if (boton) boton.disabled = !admin;
  }
}

function conectar() {
  opciones($('f-tipo'), TIPOS);
  opciones($('f-estado'), ESTADOS);
  pintarCaracteristicas();
  prepararLugares();
  mostrarModo();

  if (transporte.nombre !== 'local' && sesion.rol !== 'admin') {
    const aviso = document.createElement('p');
    aviso.className = 'aviso-solo-lectura';
    aviso.textContent = 'Modo consulta: puedes revisar el catálogo y los datos de cada inmueble. Para cambiarlos hace falta el usuario de administración.';
    $('estado-panel').before(aviso);
  }

  $('buscar').addEventListener('input', pintarLista);
  $('filtro-estado').addEventListener('change', pintarLista);
  $('btn-nuevo').addEventListener('click', () => abrirFormulario(-1));
  $('btn-recargar').addEventListener('click', recargar);
  $('btn-volver').addEventListener('click', () => {
    indiceEditando = -1;
    mostrarLista();
    avisar('', 'info');
  });
  $('btn-reintentar').addEventListener('click', iniciar);
  $('btn-salir').addEventListener('click', async () => {
    if (transporte.nombre === 'local') {
      location.replace('./index.html?salir=1');
      return;
    }
    await cerrarSesion();
    location.replace('./index.html?salir=1');
  });

  $('f-estado').addEventListener('change', actualizarBotonVendido);
  $('f-fotos').addEventListener('change', (evento) => agregarFotos([...evento.target.files]));
  $('fotos-lista').addEventListener('click', (evento) => {
    const boton = evento.target.closest('button[data-accion]');
    if (!boton) return;
    const indice = Number(boton.dataset.indice);
    if (boton.dataset.accion === 'subir') moverFoto(indice, indice - 1);
    if (boton.dataset.accion === 'bajar') moverFoto(indice, indice + 1);
    if (boton.dataset.accion === 'quitar') {
      const [foto] = fotos.splice(indice, 1);
      if (foto && foto.tipo === 'nuevo') URL.revokeObjectURL(foto.url);
      pintarFotos();
    }
  });

  $('form-inmueble').addEventListener('submit', (evento) => {
    evento.preventDefault();
    guardarFormulario();
  });
  $('btn-vendido').addEventListener('click', marcarVendido);
  $('btn-borrar').addEventListener('click', borrarInmueble);

  iniciar();
}

async function arrancar() {
  if (await esLocal()) {
    transporte = transporteLocal;
    try {
      const usuario = await sesionActual();
      if (usuario) {
        sesion = {
          usuario: usuario.$id || usuario.email || '',
          nombre: usuario.name || usuario.email || 'Cuenta',
          email: usuario.email || '',
          rol: esAdmin(usuario) ? 'admin' : 'consulta',
          foto: await leerFotoPerfil().catch(() => '')
        };
      }
    } catch {
      sesion = null;
    }
    conectar();
    return;
  }
  let usuario = null;
  try {
    usuario = await sesionActual({ forzar: true });
  } catch {
    usuario = null;
  }
  if (!usuario) {
    location.replace('./index.html');
    return;
  }
  if (!esAdmin(usuario)) {
    location.replace('../cuenta.html?destino=panel');
    return;
  }
  sesion = {
    usuario: usuario.$id || usuario.email || '',
    nombre: usuario.name || usuario.email || 'Cuenta',
    email: usuario.email || '',
    rol: 'admin',
    foto: ''
  };
  try {
    sesion.foto = await leerFotoPerfil();
  } catch {
    sesion.foto = '';
  }
  transporte = transporteRemoto;
  conectar();
}

conectarMenuSesion();
arrancar();
