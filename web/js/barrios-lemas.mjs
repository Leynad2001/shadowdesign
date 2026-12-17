// Frase corta que resume cada barrio. La usan la portada y las páginas de barrio.
import { slugBarrio } from './formato.mjs';

export const LEMAS = {
  vedado: 'El más destacado de la ciudad',
  miramar: 'Arbolado, residencial y cerca del mar',
  'centro-habana': 'Vida de ciudad a un paso del Malecón',
  cerro: 'Tranquilo y con precios más contenidos',
  playa: 'Avenidas amplias y la playa al lado',
  'habana-del-este': 'Más espacio al otro lado de la bahía'
};

export function lemaDe(nombre) {
  return LEMAS[slugBarrio(nombre)] || '';
}
