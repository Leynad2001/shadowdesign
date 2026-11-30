// Adaptador local del panel: localStorage + servidor.py.
// La copia local tiene prioridad; el POST solo la confirma en disco.

import { crearSobre, abrirSobre } from './crypto.js';
import { leerArchivo, escribirArchivo } from './github.js';

const CLAVE_DATOS = 'sd_panel_datos';
const CLAVE_PENDIENTE = 'sd_panel_pendiente';

export class AlmacenLocal {
  constructor({ url = '../AGENCIA/panel/datos.json', api = '../api/guardar' } = {}) {
    this.url = url;
    this.api = api;
  }

  async cargar() {
    const res = await globalThis.fetch(this.url, { cache: 'no-store' });
    if (!res.ok) {
      throw new Error(`No se pudo leer ${this.url} (${res.status})`);
    }
    const base = await res.json();
    if (!base || !Array.isArray(base.clientes)) {
      throw new Error('El archivo de datos no tiene una lista de clientes');
    }
    const guardado = globalThis.localStorage.getItem(CLAVE_DATOS);
    if (guardado) {
      try {
        const local = JSON.parse(guardado);
        if (local && Array.isArray(local.clientes)) {
          return { datos: local, sha: null, origen: 'local' };
        }
      } catch {
        // Copia corrupta: se descarta y se usa la base.
      }
      globalThis.localStorage.removeItem(CLAVE_DATOS);
    }
    return { datos: base, sha: null, origen: 'local' };
  }

  async guardar(datos) {
    const texto = JSON.stringify(datos);
    try {
      const actual = await globalThis.fetch(this.url, { cache: 'no-store' });
      if (actual.ok) {
        try {
          if (JSON.stringify(await actual.json()) === texto) {
            globalThis.localStorage.setItem(CLAVE_DATOS, texto);
            globalThis.localStorage.removeItem(CLAVE_PENDIENTE);
            return { ok: true, sinCambios: true };
          }
        } catch {
          // Archivo ilegible o distinto: se guarda igual.
        }
      }
    } catch {
      // Sin servidor: se intenta el POST y se informa el error.
    }
    globalThis.localStorage.setItem(CLAVE_DATOS, texto);
    globalThis.localStorage.setItem(CLAVE_PENDIENTE, '1');
    try {
      const res = await globalThis.fetch(this.api, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: texto,
      });
      if (!res.ok) {
        return { ok: false, error: `El servidor respondió ${res.status}` };
      }
      globalThis.localStorage.removeItem(CLAVE_PENDIENTE);
      return { ok: true };
    } catch (error) {
      return { ok: false, error: error.message || 'No se pudo guardar en disco' };
    }
  }

  descartar() {
    globalThis.localStorage.removeItem(CLAVE_DATOS);
    globalThis.localStorage.removeItem(CLAVE_PENDIENTE);
  }
}

export function crearAlmacenLocal(opciones) {
  return new AlmacenLocal(opciones);
}

// SHA-1 del blob de git: así se compara el contenido sin guardar nada.
async function shaBlobGit(texto) {
  const bytes = new TextEncoder().encode(texto);
  const cabecera = new TextEncoder().encode(`blob ${bytes.length}\0`);
  const total = new Uint8Array(cabecera.length + bytes.length);
  total.set(cabecera);
  total.set(bytes, cabecera.length);
  const digest = await globalThis.crypto.subtle.digest('SHA-1', total);
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

export class AlmacenGitHub {
  constructor({ owner, repo, token, frase, ruta = 'datos.enc', api = 'https://api.github.com' } = {}) {
    this.owner = owner;
    this.repo = repo;
    this.token = token;
    this.frase = frase;
    this.ruta = ruta;
    this.api = api;
    this.sha = null;
    this.hashCargado = null;
  }

  async cargar() {
    const { contenido, sha } = await leerArchivo({
      owner: this.owner,
      repo: this.repo,
      token: this.token,
      ruta: this.ruta,
      api: this.api,
    });
    this.sha = sha;
    if (!contenido) {
      return { datos: null, sha: null, origen: 'github' };
    }
    const sobre = JSON.parse(contenido);
    const texto = await abrirSobre(sobre, this.frase);
    this.hashCargado = await shaBlobGit(texto);
    return { datos: JSON.parse(texto), sha, origen: 'github' };
  }

  async guardar(datos, { forzar = false } = {}) {
    const texto = JSON.stringify(datos);
    const remoto = await leerArchivo({
      owner: this.owner,
      repo: this.repo,
      token: this.token,
      ruta: this.ruta,
      api: this.api,
    });
    if (remoto.sha && !forzar && remoto.sha === this.sha && this.hashCargado
        && (await shaBlobGit(texto)) === this.hashCargado) {
      return { ok: true, sinCambios: true, sha: remoto.sha };
    }
    if (remoto.sha && remoto.sha !== this.sha && !forzar) {
      const error = new Error('El archivo cambió en GitHub');
      error.codigo = 'conflicto';
      throw error;
    }
    const sobre = await crearSobre(texto, this.frase);
    const res = await escribirArchivo({
      owner: this.owner,
      repo: this.repo,
      token: this.token,
      ruta: this.ruta,
      contenido: JSON.stringify(sobre),
      sha: remoto.sha,
      mensaje: 'Actualizar datos del panel',
      api: this.api,
    });
    this.sha = res.sha;
    this.hashCargado = await shaBlobGit(texto);
    return { ok: true, sha: res.sha, commit: res.commit };
  }

  descartar() {
    this.sha = null;
    this.hashCargado = null;
  }
}
