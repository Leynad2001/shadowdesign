// Asistente local de Casa a la Vista.
// No usa red, cuentas ni modelos externos: las respuestas son reglas escritas
// aquí y solo se guarda en este navegador si la persona ya lo conocía.
export const CLAVE_CHAT_PRIMERA = 'sd_chat_primera';
const TELEFONO = '5350524448';

const URL_CATALOGO = new URL('../../catalogo.html', import.meta.url).href;
const URL_COMPARAR = new URL('../../comparar.html', import.meta.url).href;
const URL_CONTACTO = new URL('../../contacto.html', import.meta.url).href;
const URL_ICONO = new URL('../img/favicon.svg', import.meta.url).href;

function enlaceWa(mensaje) {
  return `https://wa.me/${TELEFONO}?text=${encodeURIComponent(mensaje)}`;
}

const ENLACE_WA = { texto: 'Escribir por WhatsApp', href: enlaceWa('Hola, quiero información sobre las propiedades de Casa a la Vista.') };
const ENLACE_CATALOGO = { texto: 'Ver el catálogo', href: URL_CATALOGO };
const ENLACE_CONTACTO = { texto: 'Formas de contacto', href: URL_CONTACTO };

const REGLAS = [
  {
    claves: [/vender|vendo|alquilar mi|publicar mi|soy propietari|propietari/i],
    texto: 'Si quiere vender o alquilar su casa, escríbanos por WhatsApp. Primero conversamos, después visitamos y valoramos su propiedad, y solo publicamos cuando usted lo decida. Sin compromiso y sin publicar la dirección exacta.',
    enlaces: [{ texto: 'Contar mi caso por WhatsApp', href: enlaceWa('Hola, quiero vender o alquilar mi casa. ¿Me pueden orientar?') }]
  },
  {
    claves: [/buscar (una )?(casa|vivienda|apartamento)|busco|quiero comprar|comprar|encontrar/i],
    texto: 'Puede filtrar por municipio, tipo, operación y precio máximo en el catálogo. También puede recorrer el mapa de la portada para ver qué municipios tienen propiedades disponibles.',
    enlaces: [ENLACE_CATALOGO]
  },
  {
    claves: [/precio|cu[aá]nto (cuesta|vale|sale)|d[oó]lar|usd|presupuesto/i],
    texto: 'Todos los precios se publican en USD, tanto en la venta como en el alquiler. En los alquileres el importe es mensual. Cada tarjeta del catálogo muestra el precio y los metros.',
    enlaces: [ENLACE_CATALOGO]
  },
  {
    claves: [/visita|ver la casa|ver la propiedad|ver el inmueble|conocer|ense[ñn]|agendar/i],
    texto: 'Para pedir una visita, escriba por WhatsApp con el ID de la propiedad (por ejemplo, ID 001). La visita se acuerda con el propietario en el día y la hora que convengan. La dirección exacta se da cuando la visita está confirmada.',
    enlaces: [{ texto: 'Pedir una visita por WhatsApp', href: enlaceWa('Hola, quiero pedir una visita. ¿Me ayudan con una propiedad del catálogo?') }, ENLACE_CATALOGO]
  },
  {
    claves: [/reservad/i],
    texto: 'Que una propiedad esté reservada significa que hay una operación en marcha y no se están tomando nuevas visitas. Sigue visible para que sepa qué hay en el mercado, pero ya no se ofrece.',
    enlaces: [ENLACE_CATALOGO]
  },
  {
    claves: [/direcci[oó]n|ubicaci[oó]n exacta|d[oó]nde queda|d[oó]nde est[aá]/i],
    texto: 'No publicamos la dirección exacta de las propiedades. En la web aparecen la zona y el municipio; la dirección se entrega cuando la visita está confirmada, para proteger a quien vive en la casa.',
    enlaces: [ENLACE_CATALOGO]
  },
  {
    claves: [/compar|favorit/i],
    texto: 'Puede guardar favoritos y seleccionar hasta tres propiedades para comparar lado a lado desde las tarjetas del catálogo. Los favoritos se guardan en este navegador y, si entra con su correo, también en su cuenta para verlos en otros dispositivos. La lista de comparación se guarda solo en este navegador; si no aparecen, revise que no esté borrando los datos del sitio.',
    enlaces: [ENLACE_CATALOGO, { texto: 'Abrir comparador', href: URL_COMPARAR }]
  },
  {
    claves: [/zona|municipio|barrio|vedado|miramar|playa|habana|d[oó]nde/i],
    texto: 'El mapa de la portada muestra los municipios con propiedades disponibles y cuántas tiene cada uno. También puede filtrar por municipio y barrio en el catálogo.',
    enlaces: [ENLACE_CATALOGO]
  },
  {
    claves: [/horario|hora|atienden|correo|instagram|facebook|contacto|tel[eé]fono|humano|persona|hablar/i],
    texto: 'Le atiende Laura Patiño por WhatsApp, de lunes a sábado, de 9:00 a 18:00 (hora de Cuba). Correo: casaalavistainmobiliaria@gmail.com. Oficina: Calle 3ra entre C y D, La Habana.',
    enlaces: [ENLACE_WA, ENLACE_CONTACTO]
  },
  {
    claves: [/primera vez|nuevo por aqu[ií]|soy nuevo/i],
    texto: 'Si es su primera vez, bienvenido. Puedo orientarle sobre precios, visitas, zonas, cómo vender su casa y cómo comparar propiedades. ¿Por dónde quiere empezar?',
    enlaces: [ENLACE_CATALOGO]
  },
  {
    claves: [/gracias|muchas gracias/i],
    texto: 'Con gusto. Si necesita algo más, puede escribirnos por WhatsApp.',
    enlaces: [ENLACE_WA]
  },
  {
    claves: [/^(hola|buenos d[ií]as|buenas|saludos)\b/i],
    texto: 'Hola. Puedo orientarle sobre precios, visitas, zonas, cómo vender su casa y cómo comparar propiedades. ¿En qué le ayudo?',
    enlaces: []
  }
];

export const OPCIONES_CHAT = [
  'Buscar una casa',
  'Precios',
  'Pedir una visita',
  'Vender mi casa',
  'Hablar con una persona'
];

/** Respuesta local para una entrada. Devuelve { texto, enlaces }. */
export function respuestaChat(entrada = '') {
  const texto = String(entrada || '').trim();
  const normal = texto.toLowerCase();
  if (!normal) {
    return {
      texto: 'Escriba su pregunta o elija una opción. Si prefiere, también puede escribirnos por WhatsApp.',
      enlaces: [ENLACE_WA]
    };
  }
  for (const regla of REGLAS) {
    if (regla.claves.some((patron) => patron.test(normal))) {
      return { texto: regla.texto, enlaces: regla.enlaces || [] };
    }
  }
  return {
    texto: 'No quiero equivocarle: esa consulta la responde mejor una persona. Escríbanos por WhatsApp o revise el catálogo y las preguntas frecuentes de la portada.',
    enlaces: [ENLACE_WA, ENLACE_CATALOGO]
  };
}

function leerPrimera() {
  try {
    return globalThis.localStorage?.getItem(CLAVE_CHAT_PRIMERA) || '';
  } catch {
    return '';
  }
}

function guardarPrimera(valor) {
  try {
    globalThis.localStorage?.setItem(CLAVE_CHAT_PRIMERA, valor);
  } catch {
    // sin almacenamiento: se pregunta de nuevo en la próxima visita
  }
}

function crearInterfaz() {
  const caja = document.createElement('div');
  caja.className = 'chat';
  caja.id = 'chat-casa';
  caja.innerHTML = `
    <div class="chat__aviso" id="chat-aviso" hidden>
      <span class="chat__aviso-logo" aria-hidden="true"><img src="${URL_ICONO}" alt="" width="34" height="34"></span>
      <div>
        <p>¿Es su primera vez en Casa a la Vista?</p>
        <div class="chat__aviso-acciones">
          <button type="button" class="chat__aviso-si" data-chat-primera="si">Sí, es mi primera vez</button>
          <button type="button" class="chat__aviso-no" data-chat-primera="no">Ya lo conozco</button>
        </div>
      </div>
    </div>
    <button type="button" class="chat__lanzador" id="chat-lanzador" aria-expanded="false" aria-controls="chat-panel" aria-label="Abrir el asistente de Casa a la Vista">
      <span class="chat__lanzador-logo" aria-hidden="true"><img src="${URL_ICONO}" alt="" width="32" height="32"></span>
      <span class="chat__lanzador-punto" aria-hidden="true"></span>
    </button>
    <section class="chat__panel" id="chat-panel" role="dialog" aria-modal="false" aria-labelledby="chat-titulo" hidden>
      <header class="chat__cabecera">
        <span class="chat__bot" aria-hidden="true">
          <img src="${URL_ICONO}" alt="" width="30" height="30">
          <span class="chat__bot-punto"></span>
        </span>
        <div class="chat__cabecera-texto">
          <strong id="chat-titulo">Asistente de Casa a la Vista</strong>
          <span><i class="chat__en-linea" aria-hidden="true"></i>En línea · responde al instante</span>
        </div>
        <button type="button" class="chat__cerrar" id="chat-cerrar" aria-label="Cerrar el asistente">
          <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" focusable="false"><path d="M6 6l12 12M18 6 6 18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>
        </button>
      </header>
      <div class="chat__hilo" id="chat-hilo" role="log" aria-live="polite" aria-relevant="additions"></div>
      <div class="chat__opciones" id="chat-opciones" aria-label="Preguntas frecuentes"></div>
      <form class="chat__form" id="chat-form">
        <label class="visualmente-oculto" for="chat-entrada">Escriba su pregunta</label>
        <input id="chat-entrada" name="entrada" type="text" autocomplete="off" placeholder="Escriba su pregunta…" maxlength="180">
        <button type="submit" aria-label="Enviar mensaje">
          <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" focusable="false"><path d="M4 12 20 4l-3.5 16-4.8-6.2L4 12z" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round"/></svg>
          <span>Enviar</span>
        </button>
      </form>
      <p class="chat__privacidad">Asistente virtual de Casa a la Vista. Las respuestas se generan en este navegador y no salen de él.</p>
    </section>`;

  document.body.append(caja);
  return caja;
}

/** Crea el asistente en la página. Se llama una sola vez desde nav.mjs. */
export function iniciarChatbot() {
  if (typeof document === 'undefined' || document.getElementById('chat-casa')) return;

  const caja = crearInterfaz();
  const lanzador = caja.querySelector('#chat-lanzador');
  const panel = caja.querySelector('#chat-panel');
  const aviso = caja.querySelector('#chat-aviso');
  const hilo = caja.querySelector('#chat-hilo');
  const opciones = caja.querySelector('#chat-opciones');
  const formulario = caja.querySelector('#chat-form');
  const entrada = caja.querySelector('#chat-entrada');
  const cerrar = caja.querySelector('#chat-cerrar');
  let ultimoFoco = null;
  let bienvenidaPuesta = false;

  const irAlFinal = () => { hilo.scrollTop = hilo.scrollHeight; };
  const burbuja = (texto, tipo) => {
    const parrafo = document.createElement('p');
    parrafo.className = `chat__mensaje chat__mensaje--${tipo}`;
    parrafo.textContent = texto;
    if (tipo === 'bot') {
      const fila = document.createElement('div');
      fila.className = 'chat__fila chat__fila--bot';
      const avatar = document.createElement('span');
      avatar.className = 'chat__avatar';
      avatar.setAttribute('aria-hidden', 'true');
      avatar.innerHTML = `<img src="${URL_ICONO}" alt="" width="24" height="24">`;
      fila.append(avatar, parrafo);
      hilo.append(fila);
    } else {
      hilo.append(parrafo);
    }
  };
  const pintarEnlaces = (enlaces = []) => {
    if (!enlaces.length) return;
    const fila = document.createElement('div');
    fila.className = 'chat__enlaces';
    for (const enlace of enlaces) {
      const a = document.createElement('a');
      a.className = 'chat__enlace';
      a.href = enlace.href;
      a.textContent = enlace.texto;
      if (/^https?:\/\//i.test(enlace.href) && !enlace.href.startsWith(location.origin)) {
        a.target = '_blank';
        a.rel = 'noopener noreferrer';
      }
      fila.append(a);
    }
    hilo.append(fila);
  };
  let cola = Promise.resolve();
  const responder = (texto) => {
    const limpio = String(texto || '').trim();
    if (!limpio) return;
    burbuja(limpio, 'usuario');
    const respuesta = respuestaChat(limpio);
    irAlFinal();
    cola = cola.then(() => new Promise((resolver) => {
      const escribiendo = document.createElement('div');
      escribiendo.className = 'chat__fila chat__fila--bot chat__escribiendo';
      escribiendo.setAttribute('aria-label', 'El asistente está escribiendo');
      escribiendo.innerHTML = `
        <span class="chat__avatar" aria-hidden="true"><img src="${URL_ICONO}" alt="" width="24" height="24"></span>
        <span class="chat__puntos" aria-hidden="true"><i></i><i></i><i></i></span>`;
      hilo.append(escribiendo);
      irAlFinal();
      setTimeout(() => {
        escribiendo.remove();
        burbuja(respuesta.texto, 'bot');
        pintarEnlaces(respuesta.enlaces);
        irAlFinal();
        resolver();
      }, 520);
    }));
  };
  const enfocable = (el) => el instanceof HTMLElement && el.isConnected && el.getClientRects().length > 0;
  const abrir = () => {
    const activo = document.activeElement;
    // Si se abre desde el aviso de primera visita, ese botón desaparece:
    // al cerrar conviene devolver el foco al lanzador, no a un nodo oculto.
    ultimoFoco = enfocable(activo) && !caja.contains(activo) ? activo : null;
    panel.hidden = false;
    lanzador.setAttribute('aria-expanded', 'true');
    lanzador.hidden = true;
    if (!bienvenidaPuesta) {
      const primera = leerPrimera();
      burbuja(primera === 'si'
        ? '¡Bienvenido! Puedo orientarle con precios, visitas, zonas, cómo vender su casa y cómo comparar. ¿Qué necesita?'
        : 'Hola. Soy el asistente de Casa a la Vista. ¿En qué le ayudo?', 'bot');
      bienvenidaPuesta = true;
    }
    entrada.focus();
    irAlFinal();
  };
  const cerrarPanel = () => {
    panel.hidden = true;
    lanzador.hidden = false;
    lanzador.setAttribute('aria-expanded', 'false');
    (enfocable(ultimoFoco) ? ultimoFoco : lanzador).focus();
  };

  for (const opcion of OPCIONES_CHAT) {
    const boton = document.createElement('button');
    boton.type = 'button';
    boton.className = 'chat__opcion';
    boton.textContent = opcion;
    boton.addEventListener('click', () => responder(opcion));
    opciones.append(boton);
  }

  lanzador.addEventListener('click', abrir);
  cerrar.addEventListener('click', cerrarPanel);
  panel.addEventListener('keydown', (evento) => {
    if (evento.key === 'Escape') {
      evento.preventDefault();
      cerrarPanel();
    }
  });
  formulario.addEventListener('submit', (evento) => {
    evento.preventDefault();
    const texto = entrada.value.trim();
    if (!texto) return;
    entrada.value = '';
    responder(texto);
  });

  document.querySelectorAll('[data-chat-primera]').forEach((boton) => {
    boton.addEventListener('click', () => {
      const valor = boton.getAttribute('data-chat-primera') === 'si' ? 'si' : 'no';
      guardarPrimera(valor);
      aviso.hidden = true;
      if (valor === 'si') abrir();
    });
  });

  if (!leerPrimera()) aviso.hidden = false;
}
