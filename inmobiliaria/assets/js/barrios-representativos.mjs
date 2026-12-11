// Barrios representativos de La Habana para la portada y las páginas de barrio.
// Solo estos llevan descripción propia; el resto se consulta en el catálogo.
import { slugBarrio } from './formato.mjs';

// Una foto genérica por municipio. Los barrios del mismo municipio la repiten.
const FOTOS = {
  'La Habana Vieja': 'la-habana-vieja.jpg',
  'Centro Habana': 'centro-habana.jpg',
  'Cerro': 'cerro.jpg',
  'Diez de Octubre': 'diez-de-octubre.jpg',
  'Arroyo Naranjo': 'arroyo-naranjo.jpg',
  'Boyeros': 'boyeros.jpg',
  'Habana del Este': 'habana-del-este.jpg',
  'Regla': 'regla.jpg',
  'Guanabacoa': 'guanabacoa.jpg',
  'San Miguel del Padrón': 'san-miguel-del-padron.jpg',
  'Cotorro': 'cotorro.jpg',
  'Plaza de la Revolución': 'plaza-de-la-revolucion.jpg',
  'Playa': 'playa.jpg',
  'Marianao': 'marianao.jpg',
  'La Lisa': 'la-lisa.jpg'
};

export const REPRESENTATIVOS = [
  {
    nombre: 'Plaza Vieja',
    municipio: 'La Habana Vieja',
    descripcion: 'Plaza histórica rodeada de edificios coloniales, uno de los espacios más conocidos del centro histórico.'
  },
  {
    nombre: 'Catedral',
    municipio: 'La Habana Vieja',
    descripcion: 'Zona de la catedral de La Habana, con calles coloniales, plazas y comercios cerca del Malecón.'
  },
  {
    nombre: 'Cayo Hueso',
    municipio: 'Centro Habana',
    descripcion: 'Barrio popular de calles estrechas, comercios y vida de barrio en el corazón de Centro Habana.'
  },
  {
    nombre: 'Barrio Chino',
    municipio: 'Centro Habana',
    descripcion: 'Zona conocida por su historia y su actividad gastronómica, un recorrido distinto dentro de Centro Habana.'
  },
  {
    nombre: 'Casino Deportivo',
    municipio: 'Cerro',
    descripcion: 'Barrio residencial y tranquilo, con avenidas amplias y servicios de cercanía.'
  },
  {
    nombre: 'Palatino',
    municipio: 'Cerro',
    descripcion: 'Zona tradicional del municipio Cerro, con calles arboladas y vida de barrio.'
  },
  {
    nombre: 'La Víbora',
    municipio: 'Diez de Octubre',
    descripcion: 'Uno de los barrios más conocidos de Diez de Octubre, con comercios, parques y mucho movimiento.'
  },
  {
    nombre: 'Santos Suárez',
    municipio: 'Diez de Octubre',
    descripcion: 'Barrio tradicional de calles tranquilas y casas de distintas épocas.'
  },
  {
    nombre: 'Los Pinos',
    municipio: 'Arroyo Naranjo',
    descripcion: 'Barrio de Arroyo Naranjo con vida residencial y acceso a los servicios del municipio.'
  },
  {
    nombre: 'Mantilla',
    municipio: 'Arroyo Naranjo',
    descripcion: 'Zona popular de Arroyo Naranjo, con calles comerciales y transporte hacia el centro.'
  },
  {
    nombre: 'Santiago de las Vegas',
    municipio: 'Boyeros',
    descripcion: 'Localidad con historia propia dentro de Boyeros, con plaza, comercios y vida de pueblo.'
  },
  {
    nombre: 'Calabazar',
    municipio: 'Boyeros',
    descripcion: 'Barrio residencial de Boyeros, rodeado de áreas verdes y bien conectado por carretera.'
  },
  {
    nombre: 'Alamar',
    municipio: 'Habana del Este',
    descripcion: 'Uno de los barrios más poblados de La Habana, con bloques, parques y servicios de todo tipo.'
  },
  {
    nombre: 'Cojímar',
    municipio: 'Habana del Este',
    descripcion: 'Pueblo marinero conocido por su bahía, su malecón y su tradición pesquera.'
  },
  {
    nombre: 'Guanabo',
    municipio: 'Habana del Este',
    descripcion: 'Zona costera de Habana del Este, con playas y un ambiente tranquilo de verano.'
  },
  {
    nombre: 'Regla',
    municipio: 'Regla',
    descripcion: 'Municipio de tradición marinera y religiosa, con parque central y vistas a la bahía.'
  },
  {
    nombre: 'Casablanca',
    municipio: 'Regla',
    descripcion: 'Barrio de Regla con calles en pendiente y vistas al puerto de La Habana.'
  },
  {
    nombre: 'Guanabacoa',
    municipio: 'Guanabacoa',
    descripcion: 'Villa histórica con iglesias, plazas y una fuerte tradición cultural.'
  },
  {
    nombre: 'Villa María',
    municipio: 'Guanabacoa',
    descripcion: 'Zona de Guanabacoa con calles residenciales y cercanía a la bahía.'
  },
  {
    nombre: 'Monterrey',
    municipio: 'San Miguel del Padrón',
    descripcion: 'Barrio popular de San Miguel del Padrón, con comercios y vida de barrio.'
  },
  {
    nombre: 'San Francisco de Paula',
    municipio: 'San Miguel del Padrón',
    descripcion: 'Zona residencial con historia propia y calles tranquilas.'
  },
  {
    nombre: 'Santa María del Rosario',
    municipio: 'Cotorro',
    descripcion: 'Localidad del Cotorro con iglesia y plaza, núcleo de la vida del barrio.'
  },
  {
    nombre: 'Vedado',
    municipio: 'Plaza de la Revolución',
    descripcion: 'Barrio amplio y cosmopolita, con avenidas, hoteles, universidades y vida cultural.'
  },
  {
    nombre: 'Nuevo Vedado',
    municipio: 'Plaza de la Revolución',
    descripcion: 'Zona residencial de calles arboladas, cerca del río Almendares y de Vedado.'
  },
  {
    nombre: 'Miramar',
    municipio: 'Playa',
    descripcion: 'Barrio residencial y diplomático, con avenidas amplias y frente marítimo.'
  },
  {
    nombre: 'Buenavista',
    municipio: 'Playa',
    descripcion: 'Zona residencial de Playa, con calles tranquilas y servicios de cercanía.'
  },
  {
    nombre: 'Pogolotti',
    municipio: 'Marianao',
    descripcion: 'Barrio con historia propia, conocido por su comunidad y su vida cultural.'
  },
  {
    nombre: 'Coco Solo',
    municipio: 'Marianao',
    descripcion: 'Zona residencial de Marianao, con calles tranquilas y servicios de barrio.'
  },
  {
    nombre: 'La Coronela',
    municipio: 'La Lisa',
    descripcion: 'Barrio residencial de La Lisa, con calles amplias y áreas verdes.'
  },
  {
    nombre: 'Punta Brava',
    municipio: 'La Lisa',
    descripcion: 'Localidad de La Lisa con ambiente de pueblo y acceso a la carretera central.'
  }
];

export function representativosDe(municipio) {
  return REPRESENTATIVOS.filter((barrio) => barrio.municipio === municipio);
}

export function representativoDe(nombre) {
  const clave = slugBarrio(nombre);
  return REPRESENTATIVOS.find((barrio) => slugBarrio(barrio.nombre) === clave) || null;
}

export function descripcionDe(nombre) {
  return representativoDe(nombre)?.descripcion || '';
}

export function fotoMunicipio(municipio) {
  return FOTOS[municipio] || 'vedado.jpg';
}

export function fotoDeBarrio(nombre) {
  const barrio = representativoDe(nombre);
  return fotoMunicipio(barrio?.municipio || '');
}
