# Clavo Records · Noticias urbanas

Página de **noticias.clavorecords.com**: titulares **en vivo** de música urbana
(reggaetón / dembow / trap / Latin) arriba, una sección **En vivo · RD** de
streaming (canales dominicanos en directo) y un **wall de Shorts** verticales
(9:16) de música urbana dominicana (YouTube) debajo.

Desplegado como **Cloudflare Worker con static assets** (proyecto `clavo-noticias`,
deploy `npx wrangler deploy`).

## Estructura

```
public/index.html        ← frontend (hero+copy, cards de noticias, En vivo · RD, video wall)
public/admin.html        ← panel: edita el wall y las señales En vivo (KV, ADMIN_PASSWORD)
src/index.js             ← Worker entry: sirve assets + enruta /api/*
functions/api/news.js    ← lógica de /api/news (feeds RSS urbanos → JSON)
functions/api/wall.js    ← /api/wall: config del wall + lives en KV (GET público, POST con clave)
functions/api/resolve.js ← /api/resolve: URL de YouTube → videoId o channelId + título
functions/api/topvideos.js ← lógica de /api/topvideos (YouTube Data API, top RD)
functions/lib/youtube.js ← parseo de URLs de YouTube (videos y canales)
wrangler.jsonc           ← config del Worker (main + assets binding ASSETS + KV WALL_KV)
```

`src/index.js` reutiliza las funciones `functions/api/*.js` (formato Pages `onRequest`)
pasándoles `{ request, env, waitUntil }`. Así el mismo código sirve para Worker o Pages.

## Rutas API

- **`GET /api/news`** → `{ items:[{title,url,source,date,image}], updated }`.
  Junta feeds RSS urbanos (Electro Wow reggaetón, Billboard Latin, Latin Heat, Remezcla),
  parsea sin librerías, cap `PER_SOURCE` por fuente, cache edge 30 min. Sin API key.
- **`GET /api/wall`** → `{ items:[{type,videoId,title}], lives:[{channelId?|videoId?,title}], updatedAt }`.
  Config del wall + señales **En vivo · RD** desde KV (`WALL_KV`, key `config`); default de 20
  shorts si el KV está vacío. **POST** guarda la config — requiere
  `Authorization: Bearer <ADMIN_PASSWORD>` (secret del Worker).
- **`GET /api/resolve?url=…`** → resuelve una URL de YouTube: video →
  `{ videoId, type, title }`; canal (`/channel/UC…`, `@handle`, `/c/…`, `/user/…`) →
  `{ channelId, type:"livechannel", title }` (para handles fetchea la página del canal).
- **`GET /api/topvideos`** → `{ videos:[{id,title}], note }`. **INACTIVO** — el wall ahora es
  de Shorts (verticales), no de videos horizontales. La Function queda en el repo por si se
  quiere volver a un wall horizontal de top RD (requeriría la var `YOUTUBE_API_KEY`).

## Editar

- Feeds de noticias → array `FEEDS` en `functions/api/news.js`.
- Wall y sección **En vivo · RD** → panel `/admin` (contraseña = `ADMIN_PASSWORD`).
  - Wall: pega URL de YouTube (watch/shorts/live/youtu.be), tipo `music`/`live`/`short`.
  - En vivo: pega la URL de un **canal** (queda fijo — cuando el canal transmita, su
    directo aparece solo, vía embed `live_stream?channel=UC…`) o la URL de un **live
    puntual** (videoId fijo). La sección del home se oculta si no hay señales.
  Verifica que el video sea embebible: `playableInEmbed:true` y sin bloqueo de content-ID
  (algunos sellos, p.ej. LatinAutor-UMPG, bloquean reproducción en sitios externos).

## Local

```bash
npx wrangler dev --port 8790
# abrir http://localhost:8790
```

Sirve assets + ambas rutas API. La API de YouTube **no** funciona con `file://`
(error 153 / origen null). Autoplay solo muteado (regla del navegador).

## Deploy

Cloudflare Workers Builds (repo conectado): Build command vacío, Deploy `npx wrangler deploy`.
Cada `git push` a `main` redespliega. Luego: Custom domains → `noticias.clavorecords.com`.
