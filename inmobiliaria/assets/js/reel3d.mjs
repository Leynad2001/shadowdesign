// Reel 3D de las casas más visitadas: abanico en perspectiva, sin librerías.
import { disponibles } from './filtros.mjs';
import { formatearPrecio, idPublico, slugDe } from './formato.mjs';
import { escaparAtributo, escaparHtml, marcadorFoto, variante640 } from './html.mjs';
import { leerVisitas, formatearVisitas } from './visitas.mjs';

const MAXIMO = 5;
const CANDIDATAS = 12;
const ESPERA = 5000;
// En el móvil la tarjeta es más pequeña y se lee de un vistazo: si el reel
// tarda lo mismo que en el ordenador parece congelado. Avanza más seguido.
const ESPERA_MOVIL = 3500;
const pantallaMovil = globalThis.matchMedia?.('(max-width: 620px)');

function tarjetaReel(inmueble, visitas) {
  const fotos = Array.isArray(inmueble.fotos) ? inmueble.fotos.filter(Boolean) : [];
  const foto = fotos.length > 0
    ? `<img src="./fotos/${escaparAtributo(inmueble.ref)}/${escaparAtributo(variante640(fotos[0]))}" alt="${escaparAtributo(inmueble.titulo)}" loading="lazy" width="640" height="480">`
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
          <p class="tarjeta__zona">${escaparHtml(zona)}</p>
          <p class="tarjeta__ref">ID ${escaparHtml(idPublico(inmueble.ref))}</p>
        </div>
      </a>
    </article>`;
}

export async function montarReel({ datos = globalThis.INMUEBLES || [] } = {}) {
  const pista = document.getElementById('reel-pista');
  if (!pista) return null;

  const candidatas = disponibles(datos).slice(0, CANDIDATAS);
  if (candidatas.length === 0) return null;

  const porBuscada = (a, b) => (b.masBuscada ? 1 : 0) - (a.masBuscada ? 1 : 0);
  const porAlta = (a, b) => (Date.parse(String(b.alta || '')) || 0) - (Date.parse(String(a.alta || '')) || 0);
  const ordenar = (v) => [...candidatas]
    .sort((a, b) => ((Number(v[b.ref]) || 0) - (Number(v[a.ref]) || 0)) || porBuscada(a, b) || porAlta(a, b))
    .slice(0, MAXIMO);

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

    tarjetas.forEach((tarjeta, i) => {
      tarjeta.addEventListener('click', (evento) => {
        if (i !== activo) {
          evento.preventDefault();
          irA(i);
          arrancar();
        }
      });
    });

    activo = 0;
    pintar();
    arrancar();
  }

  function pintar() {
    tarjetas.forEach((tarjeta, i) => {
      const distancia = i - activo;
      const abs = Math.abs(distancia);
      const signo = Math.sign(distancia);
      tarjeta.style.transform = `translateX(-50%) translateX(${distancia * 56}%) translateZ(${-abs * 150}px) rotateY(${-signo * 34}deg) scale(${1 - abs * 0.05})`;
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
    temporizador = setInterval(siguiente, pantallaMovil?.matches ? ESPERA_MOVIL : ESPERA);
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
  pista.addEventListener('pointerdown', (evento) => { inicio = evento.clientX; parar(); });
  pista.addEventListener('pointerup', (evento) => {
    if (inicio == null) return;
    const salto = evento.clientX - inicio;
    inicio = null;
    if (salto <= -40) siguiente();
    else if (salto >= 40) anterior();
    arrancar();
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

  const visitas = await leerVisitas(candidatas.map((i) => i.ref)).catch(() => ({}));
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
