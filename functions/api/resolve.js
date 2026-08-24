/**
 * GET /api/resolve?url=<youtube-url>
 *
 * Parsea la URL y devuelve, según el caso:
 *   - video  → { videoId, type, title }        (watch / shorts / live / youtu.be)
 *   - canal  → { channelId, type:"livechannel", title }
 *              (/channel/UC…, @handle, /c/…, /user/…; para handles se fetchea
 *               la página del canal y se extrae el channelId).
 * Pide oEmbed / og:title para autollenar el título.
 * Read-only, público (lo usa el panel para autollenar al agregar).
 */
import { parseYouTube, parseYouTubeChannel } from "../lib/youtube.js";

const UA = { "User-Agent": "ClavoRecordsBot/1.0", "Accept-Language": "es" };

export async function onRequest(context) {
  const { request } = context;
  const u = new URL(request.url).searchParams.get("url") || "";

  // 1) ¿es un video?
  const parsed = parseYouTube(u);
  if (parsed) {
    let title = "";
    try {
      const r = await fetch(
        `https://www.youtube.com/oembed?format=json&url=https://www.youtube.com/watch?v=${parsed.videoId}`,
        { headers: UA }
      );
      if (r.ok) {
        const d = await r.json();
        title = (d.title || "").slice(0, 160);
      }
    } catch { /* título opcional */ }
    return json({ videoId: parsed.videoId, type: parsed.type, title });
  }

  // 2) ¿es un canal? (para la sección En Vivo · RD)
  const ch = parseYouTubeChannel(u);
  if (ch) {
    let channelId = ch.channelId || "";
    let title = "";
    try {
      const path = ch.path || `/channel/${channelId}`;
      const r = await fetch(`https://www.youtube.com${path}`, { headers: UA });
      if (r.ok) {
        const html = await r.text();
        if (!channelId) {
          channelId = (html.match(/"channelId":"(UC[A-Za-z0-9_-]{22})"/) || [])[1] || "";
        }
        const og = (html.match(/<meta property="og:title" content="([^"]*)"/) || [])[1] || "";
        title = decodeEntities(og).slice(0, 160);
      }
    } catch { /* título / lookup opcionales */ }
    if (!channelId) return json({ error: "No se pudo resolver el canal" }, 400);
    return json({ channelId, type: "livechannel", title });
  }

  return json({ error: "URL de YouTube no válida" }, 400);
}

function decodeEntities(s) {
  return (s || "").replace(/&(amp|lt|gt|quot|#39);/g, (m, e) =>
    ({ amp: "&", lt: "<", gt: ">", quot: '"', "#39": "'" }[e]));
}

function json(obj, status = 200) {
  return new Response(JSON.stringify(obj), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Access-Control-Allow-Origin": "*",
    },
  });
}
