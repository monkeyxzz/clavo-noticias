/**
 * GET /api/img?u=<url>  —  proxy de miniaturas de noticias.
 *
 * Las imágenes de los feeds RSS vienen hotlinkeadas de dominios arbitrarios.
 * Si uno de esos servidores responde 401 con WWW-Authenticate (auth básica),
 * el navegador del visitante muestra un diálogo de "Iniciar sesión en …"
 * mientras navega clavorecords.com. Al servirlas a través de esta función,
 * el navegador solo habla con nuestro dominio: cualquier fallo del origen
 * termina en 404 y el frontend pinta su placeholder.
 *
 * Solo se proxean respuestas 200 con Content-Type image/*, con tope de
 * tamaño, y se cachean en el edge.
 */

const FETCH_TIMEOUT_MS = 8000;
const MAX_BYTES = 8 * 1024 * 1024; // 8 MB
const CACHE_SECONDS = 86400; // 24 h

export async function onRequest(context) {
  const { request } = context;
  if (request.method !== "GET") {
    return new Response("Method not allowed", { status: 405 });
  }

  const cache = caches.default;
  const cached = await cache.match(request);
  if (cached) return cached;

  const raw = new URL(request.url).searchParams.get("u") || "";
  let target;
  try {
    target = new URL(raw);
  } catch {
    return notFound();
  }
  if (target.protocol !== "https:" && target.protocol !== "http:") {
    return notFound();
  }

  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), FETCH_TIMEOUT_MS);
  let resp;
  try {
    resp = await fetch(target.toString(), {
      redirect: "follow",
      signal: ctrl.signal,
      headers: {
        "User-Agent": "ClavoRecordsBot/1.0 (+https://clavorecords.com)",
        Accept: "image/*",
      },
    });
  } catch {
    return notFound();
  } finally {
    clearTimeout(timer);
  }

  const type = (resp.headers.get("Content-Type") || "").toLowerCase();
  const len = parseInt(resp.headers.get("Content-Length") || "0", 10);
  if (!resp.ok || !type.startsWith("image/") || len > MAX_BYTES) {
    return notFound();
  }

  const out = new Response(resp.body, {
    status: 200,
    headers: {
      "Content-Type": type,
      "Cache-Control": `public, max-age=${CACHE_SECONDS}, s-maxage=${CACHE_SECONDS}`,
      "X-Content-Type-Options": "nosniff",
    },
  });
  context.waitUntil(cache.put(request, out.clone()));
  return out;
}

function notFound() {
  return new Response(null, {
    status: 404,
    headers: { "Cache-Control": "public, max-age=300" },
  });
}
