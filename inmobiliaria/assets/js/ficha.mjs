// Acciones de la ficha: visitas, favorito, comparar, compartir y pedir visita.
import { formatearVisitas, sumarVisita } from './visitas.mjs';
import { alternarComparado, alternarFavorito, esComparado, esFavorito } from './favoritos.mjs';
import { actualizarBarraComparar } from './comparar-barra.mjs';
import { avisarFavoritos, EVENTO_FAVORITOS, sincronizarFavoritos } from './cuenta.mjs';
import { formatearPrecio, haceCuanto } from './formato.mjs';
import { cargarInmuebles } from './datos-vivos.mjs';
import { actualizarFichaViva } from './ficha-viva.mjs';

/** Refresca precio, asesor y WhatsApp con el catálogo vivo del panel. */
async function actualizarEnVivo(raiz, ref) {
  if (!ref) return;
  const lista = await cargarInmuebles([]);
  const inmueble = lista.find((item) => item && item.ref === ref) || null;
  if (!inmueble) return;
  const precio = raiz.querySelector('.ficha-precio');
  if (precio && inmueble.precio != null) precio.textContent = formatearPrecio(inmueble.precio);
  const nombre = raiz.querySelector('.ficha-asesor__nombre');
  if (nombre && inmueble.asesor) nombre.textContent = inmueble.asesor;
  const whatsapp = String(inmueble.whatsapp || '').replace(/\D/g, '');
  if (!whatsapp) return;
  const formulario = document.getElementById('ficha-pedir');
  if (formulario) formulario.setAttribute('data-whatsapp', whatsapp);
  const consultar = raiz.querySelector('.btn-whatsapp');
  if (consultar) {
    try {
      const url = new URL(consultar.href);
      url.pathname = `/${whatsapp}`;
      consultar.href = url.toString();
    } catch {
      // Si el enlace no es una URL válida se deja como está.
    }
  }
}

/** Animación breve de latido al pulsar el corazón, reiniciable en clics rápidos. */
const temporizadoresLatido = new WeakMap();

function latirCorazon(boton) {
  if (!boton || !boton.classList) return;
  const previo = temporizadoresLatido.get(boton);
  if (previo) {
    clearTimeout(previo.timer);
    previo.svg?.removeEventListener('animationend', previo.limpiar);
  }
  boton.classList.remove('es-latido');
  // Fuerza reflujo para reiniciar la animación CSS en clics seguidos.
  void boton.offsetWidth;
  boton.classList.add('es-latido');
  const svg = boton.querySelector('.icono');
  const limpiar = () => {
    boton.classList.remove('es-latido');
    const actual = temporizadoresLatido.get(boton);
    if (actual) {
      clearTimeout(actual.timer);
      temporizadoresLatido.delete(boton);
    }
    svg?.removeEventListener('animationend', limpiar);
  };
  svg?.addEventListener('animationend', limpiar);
  const timer = setTimeout(limpiar, 450);
  temporizadoresLatido.set(boton, { timer, limpiar, svg });
}

function textoBoton(boton, dentro, dentroTexto, fueraTexto) {
  boton.setAttribute('aria-pressed', dentro ? 'true' : 'false');
  boton.classList.toggle('es-activo', dentro);
  const etiqueta = boton.querySelector('.btn__texto');
  if (etiqueta) etiqueta.textContent = dentro ? dentroTexto : fueraTexto;
}

function iniciarGaleria() {
  const caja = document.querySelector('[data-galeria]');
  if (!caja) return;
  const img = caja.querySelector('[data-galeria-img]');
  const fuente = caja.querySelector('picture > source');
  const cuenta = caja.querySelector('[data-galeria-cuenta]');
  let fotos = [];
  let fotos640 = [];
  let fotosEstaticas = [];
  let fotos640Estaticas = [];
  try {
    fotos = JSON.parse(caja.getAttribute('data-fotos') || '[]');
    fotos640 = JSON.parse(caja.getAttribute('data-fotos-640') || '[]');
    fotosEstaticas = JSON.parse(caja.getAttribute('data-fotos-estaticas') || '[]');
    fotos640Estaticas = JSON.parse(caja.getAttribute('data-fotos-640-estaticas') || '[]');
  } catch {
    fotos = [];
    fotos640 = [];
    fotosEstaticas = [];
    fotos640Estaticas = [];
  }
  if (!img || fotos.length < 2) return;

  const thumbs = [...document.querySelectorAll('[data-galeria-thumb]')];
  let actual = 0;

  const pintar = (indice) => {
    actual = (indice + fotos.length) % fotos.length;
    img.src = fotos[actual];
    if (fotosEstaticas[actual]) {
      img.setAttribute('data-respaldo', fotosEstaticas[actual]);
      delete img.dataset.respaldoHecho;
    }
    if (fotos640[actual]) img.srcset = `${fotos640[actual]} 640w, ${fotos[actual]} 1200w`;
    if (fuente && fotos640[actual]) fuente.srcset = fotos640[actual];
    const base = img.alt.replace(/ - foto \d+$/, '');
    img.alt = `${base} - foto ${actual + 1}`;
    if (cuenta) cuenta.textContent = `${actual + 1} / ${fotos.length}`;
    thumbs.forEach((thumb, n) => thumb.classList.toggle('es-activa', n === actual));
  };

  caja.querySelector('[data-galeria-prev]')?.addEventListener('click', () => pintar(actual - 1));
  caja.querySelector('[data-galeria-next]')?.addEventListener('click', () => pintar(actual + 1));
  thumbs.forEach((thumb, n) => thumb.addEventListener('click', () => pintar(n)));
  caja.addEventListener('keydown', (evento) => {
    if (evento.key === 'ArrowLeft') {
      pintar(actual - 1);
      evento.preventDefault();
    } else if (evento.key === 'ArrowRight') {
      pintar(actual + 1);
      evento.preventDefault();
    }
  });
}

export async function compartir({ titulo = '', texto = '', url = location.href } = {}) {
  if (navigator.share) {
    try {
      await navigator.share({ title: titulo, text: texto, url });
      return 'compartido';
    } catch {
      // el usuario canceló: se intenta copiar
    }
  }
  try {
    await navigator.clipboard.writeText(url);
    return 'copiado';
  } catch {
    return 'sin-copiar';
  }
}

export function iniciarFicha(raiz = document.querySelector('[data-ficha]')) {
  if (!raiz) return;

  for (const sello of raiz.querySelectorAll('[data-publicado]')) {
    const cuando = haceCuanto(sello.getAttribute('datetime'));
    if (cuando) sello.textContent = cuando;
  }

  iniciarGaleria();

  const ref = raiz.getAttribute('data-ref') || '';
  const id = raiz.getAttribute('data-id') || ref;
  const titulo = raiz.getAttribute('data-titulo') || document.title;
  actualizarEnVivo(raiz, ref);

  const visitas = document.getElementById('ficha-visitas');
  if (visitas) {
    sumarVisita(ref).then((numero) => {
      const texto = formatearVisitas(numero);
      visitas.textContent = texto ? `${texto} de esta vivienda` : '';
    }).catch(() => {});
  }

  const favorito = document.querySelector('[data-accion="favorito"]');
  if (favorito) {
    const refrescarFavorito = () => textoBoton(favorito, esFavorito(id), 'Guardado', 'Guardar');
    refrescarFavorito();
    favorito.addEventListener('click', () => {
      const { dentro } = alternarFavorito(id);
      textoBoton(favorito, dentro, 'Guardado', 'Guardar');
      sincronizarFavoritos();
      avisarFavoritos();
      latirCorazon(favorito);
    });
    document.addEventListener(EVENTO_FAVORITOS, refrescarFavorito);
    window.addEventListener('storage', refrescarFavorito);
  }

  const comparar = document.querySelector('[data-accion="comparar"]');
  if (comparar) {
    textoBoton(comparar, esComparado(id), 'En la comparación', 'Comparar');
    comparar.addEventListener('click', () => {
      const { dentro } = alternarComparado(id);
      textoBoton(comparar, dentro, 'En la comparación', 'Comparar');
      actualizarBarraComparar();
      const aviso = document.getElementById('comparar-aviso');
      if (aviso) {
        aviso.hidden = false;
        aviso.innerHTML = dentro
          ? 'Añadido a la comparación. <a href="../comparar.html">Ver comparación</a>'
          : 'Quitado de la comparación.';
      }
    });
  }

  const botonCompartir = document.querySelector('[data-accion="compartir"]');
  if (botonCompartir) {
    botonCompartir.addEventListener('click', async () => {
      const resultado = await compartir({ titulo, texto: titulo, url: location.href });
      const aviso = document.getElementById('compartir-aviso');
      if (!aviso) return;
      aviso.hidden = false;
      aviso.textContent = resultado === 'copiado'
        ? 'Enlace copiado al portapapeles.'
        : resultado === 'compartido'
          ? 'Enlace compartido.'
          : `Copia este enlace: ${location.href}`;
    });
  }

  const formulario = document.getElementById('ficha-pedir');
  if (formulario) {
    formulario.addEventListener('submit', (evento) => {
      evento.preventDefault();
      const datos = new FormData(formulario);
      const nombre = String(datos.get('nombre') || '').trim();
      const dia = String(datos.get('dia') || '').trim();
      const hora = String(datos.get('hora') || '').trim();
      const cuando = [dia, hora].filter(Boolean).join(' a las ');
      const mensaje = [
        `Hola, soy ${nombre || 'un interesado'}.`,
        `Quisiera visitar la propiedad con ID ${id} (${titulo}).`,
        cuando ? `Me viene bien el ${cuando}.` : '¿Qué día y hora le vienen bien?',
        'Entiendo que la visita se acuerda con el propietario.'
      ].join(' ');
      const numero = formulario.getAttribute('data-whatsapp') || '';
      const url = `https://wa.me/${numero}?text=${encodeURIComponent(mensaje)}`;
      window.open(url, '_blank', 'noopener');
    });
  }
}

async function arrancarFicha() {
  let raiz = document.querySelector('[data-ficha]');
  if (!raiz) return;
  try {
    await actualizarFichaViva(raiz);
  } catch {
    // si falla la actualización en vivo queda la ficha estática
  }
  raiz = document.querySelector('[data-ficha]');
  if (raiz) iniciarFicha(raiz);
  document.querySelectorAll('[data-reveal]:not(.es-visible)').forEach((el) => el.classList.add('es-visible'));
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', arrancarFicha, { once: true });
} else {
  arrancarFicha();
}
