// Cliente mínimo de la API de contenido de GitHub.
// Solo lo que el panel necesita: leer, escribir y probar acceso.

const API = 'https://api.github.com';
const CABECERAS = (token) => ({
  Authorization: `Bearer ${token}`,
  Accept: 'application/vnd.github+json',
  'X-GitHub-Api-Version': '2022-11-28',
});

function aBase64(bytes) {
  let binario = '';
  const paso = 0x8000;
  for (let i = 0; i < bytes.length; i += paso) {
    binario += String.fromCharCode(...bytes.subarray(i, i + paso));
  }
  return btoa(binario);
}

function deBase64(texto) {
  return Uint8Array.from(atob(texto.replace(/\n/g, '')), (c) => c.charCodeAt(0));
}

function rutaUrl(ruta) {
  return ruta.split('/').map(encodeURIComponent).join('/');
}

function errorToken() {
  const error = new Error('Token inválido o sin permisos');
  error.codigo = 'token';
  return error;
}

async function pedir(url, opciones) {
  try {
    return await fetch(url, opciones);
  } catch (e) {
    const error = new Error('No se pudo conectar con api.github.com. Revisa la conexión o si el sitio está bloqueado en tu red.');
    error.codigo = 'red';
    throw error;
  }
}

export async function leerArchivo({ owner, repo, token, ruta, api = API }) {
  const res = await pedir(`${api}/repos/${owner}/${repo}/contents/${rutaUrl(ruta)}`, {
    headers: CABECERAS(token),
    cache: 'no-store',
  });
  if (res.status === 404) {
    return { contenido: null, sha: null };
  }
  if (res.status === 401 || res.status === 403) {
    throw errorToken();
  }
  if (!res.ok) {
    throw new Error(`GitHub respondió ${res.status}`);
  }
  const json = await res.json();
  const contenido = new TextDecoder().decode(deBase64(json.content || ''));
  return { contenido, sha: json.sha || null };
}

export async function escribirArchivo({ owner, repo, token, ruta, contenido, sha, mensaje, api = API }) {
  const cuerpo = {
    message: mensaje || 'Actualizar datos del panel',
    content: aBase64(new TextEncoder().encode(contenido)),
    branch: 'main',
  };
  if (sha) {
    cuerpo.sha = sha;
  }
  const res = await pedir(`${api}/repos/${owner}/${repo}/contents/${rutaUrl(ruta)}`, {
    method: 'PUT',
    headers: { ...CABECERAS(token), 'Content-Type': 'application/json' },
    body: JSON.stringify(cuerpo),
  });
  if (res.status === 401 || res.status === 403) {
    throw errorToken();
  }
  if (res.status === 409 || res.status === 422) {
    const error = new Error('El archivo cambió en GitHub');
    error.codigo = 'conflicto';
    throw error;
  }
  if (!res.ok) {
    throw new Error(`GitHub respondió ${res.status}`);
  }
  const json = await res.json();
  return { sha: json.content.sha, commit: json.commit.sha };
}

export async function probarAcceso({ owner, repo, token, api = API }) {
  const res = await pedir(`${api}/repos/${owner}/${repo}`, {
    headers: CABECERAS(token),
    cache: 'no-store',
  });
  if (res.status === 401 || res.status === 403) {
    throw errorToken();
  }
  if (res.status === 404) {
    const error = new Error('Repositorio no encontrado');
    error.codigo = 'repo';
    throw error;
  }
  if (!res.ok) {
    throw new Error(`GitHub respondió ${res.status}`);
  }
  const json = await res.json();
  return { ok: true, nombre: json.full_name };
}
