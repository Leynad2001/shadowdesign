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

const URL_QUIENES = new URL('../../quienes-somos.html', import.meta.url).href;

const MUNICIPIOS = [
  [/\bvedado\b/, 'Vedado', 'Plaza de la Revolución'],
  [/\bmiramar\b/, 'Miramar', 'Playa'],
  [/\bplaya\b/, 'Playa', 'Playa'],
  [/centro habana/, 'Centro Habana', 'Centro Habana'],
  [/habana vieja/, 'La Habana Vieja', 'La Habana Vieja'],
  [/\bcerro\b/, 'Cerro', 'Cerro'],
  [/marianao/, 'Marianao', 'Marianao'],
  [/boyeros/, 'Boyeros', 'Boyeros'],
  [/diez de octubre/, 'Diez de Octubre', 'Diez de Octubre'],
  [/la lisa/, 'La Lisa', 'La Lisa'],
  [/plaza de la revolucion/, 'Plaza de la Revolución', 'Plaza de la Revolución'],
  [/habana del este/, 'Habana del Este', 'Habana del Este']
];

const normalizar = (texto) => String(texto || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');

function detectarZona(consulta) {
  for (const [patron, nombre, municipio] of MUNICIPIOS) {
    if (patron.test(consulta)) return { nombre, municipio };
  }
  return null;
}

function enlaceZona(municipio, nombre) {
  const nombreVisible = municipio === nombre ? municipio : nombre + ' (' + municipio + ')';
  return { texto: 'Ver propiedades en ' + nombreVisible, href: URL_CATALOGO + '?municipio=' + encodeURIComponent(municipio) };
}

const REGLAS = [
  {
    id: 'identidad',
    prioridad: 12,
    claves: [/quien eres|que eres|como te llamas|tu nombre|eres un bot|eres humano|eres una ia|eres robot|que puedes hacer|en que me puedes ayudar|que sabes|como funcionas|como te llamas|presentate/],
    respuestas: [
      {
        texto: 'Soy Hogart, el asistente virtual de Casa a la Vista. Puedo orientarle sobre precios, zonas, visitas, compra, alquiler, venta, documentos, cuenta y contacto. Respondo aquí mismo, sin enviar sus datos fuera de este navegador.',
        enlaces: [ENLACE_CATALOGO, ENLACE_CONTACTO]
      },
      {
        texto: 'Me llamo Hogart y trabajo para Casa a la Vista. Le ayudo a encontrar propiedades, entender precios y zonas, pedir visitas, vender su casa o saber cómo comprar. Pregúnteme lo que necesite.',
        enlaces: [ENLACE_CATALOGO]
      }
    ]
  },
  {
    id: 'vender',
    prioridad: 14,
    claves: [/vender|vendo|vender mi|alquilar mi|alquiler mi|publicar mi|publicar una propiedad|poner en venta|soy propietari|propietari|valorar|tasar|tasacion|comision|cuanto cobran por vender/],
    respuestas: [
      {
        texto: 'Si quiere vender o alquilar su casa, escríbanos por WhatsApp. Primero conversamos, después visitamos y valoramos su propiedad, y solo publicamos cuando usted lo decida. Sin compromiso y sin publicar la dirección exacta.',
        enlaces: [{ texto: 'Contar mi caso por WhatsApp', href: enlaceWa('Hola, quiero vender o alquilar mi casa. ¿Me pueden orientar?') }]
      },
      {
        texto: 'Para vender o alquilar su propiedad, lo más fácil es escribirnos por WhatsApp y contarnos la zona, el tipo de inmueble y sus condiciones. Coordinamos una visita, le orientamos sobre el precio y decidimos juntos si se publica.',
        enlaces: [{ texto: 'Hablar de mi propiedad por WhatsApp', href: enlaceWa('Hola, quiero vender o alquilar mi propiedad. ¿Me orientan?') }, ENLACE_CONTACTO]
      }
    ]
  },
  {
    id: 'propiedad_id',
    prioridad: 13,
    claves: [/ref[- ]?\d{1,3}|\bid\s*\d{1,3}\b|\bpropiedad\s+\d{1,3}\b|\bnumero\s+\d{1,3}\b/],
    respuestas: [
      {
        texto: 'Para revisar una propiedad concreta, busque su ID en el catálogo o escríbanos por WhatsApp con ese número (por ejemplo, ID 001). Así le enviamos fotos, precio y disponibilidad actualizados.',
        enlaces: [ENLACE_CATALOGO, { texto: 'Consultar una propiedad por WhatsApp', href: enlaceWa('Hola, quiero información de una propiedad del catálogo.') }]
      }
    ]
  },
  {
    id: 'horario_contacto',
    prioridad: 12,
    claves: [/horario|hora de atencion|a que hora|atienden|correo|email|instagram|facebook|contacto|telefono|llamar|whatsapp|humano|persona real|hablar con|asesor|agente|laura|oficina|numero de contacto/],
    respuestas: [
      {
        texto: 'Le atiende Laura Patiño por WhatsApp, de lunes a sábado, de 9:00 a 18:00 (hora de Cuba). Correo: casaalavistainmobiliaria@gmail.com. Oficina: Calle 3ra entre C y D, La Habana.',
        enlaces: [ENLACE_WA, ENLACE_CONTACTO]
      },
      {
        texto: 'Puede escribirnos por WhatsApp al +53 5052 4448, de lunes a sábado entre 9:00 y 18:00 (hora de Cuba), o al correo casaalavistainmobiliaria@gmail.com. También atendemos en la oficina, Calle 3ra entre C y D, La Habana.',
        enlaces: [ENLACE_WA, ENLACE_CONTACTO]
      }
    ]
  },
  {
    id: 'direccion',
    prioridad: 11,
    claves: [/direccion|donde queda|donde esta|ubicacion exacta|que calle|numero de casa|calle de la propiedad/],
    respuestas: [
      {
        texto: 'No publicamos la dirección exacta de las propiedades. En la web aparecen la zona y el municipio; la dirección se entrega cuando la visita está confirmada, para proteger a quien vive en la casa.',
        enlaces: [ENLACE_CATALOGO]
      },
      {
        texto: 'Por seguridad de los propietarios, la dirección exacta no se muestra en el sitio. Primero se acuerda la visita por WhatsApp y, una vez confirmada, le compartimos la dirección.',
        enlaces: [ENLACE_WA, ENLACE_CATALOGO]
      }
    ]
  },
  {
    id: 'visita',
    prioridad: 11,
    claves: [/visita|visitar|ver la casa|ver la propiedad|ver el inmueble|conocer la propiedad|ensenar|agendar|cita|recorrido|tour/],
    respuestas: [
      {
        texto: 'Para pedir una visita, escriba por WhatsApp con el ID de la propiedad (por ejemplo, ID 001). La visita se acuerda con el propietario en el día y la hora que convengan. La dirección exacta se da cuando la visita está confirmada.',
        enlaces: [{ texto: 'Pedir una visita por WhatsApp', href: enlaceWa('Hola, quiero pedir una visita. ¿Me ayudan con una propiedad del catálogo?') }, ENLACE_CATALOGO]
      },
      {
        texto: 'Las visitas se coordinan por WhatsApp: envíenos el ID de la propiedad y los días u horas que le convienen. Confirmamos con el propietario y le avisamos; la dirección exacta se comparte al confirmar la cita.',
        enlaces: [{ texto: 'Agendar una visita por WhatsApp', href: enlaceWa('Hola, quiero agendar una visita a una propiedad del catálogo.') }, ENLACE_CATALOGO]
      }
    ]
  },
  {
    id: 'precio',
    prioridad: 10,
    claves: [/precio|cuanto cuesta|cuanto vale|cuanto sale|dolar|usd|presupuesto|barato|economico|caro|carisimo|maximo|minimo|rango de precios|descuento|rebaja|negociar|cuanto piden/],
    respuestas: [
      {
        texto: 'Todos los precios se publican en USD, tanto en la venta como en el alquiler. En los alquileres el importe es mensual. Cada tarjeta del catálogo muestra el precio y los metros.',
        enlaces: [ENLACE_CATALOGO]
      },
      {
        texto: 'Los precios están en USD: en venta es el total y en alquiler es el importe mensual. En el catálogo puede filtrar por precio máximo y por operación para ajustar la búsqueda a su presupuesto. Si una propiedad le interesa, pregúntenos por WhatsApp si admite negociación.',
        enlaces: [ENLACE_CATALOGO, ENLACE_WA]
      }
    ]
  },
  {
    id: 'alquiler',
    prioridad: 9,
    claves: [/alquiler|alquilar|renta|rentar|arrendar|mensual|por mes|fianza|deposito|contrato de alquiler/],
    respuestas: [
      {
        texto: 'Para alquiler, en el catálogo puede filtrar la operación «Alquiler». El precio se muestra mensual en USD. Las condiciones del contrato, el depósito o la fianza y el tiempo de estadía se acuerdan con el propietario y se consultan por WhatsApp.',
        enlaces: [ENLACE_CATALOGO, ENLACE_WA]
      },
      {
        texto: 'Tenemos opciones de alquiler en distintos municipios. En el catálogo seleccione «Alquiler» para ver solo esos inmuebles; cada tarjeta indica el precio mensual en USD. Para requisitos del propietario, contrato o depósito, escríbanos por WhatsApp.',
        enlaces: [ENLACE_CATALOGO]
      }
    ]
  },
  {
    id: 'comprar_proceso',
    prioridad: 10,
    claves: [/como comprar|como se compra|como.*comprar|proceso.*comprar|proceso de compra|pasos para comprar|quiero comprar|requisitos para comprar|que necesito para comprar|primera compra|documentos para comprar|como adquiero/],
    respuestas: [
      {
        texto: 'En general, el proceso es: elegir las propiedades que le interesan, pedir visitas, revisar la documentación del inmueble y acordar las condiciones con el propietario. La inmobiliaria le acompaña y para temas legales conviene contar con un profesional. Escríbanos y vemos su caso.',
        enlaces: [ENLACE_WA, ENLACE_CATALOGO]
      },
      {
        texto: 'Primero filtramos según lo que busca y su presupuesto en USD, luego coordinamos visitas y revisamos los papeles del inmueble antes de cerrar cualquier trato. No damos asesoría legal; le orientamos con la operación y le recomendamos validar la documentación con un profesional. Cuéntenos qué necesita por WhatsApp.',
        enlaces: [ENLACE_WA, ENLACE_CONTACTO]
      }
    ]
  },
  {
    id: 'documentos_legal',
    prioridad: 9,
    claves: [/documento|escritura|titulo|propiedad legal|legal|notaria|abogado|tramite|contrato|papeles|registro|licencia/],
    respuestas: [
      {
        texto: 'Cada operación requiere revisar la documentación de la propiedad: titularidad, cargas y contrato. La inmobiliaria le orienta durante el proceso, pero no sustituye la asesoría de un abogado. Pregúntenos por la propiedad concreta y le decimos qué pasos siguen.',
        enlaces: [ENLACE_WA, ENLACE_CONTACTO]
      },
      {
        texto: 'Para comprar, vender o alquilar con tranquilidad conviene revisar papeles, identidad del propietario y condiciones del contrato. Escríbanos para orientarle según el caso; la revisión legal final siempre es mejor hacerla con un profesional.',
        enlaces: [ENLACE_WA]
      }
    ]
  },
  {
    id: 'financiamiento',
    prioridad: 9,
    claves: [/financiamiento|financiar|credito|prestamo|hipoteca|pago a plazos|plazos|cuotas|forma de pago|como pagar|banco|transferencia|efectivo|divisa/],
    respuestas: [
      {
        texto: 'No publicamos planes de financiamiento genéricos: las condiciones de pago se acuerdan entre el comprador, el propietario y la inmobiliaria. Escríbanos por WhatsApp y le decimos qué opciones aplican a cada propiedad.',
        enlaces: [ENLACE_WA]
      },
      {
        texto: 'Las formas de pago dependen de cada propiedad y de lo que acuerde con el propietario. Podemos orientarle por WhatsApp sobre el caso que le interese, sin compromiso.',
        enlaces: [ENLACE_WA, ENLACE_CONTACTO]
      }
    ]
  },
  {
    id: 'reservada',
    prioridad: 11,
    claves: [/reservad|reservar|apartar|senal/],
    respuestas: [
      {
        texto: 'Que una propiedad esté reservada significa que hay una operación en marcha y no se están tomando nuevas visitas. Sigue visible para que sepa qué hay en el mercado, pero ya no se ofrece.',
        enlaces: [ENLACE_CATALOGO]
      },
      {
        texto: 'Una propiedad reservada ya tiene una operación en curso. Si le interesa, podemos avisarle si vuelve a estar disponible o mostrarle otras similares. Escríbanos por WhatsApp.',
        enlaces: [ENLACE_WA, ENLACE_CATALOGO]
      }
    ]
  },
  {
    id: 'comparar_favoritos',
    prioridad: 9,
    claves: [/compar|favorit|guardar propiedad|seleccionar.*tres|lista de comparacion|mis gustos/],
    respuestas: [
      {
        texto: 'Puede guardar favoritos y seleccionar hasta tres propiedades para comparar lado a lado desde las tarjetas del catálogo. Los favoritos se guardan en este navegador y, si entra con su correo, también en su cuenta para verlos en otros dispositivos. La lista de comparación se guarda solo en este navegador; si no aparecen, revise que no esté borrando los datos del sitio.',
        enlaces: [ENLACE_CATALOGO, { texto: 'Abrir comparador', href: URL_COMPARAR }]
      },
      {
        texto: 'En el catálogo puede marcar favoritos con el corazón y añadir hasta tres propiedades al comparador. Si inicia sesión con su correo, los favoritos se sincronizan en su cuenta; la comparación queda guardada en este navegador.',
        enlaces: [{ texto: 'Abrir comparador', href: URL_COMPARAR }, ENLACE_CATALOGO]
      }
    ]
  },
  {
    id: 'cuenta',
    prioridad: 8,
    claves: [/mi cuenta|iniciar sesion|enlace magico|contrasena|perfil|registrarme|crear cuenta|borrar cuenta|mis datos|privacidad|eliminar mi cuenta/],
    respuestas: [
      {
        texto: 'Puede entrar o crear su cuenta en la página «Cuenta» con correo y contraseña, o pedir un enlace mágico al correo. Desde ahí guarda sus favoritos, cambia su nombre o foto y puede eliminar su cuenta. La contraseña la gestiona Appwrite y no la vemos.',
        enlaces: [{ texto: 'Ir a mi cuenta', href: new URL('../../cuenta.html', import.meta.url).href }]
      },
      {
        texto: 'En «Cuenta» puede iniciar sesión con su correo, pedir un enlace mágico si olvidó la contraseña y editar su perfil. Si quiere eliminar su cuenta, hágalo desde la misma página; se borran la cuenta y sus favoritos.',
        enlaces: [{ texto: 'Ir a mi cuenta', href: new URL('../../cuenta.html', import.meta.url).href }, ENLACE_CONTACTO]
      }
    ]
  },
  {
    id: 'servicios',
    prioridad: 8,
    claves: [/agua|electricidad|luz|gas|telefono|internet|cisterna|servicios|mantenimiento|reparacion|averia/],
    respuestas: [
      {
        texto: 'Cada ficha incluye los servicios disponibles de la propiedad, como agua, electricidad, gas, teléfono o cisterna. Como pueden variar de un inmueble a otro, confirme los detalles con nosotros antes de decidir.',
        enlaces: [ENLACE_CATALOGO, ENLACE_WA]
      },
      {
        texto: 'La disponibilidad de servicios (agua, luz, gas, teléfono, cisterna) se indica en la ficha de cada propiedad cuando está confirmada. Si necesita un servicio en particular, pregúntenos por la propiedad concreta.',
        enlaces: [ENLACE_WA, ENLACE_CATALOGO]
      }
    ]
  },
  {
    id: 'caracteristicas',
    prioridad: 8,
    claves: [/habitacion|cuarto|dormitorio|recamara|bano|garaje|parking|parqueo|patio|terraza|piscina|amueblad|mascota|perro|gato|capacidad|metros|area|superficie|piso|planta|balcon/],
    respuestas: [
      {
        texto: 'En cada tarjeta del catálogo puede ver tipo de inmueble, habitaciones, baños y metros. Para requisitos como mascotas, garaje, amueblado o terraza, cada propietario decide: díganos cuál es la propiedad y le confirmamos.',
        enlaces: [ENLACE_CATALOGO]
      },
      {
        texto: 'Los detalles de habitaciones, baños, metros y áreas comunes están en la ficha de cada propiedad. Si busca algo específico, como patio, piscina, garaje o que admitan mascotas, escríbanos por WhatsApp y revisamos las opciones disponibles.',
        enlaces: [ENLACE_CATALOGO, ENLACE_WA]
      }
    ]
  },
  {
    id: 'disponibilidad_destacadas',
    prioridad: 7,
    claves: [/destacad|novedades|propiedades nuevas|cuantas propiedades|cuantas hay|cuanto hay|propiedades disponibles|recientes|ultimas propiedades/],
    respuestas: [
      {
        texto: 'En la portada aparecen las propiedades destacadas, una selección que la inmobiliaria muestra para empezar a buscar. En el catálogo están todas las propiedades disponibles en este momento, con filtros por municipio, tipo, operación y precio.',
        enlaces: [ENLACE_CATALOGO]
      },
      {
        texto: 'El catálogo se actualiza con las propiedades disponibles; en la portada se muestran algunas destacadas. Puede verlas todas y filtrar por zona, tipo y presupuesto en el catálogo.',
        enlaces: [ENLACE_CATALOGO]
      }
    ]
  },
  {
    id: 'buscar_casa',
    prioridad: 7,
    claves: [/buscar|busco|encontrar|ver propiedades|ver el catalogo|catalogo|propiedades disponibles|que propiedades hay|tienes propiedades|hay casas|hay apartamentos|opciones|filtrar|filtro|mapa/],
    respuestas: [
      {
        texto: 'Puede filtrar por municipio, tipo, operación y precio máximo en el catálogo. También puede recorrer el mapa de la portada para ver qué municipios tienen propiedades disponibles.',
        enlaces: [ENLACE_CATALOGO]
      },
      {
        texto: 'La forma más rápida es abrir el catálogo y usar los filtros de municipio, tipo de propiedad, compra o alquiler y precio máximo en USD. Si prefiere, dígame qué busca y le sugiero cómo filtrar.',
        enlaces: [ENLACE_CATALOGO]
      },
      {
        texto: 'Tenemos propiedades para venta y alquiler en distintos municipios de La Habana. En el catálogo puede filtrar y en la portada ver el mapa por zonas. ¿Busca compra o alquiler?',
        enlaces: [ENLACE_CATALOGO]
      }
    ]
  },
  {
    id: 'zonas',
    prioridad: 7,
    claves: [/zona|zonas|municipio|municipios|barrio|barrios|donde|ubicacion|localidad|que zonas|en que zona/],
    respuestas: [
      {
        texto: 'Trabajamos en municipios de La Habana como Playa, Plaza de la Revolución, Centro Habana, La Habana Vieja, Cerro, Marianao, Boyeros, Diez de Octubre, La Lisa y Habana del Este. El mapa de la portada muestra los municipios con propiedades disponibles y cuántas tiene cada uno.',
        enlaces: [ENLACE_CATALOGO]
      },
      {
        texto: 'Puede buscar por municipio y barrio en el catálogo: Playa, Miramar, Vedado, Centro Habana, Habana Vieja, Cerro, Marianao, Boyeros, Diez de Octubre, La Lisa, Plaza de la Revolución y Habana del Este, entre otros. En el mapa de la portada ve qué zonas tienen propiedades ahora mismo.',
        enlaces: [ENLACE_CATALOGO]
      }
    ]
  },
  {
    id: 'tipos',
    prioridad: 3,
    claves: [/\bcasa\b|\bapartamento\b|\bdepartamento\b|\bvilla\b|\bvivienda\b|\binmueble\b|\bpropiedad\b|\bpiso\b|tipos de propiedades/],
    respuestas: [
      {
        texto: 'En el catálogo puede filtrar por tipo de inmueble (casa, apartamento y otras opciones) y ver en cada tarjeta las habitaciones, baños y metros. Si me dice qué tipo busca y en qué zona, le orientamos mejor.',
        enlaces: [ENLACE_CATALOGO]
      },
      {
        texto: 'Hay opciones de casa y apartamento, tanto en venta como en alquiler. Use el filtro «Tipo» del catálogo para ver solo lo que le interesa; si quiere, también le ayudamos por WhatsApp.',
        enlaces: [ENLACE_CATALOGO, ENLACE_CONTACTO]
      }
    ]
  },
  {
    id: 'primera_vez',
    prioridad: 8,
    claves: [/primera vez|soy nuevo|nuevo por aqui|acabo de entrar|recien llego/],
    respuestas: [
      {
        texto: 'Si es su primera vez, bienvenido. Puedo orientarle sobre precios, visitas, zonas, cómo vender su casa y cómo comparar propiedades. ¿Por dónde quiere empezar?',
        enlaces: [ENLACE_CATALOGO]
      },
      {
        texto: '¡Bienvenido a Casa a la Vista! Soy Hogart. Si es su primera vez, le recomiendo empezar por el catálogo o el mapa de la portada, y preguntarme lo que necesite sobre precios, visitas o zonas.',
        enlaces: [ENLACE_CATALOGO]
      }
    ]
  },
  {
    id: 'sobre_nosotros',
    prioridad: 9,
    claves: [/quienes son|sobre ustedes|sobre casa a la vista|que es casa a la vista|la inmobiliaria|confianza|es seguro|es segura|estafa|scam|gestora/],
    respuestas: [
      {
        texto: 'Casa a la Vista es una inmobiliaria en La Habana. Atiende Laura Patiño y el trabajo se hace por WhatsApp, cita previa y con la dirección exacta protegida hasta confirmar la visita. Puede conocer más en la página «Nosotros».',
        enlaces: [{ texto: 'Conocer Casa a la Vista', href: URL_QUIENES }, ENLACE_CONTACTO]
      },
      {
        texto: 'La inmobiliaria acompaña la compra, venta y alquiler de propiedades en La Habana. Publicamos solo lo que se puede ofrecer y protegemos la dirección exacta de los propietarios. Si tiene dudas de seguridad, escríbanos y le explicamos cómo trabajamos.',
        enlaces: [{ texto: 'Conocer Casa a la Vista', href: URL_QUIENES }, ENLACE_WA]
      }
    ]
  },
  {
    id: 'problema_web',
    prioridad: 8,
    claves: [/no funciona|no carga|da error|error|problema|no puedo ver|roto|falla|se cierra|no aparece/],
    respuestas: [
      {
        texto: 'Cuénteme qué pasó y tratamos de resolverlo. Si es una ficha o el catálogo, a veces basta recargar la página (Ctrl+F5 en computadora). Si algo sigue fallando, escríbanos por WhatsApp y lo revisamos.',
        enlaces: [ENLACE_WA, ENLACE_CONTACTO]
      },
      {
        texto: 'Lamento el inconveniente. Pruebe recargar la página o abrirla de nuevo; si el problema sigue, escríbanos por WhatsApp con una captura o el nombre de la página y lo revisamos.',
        enlaces: [ENLACE_WA]
      }
    ]
  },
  {
    id: 'gracias',
    prioridad: 12,
    claves: [/gracias|agradec|muy amable|se lo agradezco|te agradezco/],
    respuestas: [
      {
        texto: 'Con gusto. Si necesita algo más, puede escribirnos por WhatsApp.',
        enlaces: [ENLACE_WA]
      },
      {
        texto: 'De nada. Estoy aquí para ayudarle; si le surge otra duda sobre propiedades, pregúnteme de nuevo o escriba por WhatsApp.',
        enlaces: [ENLACE_WA]
      }
    ]
  },
  {
    id: 'despedida',
    prioridad: 12,
    claves: [/adios|hasta luego|chao|nos vemos|hasta pronto|me voy|hasta manana/],
    respuestas: [
      {
        texto: 'Hasta luego. Cuando quiera puede consultar el catálogo o escribirnos por WhatsApp; le atenderemos con gusto.',
        enlaces: [ENLACE_CATALOGO]
      },
      {
        texto: 'Nos despedimos por ahora. Si necesita volver a consultar propiedades, aquí estaré. ¡Que le vaya bien!',
        enlaces: [ENLACE_CATALOGO]
      }
    ]
  },
  {
    id: 'estado_animo',
    prioridad: 8,
    claves: [/como estas|que tal estas|como andas|todo bien|como te va/],
    respuestas: [
      {
        texto: 'Todo bien por aquí, dispuesto a ayudarle con propiedades en La Habana. ¿Busca casa, apartamento, quiere vender o tiene otra duda?',
        enlaces: [ENLACE_CATALOGO]
      },
      {
        texto: 'Muy bien, gracias por preguntar. ¿En qué puedo orientarle hoy? Puedo hablarle de precios, zonas, visitas, compra o alquiler.',
        enlaces: [ENLACE_CATALOGO]
      }
    ]
  },
  {
    id: 'chiste',
    prioridad: 8,
    claves: [/chiste|broma|algo divertido|cuentame algo|animame/],
    respuestas: [
      {
        texto: 'Le cuento uno corto: ¿qué le dijo una casa a su vecina? «¡Qué bien se te ve, cada día estás más firme!». Cuando quiera volvemos a las propiedades.',
        enlaces: [ENLACE_CATALOGO]
      },
      {
        texto: 'Un chiste de inmobiliaria: un cliente preguntó si la casa tenía vista al mar y el vendedor le dijo que sí, «siempre que cierre los ojos». Si quiere, le hablo en serio de precios o zonas.',
        enlaces: [ENLACE_CATALOGO]
      }
    ]
  },
  {
    id: 'saludo',
    prioridad: 4,
    claves: [/\bhola\b|\bbuenos dias\b|\bbuenas tardes\b|\bbuenas noches\b|\bbuenas\b|\bsaludos\b|\bque tal\b|\bhey\b/],
    respuestas: [
      {
        texto: 'Hola. Soy Hogart, el asistente de Casa a la Vista. Puedo orientarle sobre precios, visitas, zonas, cómo vender su casa y cómo comparar propiedades. ¿En qué le ayudo?',
        enlaces: []
      },
      {
        texto: '¡Hola! Encantado de ayudarle. Dígame si busca casa, apartamento o alquiler, y le oriento con el catálogo.',
        enlaces: [ENLACE_CATALOGO]
      },
      {
        texto: 'Hola, buenas. Estoy aquí para resolver sus dudas sobre propiedades en La Habana. ¿Por dónde empezamos?',
        enlaces: [ENLACE_CATALOGO]
      }
    ]
  }
];

export const OPCIONES_CHAT = [
  'Buscar una casa',
  'Precios',
  'Pedir una visita',
  'Vender mi casa',
  'Zonas y barrios',
  'Cómo comprar',
  'Documentos y trámites',
  'Hablar con una persona'
];

const SEGUIMIENTO = {
  precio: {
    texto: 'Si me dice su presupuesto máximo y si busca compra o alquiler, le orientamos mejor. También puede filtrar por precio en el catálogo.',
    enlaces: [ENLACE_CATALOGO]
  },
  visita: {
    texto: 'Para agendar, envíenos el ID de la propiedad y los días u horas que le convienen por WhatsApp. Le confirmamos con el propietario.',
    enlaces: [ENLACE_WA]
  },
  vender: {
    texto: 'Cuéntenos por WhatsApp la zona, el tipo de inmueble y si quiere vender o alquilar. Coordinamos una visita y le orientamos sobre el precio.',
    enlaces: [ENLACE_WA]
  },
  comprar_proceso: {
    texto: 'Si quiere, empezamos por el catálogo: filtre por zona y presupuesto y luego coordinamos visitas. Para la documentación, conviene revisarla con un profesional.',
    enlaces: [ENLACE_CATALOGO, ENLACE_WA]
  },
  documentos_legal: {
    texto: 'Díganos qué propiedad le interesa y le orientamos sobre los papeles que hay que revisar antes de cerrar.',
    enlaces: [ENLACE_WA]
  },
  financiamiento: {
    texto: 'Las condiciones de pago cambian según la propiedad. Escríbanos por WhatsApp y le explicamos el caso concreto.',
    enlaces: [ENLACE_WA]
  },
  alquiler: {
    texto: 'En el catálogo puede filtrar por «Alquiler» y por municipio. Si ya tiene una propiedad en mente, envíenos su ID por WhatsApp.',
    enlaces: [ENLACE_CATALOGO]
  },
  zona: {
    texto: 'Puede abrir el catálogo filtrado por municipio o recorrer el mapa de la portada. Si me dice qué busca, le ayudo a filtrar.',
    enlaces: [ENLACE_CATALOGO]
  },
  horario_contacto: {
    texto: 'Escríbanos por WhatsApp al +53 5052 4448 y le respondemos en horario de atención: lunes a sábado, de 9:00 a 18:00 (hora de Cuba).',
    enlaces: [ENLACE_WA]
  }
};

/** Respuesta local para una entrada. Devuelve { texto, enlaces, tema }. */
export function respuestaChat(entrada = '', opciones = {}) {
  const texto = String(entrada || '').trim();
  const normal = normalizar(texto);
  const consulta = normal.replace(/casa a la vista/g, ' ').trim();
  const variacion = Number.isFinite(opciones.variacion) ? Math.abs(Math.trunc(opciones.variacion)) : 0;
  const temaPrevio = typeof opciones.tema === 'string' ? opciones.tema : '';
  if (!consulta) {
    return {
      texto: 'Escriba su pregunta o elija una opción. Si prefiere, también puede escribirnos por WhatsApp.',
      enlaces: [ENLACE_WA],
      tema: ''
    };
  }

  const zona = detectarZona(consulta);
  if (temaPrevio && SEGUIMIENTO[temaPrevio] && /^(si|ok|vale|claro|perfecto|de acuerdo|entiendo|entendido|bueno|dale|listo|genial|interesante|y como|y que|y donde|y cuanto)\b/.test(consulta)) {
    const seg = SEGUIMIENTO[temaPrevio];
    return { texto: seg.texto, enlaces: seg.enlaces || [], tema: temaPrevio };
  }

  let mejor = null;
  let mejorPuntaje = 0;
  for (const regla of REGLAS) {
    let puntaje = 0;
    for (const patron of regla.claves) {
      if (patron.test(consulta)) puntaje += 2;
    }
    if (regla.id === 'zonas' && zona) puntaje += 3;
    if (!puntaje) continue;
    if (!mejor || puntaje > mejorPuntaje || (puntaje === mejorPuntaje && (regla.prioridad || 0) > (mejor.prioridad || 0))) {
      mejor = regla;
      mejorPuntaje = puntaje;
    }
  }

  if (!mejor) {
    const alternativas = [
      {
        texto: 'No quiero equivocarle: esa consulta la responde mejor una persona. Escríbanos por WhatsApp o revise el catálogo y las preguntas frecuentes de la portada.',
        enlaces: [ENLACE_WA, ENLACE_CATALOGO]
      },
      {
        texto: 'No quiero equivocarle: no entendí bien su consulta. Puedo ayudarle con precios, zonas, visitas, cómo comprar o vender, documentos y contacto. ¿Me lo plantea de otra forma?',
        enlaces: [ENLACE_CATALOGO, ENLACE_CONTACTO]
      },
      {
        texto: 'No quiero equivocarle con una respuesta inventada. Toque una de las opciones de abajo o escríbanos por WhatsApp y una persona le atiende.',
        enlaces: [ENLACE_WA]
      }
    ];
    const elegida = alternativas[variacion % alternativas.length];
    return { texto: elegida.texto, enlaces: elegida.enlaces, tema: temaPrevio };
  }

  const lista = mejor.respuestas || [{ texto: mejor.texto, enlaces: mejor.enlaces || [] }];
  const base = lista[variacion % lista.length];
  let salida = base.texto;
  let enlaces = [...(base.enlaces || [])];
  if (zona && ['zonas', 'buscar_casa', 'precio', 'alquiler', 'tipos', 'disponibilidad_destacadas', 'caracteristicas'].includes(mejor.id)) {
    salida += ' Para ' + (zona.nombre === zona.municipio ? zona.municipio : zona.nombre + ' (' + zona.municipio + ')') + ', puede abrir el catálogo ya filtrado.';
    enlaces = [enlaceZona(zona.municipio, zona.nombre), ...enlaces.filter((e) => e.href !== URL_CATALOGO)];
  }
  return { texto: salida, enlaces, tema: mejor.id };
}

// Se conserva la regla de zonas como referencia de los municipios que se nombran.
const ZONAS = MUNICIPIOS.map(([, nombre]) => nombre);
void ZONAS;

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
    <button type="button" class="chat__globo" id="chat-globo" aria-label="Abrir el asistente Hogart">
      <span>¿Buscas casa?</span>
      <strong>Yo te ayudo.</strong>
    </button>
    <button type="button" class="chat__lanzador" id="chat-lanzador" aria-expanded="false" aria-controls="chat-panel" aria-label="Abrir el asistente de Casa a la Vista">
      <svg class="chat__robot" viewBox="0 0 120 92" width="120" height="92" aria-hidden="true" focusable="false">
        <defs>
          <linearGradient id="chat-robot-cuerpo" x1="0.15" y1="0" x2="0.85" y2="1">
            <stop offset="0" stop-color="#6ee2f6"/>
            <stop offset="0.45" stop-color="#1aa9cf"/>
            <stop offset="1" stop-color="#075273"/>
          </linearGradient>
          <linearGradient id="chat-robot-visor" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stop-color="#0e4a64"/>
            <stop offset="1" stop-color="#052532"/>
          </linearGradient>
          <radialGradient id="chat-robot-antena" cx="0.38" cy="0.32" r="0.72">
            <stop offset="0" stop-color="#fff4b8"/>
            <stop offset="0.55" stop-color="#f9c74f"/>
            <stop offset="1" stop-color="#dd8612"/>
          </radialGradient>
        </defs>
        <g class="chat__robot-flota">
          <g class="chat__robot-antena">
            <path d="M60 30V14" fill="none" stroke="#063b52" stroke-width="3.2" stroke-linecap="round"/>
            <circle cx="60" cy="9.5" r="8.5" fill="#22d3ee" opacity="0.22"/>
            <circle cx="60" cy="9.5" r="5.2" fill="url(#chat-robot-antena)" stroke="#8a5510" stroke-width="1.6"/>
            <circle cx="58.4" cy="7.9" r="1.5" fill="#fff8d6" opacity="0.9"/>
          </g>
          <g class="chat__robot-orejas">
            <rect x="13" y="42" width="14" height="28" rx="7" fill="#075273" stroke="#052f44" stroke-width="2.5"/>
            <rect x="16.5" y="48" width="5" height="16" rx="2.5" fill="#22d3ee" opacity="0.85"/>
            <rect x="93" y="42" width="14" height="28" rx="7" fill="#075273" stroke="#052f44" stroke-width="2.5"/>
            <rect x="98.5" y="48" width="5" height="16" rx="2.5" fill="#22d3ee" opacity="0.85"/>
          </g>
          <rect x="21" y="25" width="78" height="63" rx="25" fill="url(#chat-robot-cuerpo)" stroke="#052f44" stroke-width="3"/>
          <path d="M32 39c8-6.5 17-9.5 28-9.5s20 3 28 9.5" fill="none" stroke="#ffffff" stroke-width="4" stroke-linecap="round" opacity="0.26"/>
          <rect x="30" y="39" width="60" height="42" rx="19" fill="url(#chat-robot-visor)" stroke="#042b3c" stroke-width="2.5"/>
          <path d="M38 47.5c5-3.8 11-5.6 17-5.6" fill="none" stroke="#ffffff" stroke-width="2.6" stroke-linecap="round" opacity="0.22"/>
          <g class="chat__ojos">
            <g class="chat__ojo">
              <ellipse cx="47" cy="61" rx="10.5" ry="11.5" fill="#f7feff"/>
              <g class="chat__pupila">
                <ellipse cx="47" cy="62.5" rx="5.6" ry="6.6" fill="#062f44"/>
                <circle cx="45.2" cy="59.8" r="1.9" fill="#ffffff"/>
                <circle cx="49.2" cy="65.2" r="1.05" fill="#4fd8f0" opacity="0.9"/>
              </g>
            </g>
            <g class="chat__ojo">
              <ellipse cx="73" cy="61" rx="10.5" ry="11.5" fill="#f7feff"/>
              <g class="chat__pupila">
                <ellipse cx="73" cy="62.5" rx="5.6" ry="6.6" fill="#062f44"/>
                <circle cx="71.2" cy="59.8" r="1.9" fill="#ffffff"/>
                <circle cx="75.2" cy="65.2" r="1.05" fill="#4fd8f0" opacity="0.9"/>
              </g>
            </g>
          </g>
          <circle cx="37" cy="72" r="2.4" fill="#22d3ee" opacity="0.32"/>
          <circle cx="83" cy="72" r="2.4" fill="#22d3ee" opacity="0.32"/>
          <path d="M53.5 75.5q6.5 4.6 13 0" fill="none" stroke="#6ee7fb" stroke-width="2.4" stroke-linecap="round"/>
        </g>
      </svg>
    </button>
    <section class="chat__panel" id="chat-panel" role="dialog" aria-modal="false" aria-labelledby="chat-titulo" hidden>
      <header class="chat__cabecera">
        <span class="chat__bot" aria-hidden="true">
          <img src="${URL_ICONO}" alt="" width="30" height="30">
          <span class="chat__bot-punto"></span>
        </span>
        <div class="chat__cabecera-texto">
          <strong id="chat-titulo">Hogart</strong>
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
      <p class="chat__privacidad">Hogart, asistente virtual de Casa a la Vista. Las respuestas se generan en este navegador y no salen de él.</p>
    </section>`;

  document.body.append(caja);
  return caja;
}

/** Crea el asistente en la página. Se llama una sola vez desde nav.mjs. */
export function iniciarChatbot() {
  if (typeof document === 'undefined' || document.getElementById('chat-casa')) return;

  const caja = crearInterfaz();
  const lanzador = caja.querySelector('#chat-lanzador');
  const globo = caja.querySelector('#chat-globo');
  const panel = caja.querySelector('#chat-panel');
  const aviso = caja.querySelector('#chat-aviso');
  const hilo = caja.querySelector('#chat-hilo');
  const opciones = caja.querySelector('#chat-opciones');
  const formulario = caja.querySelector('#chat-form');
  const entrada = caja.querySelector('#chat-entrada');
  const cerrar = caja.querySelector('#chat-cerrar');
  const pupilas = [...caja.querySelectorAll('.chat__pupila')];
  let ultimoFoco = null;
  let bienvenidaPuesta = false;
  let turno = 0;
  let tema = '';

  // Los ojos siguen al puntero con el panel cerrado y en la cabecera cuando
  // está abierto. Abierto y sin puntero en la cabecera, alternan la mirada
  // entre «En línea» y el botón de cerrar. Con movimiento reducido, quietos.
  const cabecera = panel.querySelector('.chat__cabecera');
  const objetivoEnLinea = panel.querySelector('.chat__cabecera-texto span') || panel.querySelector('.chat__en-linea');
  const consultaMovimiento = typeof window.matchMedia === 'function'
    ? window.matchMedia('(prefers-reduced-motion: reduce)')
    : null;
  const movimientoReducido = () => Boolean(consultaMovimiento?.matches);
  let cuadroOjos = 0;
  let destinoOjos = null;
  let timerMirada = null;
  let indiceMirada = 0;
  let punteroEnCabecera = false;

  const moverPupilas = (x, y) => {
    const rect = lanzador.getBoundingClientRect();
    if (!rect.width) return;
    const centroX = rect.left + rect.width / 2;
    const centroY = rect.top + rect.height * 0.66;
    const dx = x - centroX;
    const dy = y - centroY;
    const distancia = Math.hypot(dx, dy) || 1;
    const fuerza = Math.min(1, distancia / 200);
    const desplazamientoX = (dx / distancia) * 3.4 * fuerza;
    const desplazamientoY = (dy / distancia) * 2.6 * fuerza;
    const transformacion = `translate(${desplazamientoX.toFixed(2)} ${desplazamientoY.toFixed(2)})`;
    for (const pupila of pupilas) pupila.setAttribute('transform', transformacion);
  };
  const centrarPupilas = () => {
    for (const pupila of pupilas) pupila.removeAttribute('transform');
  };
  const programarPuntero = (x, y) => {
    if (movimientoReducido()) return;
    destinoOjos = { x, y };
    if (cuadroOjos) return;
    cuadroOjos = requestAnimationFrame(() => {
      cuadroOjos = 0;
      if (destinoOjos && !movimientoReducido()) moverPupilas(destinoOjos.x, destinoOjos.y);
    });
  };
  const pasoMirada = () => {
    if (panel.hidden || punteroEnCabecera || movimientoReducido()) return;
    const objetivos = [objetivoEnLinea, cerrar].filter(Boolean);
    if (!objetivos.length) return;
    const objetivo = objetivos[indiceMirada % objetivos.length];
    indiceMirada += 1;
    const r = objetivo.getBoundingClientRect();
    if (r.width || r.height) moverPupilas(r.left + r.width / 2, r.top + r.height / 2);
  };
  const detenerCicloMirada = () => {
    if (timerMirada !== null) {
      clearInterval(timerMirada);
      timerMirada = null;
    }
  };
  const iniciarCicloMirada = () => {
    detenerCicloMirada();
    if (movimientoReducido()) {
      centrarPupilas();
      return;
    }
    if (panel.hidden) return;
    indiceMirada = 0;
    pasoMirada();
    timerMirada = setInterval(pasoMirada, 1800);
  };
  const alCambiarMovimiento = () => {
    if (movimientoReducido()) {
      detenerCicloMirada();
      if (cuadroOjos && typeof cancelAnimationFrame === 'function') {
        cancelAnimationFrame(cuadroOjos);
        cuadroOjos = 0;
      }
      centrarPupilas();
    } else if (!panel.hidden) {
      iniciarCicloMirada();
    }
  };
  if (consultaMovimiento) {
    if (typeof consultaMovimiento.addEventListener === 'function') {
      consultaMovimiento.addEventListener('change', alCambiarMovimiento);
    } else if (typeof consultaMovimiento.addListener === 'function') {
      consultaMovimiento.addListener(alCambiarMovimiento);
    }
  }

  window.addEventListener('pointermove', (evento) => {
    if (!panel.hidden || movimientoReducido()) return;
    programarPuntero(evento.clientX, evento.clientY);
  }, { passive: true });
  if (cabecera) {
    cabecera.addEventListener('pointerenter', () => { punteroEnCabecera = true; });
    cabecera.addEventListener('pointermove', (evento) => {
      punteroEnCabecera = true;
      if (panel.hidden || movimientoReducido()) return;
      programarPuntero(evento.clientX, evento.clientY);
    }, { passive: true });
    cabecera.addEventListener('pointerleave', () => {
      punteroEnCabecera = false;
      if (!panel.hidden && !movimientoReducido()) pasoMirada();
    });
  }
  document.addEventListener('pointerleave', () => {
    punteroEnCabecera = false;
    if (panel.hidden || !movimientoReducido()) centrarPupilas();
  });
  window.addEventListener('blur', () => {
    punteroEnCabecera = false;
    if (panel.hidden) centrarPupilas();
  });
  window.addEventListener('resize', () => programarMiradaEntrada());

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
  const mirarEntrada = () => {
    if (punteroEnCabecera) return;
    if (movimientoReducido()) {
      centrarPupilas();
      return;
    }
    const rect = entrada.getBoundingClientRect();
    if (!rect.width) return;
    moverPupilas(rect.left + rect.width / 2, rect.top + rect.height / 2);
  };
  const programarMiradaEntrada = () => {
    if (punteroEnCabecera) return;
    if (movimientoReducido()) {
      centrarPupilas();
      return;
    }
    if (cuadroOjos) return;
    cuadroOjos = requestAnimationFrame(() => {
      cuadroOjos = 0;
      if (!panel.hidden && !movimientoReducido()) mirarEntrada();
    });
  };
  const responder = (texto) => {
    const limpio = String(texto || '').trim();
    if (!limpio) return;
    burbuja(limpio, 'usuario');
    const respuesta = respuestaChat(limpio, { variacion: turno, tema });
    turno += 1;
    if (respuesta.tema) tema = respuesta.tema;
    irAlFinal();
    cola = cola.then(() => new Promise((resolver) => {
      const escribiendo = document.createElement('div');
      escribiendo.className = 'chat__fila chat__fila--bot chat__escribiendo';
      escribiendo.setAttribute('aria-label', 'Hogart está escribiendo');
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
    lanzador.setAttribute('aria-label', 'Escribir mensaje a Hogart');
    caja.classList.add('chat--abierto');
    globo.hidden = true;
    if (!bienvenidaPuesta) {
      const primera = leerPrimera();
      burbuja(primera === 'si'
        ? '¡Bienvenido! Soy Hogart. Puedo ayudarle con precios, zonas, visitas, cómo comprar o vender, documentos y más. ¿Qué necesita?'
        : 'Hola. Soy Hogart, el asistente de Casa a la Vista. ¿En qué le ayudo hoy?', 'bot');
      bienvenidaPuesta = true;
    }
    entrada.focus();
    irAlFinal();
    iniciarCicloMirada();
  };
  const cerrarPanel = () => {
    detenerCicloMirada();
    punteroEnCabecera = false;
    panel.hidden = true;
    caja.classList.remove('chat--abierto');
    lanzador.setAttribute('aria-expanded', 'false');
    lanzador.setAttribute('aria-label', 'Abrir el asistente Hogart');
    centrarPupilas();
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

  lanzador.addEventListener('click', () => {
    if (panel.hidden) abrir();
    else {
      entrada.focus();
      programarMiradaEntrada();
    }
  });
  globo.addEventListener('click', abrir);
  cerrar.addEventListener('click', cerrarPanel);
  entrada.addEventListener('input', programarMiradaEntrada);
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
      else globo.hidden = false;
    });
  });

  if (!leerPrimera()) {
    aviso.hidden = false;
    globo.hidden = true;
  }
}
