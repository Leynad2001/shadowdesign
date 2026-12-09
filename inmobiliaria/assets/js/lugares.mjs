// Municipios y barrios de La Habana para los desplegables del panel.
// Los municipios son los 15 oficiales; los barrios, los más conocidos de cada uno.
import { MUNICIPIOS } from './mapa-datos.mjs';

export { MUNICIPIOS };

export const BARRIOS = [
  { nombre: 'Vedado', municipio: 'Plaza de la Revolución' },
  { nombre: 'Nuevo Vedado', municipio: 'Plaza de la Revolución' },
  { nombre: 'Príncipe', municipio: 'Plaza de la Revolución' },
  { nombre: 'Miramar', municipio: 'Playa' },
  { nombre: 'Buenavista', municipio: 'Playa' },
  { nombre: 'Siboney', municipio: 'Playa' },
  { nombre: 'Santa Fe', municipio: 'Playa' },
  { nombre: 'Jaimanitas', municipio: 'Playa' },
  { nombre: 'Cubanacán', municipio: 'Playa' },
  { nombre: 'Kholy', municipio: 'Playa' },
  { nombre: 'Almendares', municipio: 'Playa' },
  { nombre: 'Centro Habana', municipio: 'Centro Habana' },
  { nombre: 'Cayo Hueso', municipio: 'Centro Habana' },
  { nombre: 'Los Sitios', municipio: 'Centro Habana' },
  { nombre: 'Colón', municipio: 'Centro Habana' },
  { nombre: 'Dragones', municipio: 'Centro Habana' },
  { nombre: 'Pueblo Nuevo', municipio: 'Centro Habana' },
  { nombre: 'Habana Vieja', municipio: 'La Habana Vieja' },
  { nombre: 'Jesús María', municipio: 'La Habana Vieja' },
  { nombre: 'Cerro', municipio: 'Cerro' },
  { nombre: 'Lawton', municipio: 'Diez de Octubre' },
  { nombre: 'Víbora', municipio: 'Diez de Octubre' },
  { nombre: 'Santos Suárez', municipio: 'Diez de Octubre' },
  { nombre: 'Luyanó', municipio: 'Diez de Octubre' },
  { nombre: 'Sevillano', municipio: 'Diez de Octubre' },
  { nombre: 'Acosta', municipio: 'Diez de Octubre' },
  { nombre: 'Jesús del Monte', municipio: 'Diez de Octubre' },
  { nombre: 'Marianao', municipio: 'Marianao' },
  { nombre: 'Pogolotti', municipio: 'Marianao' },
  { nombre: 'Coco', municipio: 'Marianao' },
  { nombre: 'La Lisa', municipio: 'La Lisa' },
  { nombre: 'Alturas de La Lisa', municipio: 'La Lisa' },
  { nombre: 'Boyeros', municipio: 'Boyeros' },
  { nombre: 'Santiago de las Vegas', municipio: 'Boyeros' },
  { nombre: 'Wajay', municipio: 'Boyeros' },
  { nombre: 'Fontanar', municipio: 'Boyeros' },
  { nombre: 'Rancho Boyeros', municipio: 'Boyeros' },
  { nombre: 'Capdevila', municipio: 'Boyeros' },
  { nombre: 'Calabazar', municipio: 'Boyeros' },
  { nombre: 'Arroyo Naranjo', municipio: 'Arroyo Naranjo' },
  { nombre: 'Mantilla', municipio: 'Arroyo Naranjo' },
  { nombre: 'Eléctrico', municipio: 'Arroyo Naranjo' },
  { nombre: 'Párraga', municipio: 'Arroyo Naranjo' },
  { nombre: 'Guanabacoa', municipio: 'Guanabacoa' },
  { nombre: 'Regla', municipio: 'Regla' },
  { nombre: 'Casablanca', municipio: 'Regla' },
  { nombre: 'Alamar', municipio: 'Habana del Este' },
  { nombre: 'Cojímar', municipio: 'Habana del Este' },
  { nombre: 'Guanabo', municipio: 'Habana del Este' },
  { nombre: 'Villa Panamericana', municipio: 'Habana del Este' },
  { nombre: 'Campo Florido', municipio: 'Habana del Este' },
  { nombre: 'Habana del Este', municipio: 'Habana del Este' },
  { nombre: 'San Miguel del Padrón', municipio: 'San Miguel del Padrón' },
  { nombre: 'Diezmero', municipio: 'San Miguel del Padrón' },
  { nombre: 'San Francisco de Paula', municipio: 'San Miguel del Padrón' },
  { nombre: 'Cotorro', municipio: 'Cotorro' },
  { nombre: 'Cuatro Caminos', municipio: 'Cotorro' }
];

export function barriosDe(municipio) {
  return BARRIOS.filter((b) => b.municipio === municipio);
}
