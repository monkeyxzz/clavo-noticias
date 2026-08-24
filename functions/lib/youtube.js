/**
 * parseYouTube(input) → { videoId, type } | null
 *
 * Acepta URLs de YouTube (watch, youtu.be, shorts, live, embed) o un videoId crudo.
 * Deduce el tipo por la forma de la URL:
 *   /shorts/ → "short", /live/ → "live", resto → "music".
 * El tipo es solo una sugerencia (el panel lo puede cambiar a mano).
 */
const ID_RE = /^[A-Za-z0-9_-]{11}$/;
const CHANNEL_ID_RE = /^UC[A-Za-z0-9_-]{22}$/;

export function parseYouTube(input) {
  if (!input) return null;
  const raw = String(input).trim();

  // videoId crudo
  if (ID_RE.test(raw)) return { videoId: raw, type: "music" };

  let url;
  try { url = new URL(raw); } catch { return null; }

  const host = url.hostname.replace(/^www\./, "");
  const parts = url.pathname.split("/").filter(Boolean);
  let videoId = null;
  let type = "music";

  if (host === "youtu.be") {
    videoId = parts[0];
  } else if (host.endsWith("youtube.com") || host.endsWith("youtube-nocookie.com")) {
    if (url.pathname.startsWith("/watch")) {
      videoId = url.searchParams.get("v");
    } else if (parts[0] === "shorts") {
      videoId = parts[1]; type = "short";
    } else if (parts[0] === "live") {
      videoId = parts[1]; type = "live";
    } else if (parts[0] === "embed") {
      videoId = parts[1];
    }
  }

  if (!videoId) return null;
  videoId = videoId.slice(0, 11);
  if (!ID_RE.test(videoId)) return null;
  return { videoId, type };
}

/**
 * parseYouTubeChannel(input) → { channelId } | { path } | null
 *
 * Acepta un channelId crudo (UC…), URLs /channel/UC…, o URLs de canal por
 * handle (@nombre), /c/nombre o /user/nombre. Para estas últimas no se puede
 * saber el channelId sin consultar YouTube, así que devuelve { path } y el
 * caller (api/resolve) lo resuelve fetcheando la página del canal.
 * Ignora el sufijo /live (youtube.com/@canal/live ≡ el live del canal).
 */
export function parseYouTubeChannel(input) {
  if (!input) return null;
  const raw = String(input).trim();

  if (CHANNEL_ID_RE.test(raw)) return { channelId: raw };

  let url;
  try { url = new URL(raw); } catch { return null; }

  const host = url.hostname.replace(/^www\.|^m\./, "");
  if (!host.endsWith("youtube.com")) return null;

  const parts = url.pathname.split("/").filter(Boolean);
  if (!parts.length) return null;

  if (parts[0] === "channel" && CHANNEL_ID_RE.test(parts[1] || "")) {
    return { channelId: parts[1] };
  }
  if (parts[0].startsWith("@") && parts[0].length > 1) {
    return { path: "/" + parts[0] };
  }
  if ((parts[0] === "c" || parts[0] === "user") && parts[1]) {
    return { path: "/" + parts[0] + "/" + parts[1] };
  }
  return null;
}

export { CHANNEL_ID_RE };
