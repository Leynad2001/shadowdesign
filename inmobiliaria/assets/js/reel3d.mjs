// Reel 3D de las casas más visitadas: abanico en perspectiva, sin librerías.
import { disponibles } from './filtros.mjs';
import { formatearPrecio, idPublico, slugDe } from './formato.mjs';
import { escaparAtributo, escaparHtml, marcadorFoto, variante640 } from './html.mjs';
import { icono } from './iconos.mjs';
import { leerVisitas, formatearVisitas } from './visitas.mjs';
import { cargarInmuebles, urlFotoPublica, versionCatalogo } from './datos-vivos.mjs';

const MAXIMO = 5;
// Cada cuánto avanza el reel. En el móvil la tarjeta se lee de un vistazo, así
// que un compás más lento parecía congelado; en el ordenador 5 s también se
// hacían largos. Los dos van al mismo ritmo.
const ESPERA = 3500;

function tarjetaReel(inmueble, visitas) {
  const fotos = Array.isArray(inmueble.fotos) ? inmueble.fotos.filter(Boolean) : [];
  const foto = fotos.length > 0
    ? (() => {
      const base = `./fotos/${escaparAtributo(inmueble.ref)}/`;
      const grande = base + escaparAtributo(fotos[0]);
      const pequena = base + escaparAtributo(variante640(fotos[0]));
      const publicaGrande = urlFotoPublica(inmueble.ref, fotos[0]);
      const publicaPequena = urlFotoPublica(inmueble.ref, variante640(fotos[0]));
      if (versionCatalogo() > 0 && publicaGrande && publicaPequena) {
        return `<picture><source media="(max-width: 620px)" srcset="${escaparAtributo(publicaPequena)}"><img src="${escaparAtributo(publicaGrande)}" srcset="${escaparAtributo(publicaPequena)} 640w, ${escaparAtributo(publicaGrande)} 1200w" data-respaldo="${escaparAtributo(pequena)}" sizes="(max-width: 620px) 88vw, 400px" alt="${escaparAtributo(inmueble.titulo)}" loading="lazy" decoding="async" width="1200" height="800"></picture>`;
      }
      const respaldo = escaparAtributo(publicaPequena);
      return `<picture><source media="(max-width: 620px)" srcset="${pequena}"><img src="${pequena}" srcset="${pequena} 640w, ${grande} 1200w"${respaldo ? ` data-respaldo="${respaldo}"` : ''} sizes="(max-width: 620px) 88vw, 400px" alt="${escaparAtributo(inmueble.titulo)}" loading="lazy" decoding="async" width="1200" height="800"></picture>`;
    })()
    : marcadorFoto(inmueble);
  const periodo = inmueble.operacion === 'alquiler' ? ' <span class="tarjeta__periodo">/mes</span>' : '';
  const precio = Number.isFinite(Number(inmueble.precio)) && inmueble.precio !== null && inmueble.precio !== ''
    ? escaparHtml(formatearPrecio(inmueble.precio)) + periodo
    : 'Precio a consultar';
  const zona = [...new Set([inmueble.zona, inmueble.municipio].filter(Boolean))].join(', ');
  const contador = visitas != null ? `<span class="reel__visitas">${escaparHtml(formatearVisitas(visitas))}</span>` : '';

  return `<article class="reel__tarjeta">
      <a class="reel__enlace" href="./inmueble/${escaparAtributo(slugDe(inmueble))}.html">
        <div class="reel__foto">${foto}${contador}</div>
        <div class="reel__cuerpo">
          <p class="tarjeta__precio">${precio}</p>
          <h3 class="tarjeta__titulo">${escaparHtml(inmueble.titulo)}</h3>
          <p class="tarjeta__zona">${icono('pin')}<span>${escaparHtml(zona)}</span></p>
          <p class="tarjeta__ref">ID ${escaparHtml(idPublico(inmueble.ref))}</p>
        </div>
      </a>
    </article>`;
}

/** Elige las viviendas marcadas como destacadas, ordenadas por visitas y alta. */
export function seleccionarReel(datos = [], visitas = {}, maximo = MAXIMO) {
  const porVisitas = (a, b) => (Number(visitas[b.ref]) || 0) - (Number(visitas[a.ref]) || 0);
  const porAlta = (a, b) => (Date.parse(String(b.alta || '')) || 0) - (Date.parse(String(a.alta || '')) || 0);
  const lista = disponibles(datos);
  return lista
    .filter((i) => i.masBuscada === true)
    .sort((a, b) => porVisitas(a, b) || porAlta(a, b))
    .slice(0, maximo);
}

/** Lee el catálogo en vivo (Appwrite y, si falla, el sitio publicado). */
export async function cargarCatalogo(respaldo = []) {
  return cargarInmuebles(respaldo);
}

export async function montarReel({ datos = globalThis.INMUEBLES || [] } = {}) {
  const pista = document.getElementById('reel-pista');
  if (!pista) return null;

  const candidatas = disponibles(datos);
  if (candidatas.length === 0) return null;

  const frescas = disponibles(await cargarCatalogo(candidatas));
  if (frescas.length === 0) return null;
  if (seleccionarReel(frescas, {}, MAXIMO).length === 0) {
    const seccion = document.getElementById('seccion-visitadas');
    if (seccion) seccion.hidden = true;
    pista.innerHTML = '';
    const listaPuntos = document.getElementById('reel-puntos');
    if (listaPuntos) listaPuntos.innerHTML = '';
    return null;
  }
  const ordenar = (v) => seleccionarReel(frescas, v, MAXIMO);

  let tarjetas = [];
  let ordenActual = '';
  const puntos = document.getElementById('reel-puntos');
  let activo = 0;
  let temporizador = null;
  const reducido = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

  function colocar(lista, visitas) {
    pista.innerHTML = lista.map((i) => tarjetaReel(i, visitas[i.ref] ?? null)).join('');
    tarjetas = [...pista.querySelectorAll('.reel__tarjeta')];
    ordenActual = lista.map((i) => i.ref).join('|');

    if (puntos) {
      puntos.innerHTML = tarjetas.map((_, i) => `<button type="button" class="reel__punto" aria-label="Ir a la casa ${i + 1}"${i === 0 ? ' aria-current="true"' : ''}></button>`).join('');
    }

    // Cada tarjeta es un enlace: se puede abrir cualquier inmueble del reel,
    // esté al frente o a los lados. El arrastre lateral sigue girando el reel.
    activo = 0;
    pintar();
    arrancar();
  }

  function pintar() {
    const total = tarjetas.length;
    tarjetas.forEach((tarjeta, i) => {
      let distancia = i - activo;
      if (total > 2) {
        if (distancia > total / 2) distancia -= total;
        if (distancia < -total / 2) distancia += total;
      }
      const abs = Math.abs(distancia);
      const signo = Math.sign(distancia);
      tarjeta.style.transform = `translateX(-50%) translateX(${distancia * 108}%) translateZ(${-abs * 150}px) rotateY(${-signo * 26}deg)`;
      tarjeta.style.opacity = abs > 2 ? '0' : String(1 - abs * 0.16);
      tarjeta.style.zIndex = String(50 - abs);
      tarjeta.classList.toggle('es-activa', abs === 0);
      tarjeta.setAttribute('aria-hidden', abs === 0 ? 'false' : 'true');
      tarjeta.querySelectorAll('a').forEach((a) => {
        if (abs === 0) a.removeAttribute('tabindex');
        else a.setAttribute('tabindex', '-1');
      });
    });
    if (puntos) {
      [...puntos.children].forEach((punto, i) => {
        if (i === activo) punto.setAttribute('aria-current', 'true');
        else punto.removeAttribute('aria-current');
      });
    }
  }

  function irA(indice) {
    activo = (indice + tarjetas.length) % tarjetas.length;
    pintar();
  }

  function siguiente() { irA(activo + 1); }
  function anterior() { irA(activo - 1); }

  function arrancar() {
    if (reducido || tarjetas.length < 2) return;
    parar();
    temporizador = setInterval(siguiente, ESPERA);
  }

  function parar() {
    if (temporizador) clearInterval(temporizador);
    temporizador = null;
  }

  document.getElementById('reel-prev')?.addEventListener('click', () => { anterior(); arrancar(); });
  document.getElementById('reel-next')?.addEventListener('click', () => { siguiente(); arrancar(); });

  puntos?.addEventListener('click', (evento) => {
    const boton = evento.target.closest('.reel__punto');
    if (!boton) return;
    irA([...puntos.children].indexOf(boton));
    arrancar();
  });

  pista.addEventListener('keydown', (evento) => {
    if (evento.key === 'ArrowRight') { evento.preventDefault(); siguiente(); arrancar(); }
    if (evento.key === 'ArrowLeft') { evento.preventDefault(); anterior(); arrancar(); }
  });

  let inicio = null;
  let evitarClick = false;
  pista.addEventListener('pointerdown', (evento) => { inicio = evento.clientX; evitarClick = false; parar(); });
  pista.addEventListener('pointerup', (evento) => {
    if (inicio == null) return;
    const salto = evento.clientX - inicio;
    inicio = null;
    evitarClick = Math.abs(salto) > 10;
    if (salto <= -40) siguiente();
    else if (salto >= 40) anterior();
    arrancar();
  });
  pista.addEventListener('click', (evento) => {
    if (!evitarClick) return;
    evento.preventDefault();
    evento.stopPropagation();
    evitarClick = false;
  });
  pista.addEventListener('pointercancel', () => { inicio = null; arrancar(); });
  pista.addEventListener('pointerleave', () => { inicio = null; arrancar(); });

  // En pantallas táctiles, tocar el reel dispara mouseenter y el puntero se
  // queda «encima» para siempre: el reel no vuelve a arrancar. La pausa al
  // pasar el ratón solo tiene sentido donde hay ratón de verdad.
  const hayRaton = globalThis.matchMedia?.('(hover: hover) and (pointer: fine)').matches;
  const caja = document.getElementById('reel');
  if (hayRaton) {
    caja?.addEventListener('mouseenter', parar);
    caja?.addEventListener('mouseleave', arrancar);
    caja?.addEventListener('focusin', parar);
    caja?.addEventListener('focusout', arrancar);
  }
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) parar();
    else arrancar();
  });

  colocar(ordenar({}), {});

  const visitas = await leerVisitas(frescas.map((i) => i.ref)).catch(() => ({}));
  const lista = ordenar(visitas);
  if (lista.map((i) => i.ref).join('|') !== ordenActual) {
    colocar(lista, visitas);
  } else {
    tarjetas.forEach((tarjeta, i) => {
      const foto = tarjeta.querySelector('.reel__foto');
      const valor = visitas[lista[i].ref];
      if (!foto || !Number.isFinite(Number(valor))) return;
      const texto = formatearVisitas(valor);
      const previo = foto.querySelector('.reel__visitas');
      if (previo) previo.textContent = texto;
      else foto.insertAdjacentHTML('beforeend', `<span class="reel__visitas">${escaparHtml(texto)}</span>`);
    });
  }

  return { total: tarjetas.length, irA };
}
