// Helpers de HTML compartidos por el generador (Node) y el navegador.
// Sin imports: el mismo archivo sirve en `node` y en `sitio/assets/js/`.

export function escaparHtml(valor) {
  return String(valor ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function escaparAtributo(valor) {
  return escaparHtml(valor);
}

export function textoTipo(tipo) {
  const mapa = { casa: 'Casa', apartamento: 'Apartamento', solar: 'Solar', local: 'Local', oficina: 'Oficina' };
  return mapa[String(tipo || '').toLowerCase()] || 'Inmueble';
}

/** `01.jpg` → `01-640.jpg`: la miniatura que sube el panel junto a la foto grande. */
export function variante640(foto) {
  return String(foto).replace(/\.(jpg|jpeg|png|webp)$/i, '-640.$1');
}

/** Marcador para los inmuebles sin fotos (todos los de demostración). */
export function marcadorFoto(inmueble) {
  return `<div class="foto-vacia" aria-label="Foto de demostración">Foto de demostración<br><span class="foto-vacia-tipo">${escaparHtml(textoTipo(inmueble && inmueble.tipo))}</span></div>`;
}
