import { z } from "zod";

/**
 * Fetch metadata for a SoundCloud URL using the oEmbed endpoint.
 * The function returns the player URL (iframe src), the track title,
 * the artist name, and an artwork image URL.
 *
 * The oEmbed endpoint returns a JSON object that includes:
 *   - html: an iframe element containing the player URL
 *   - title: the track title (may include the artist name)
 *   - author_name: the artist name
 *   - thumbnail_url: artwork image URL
 *
 * The returned trackTitle is sanitized to remove the " by <artist>" suffix
 * if present.
 *
 * @param url The SoundCloud track URL entered by the user.
 * @returns Promise resolving to an object with the required metadata.
 */
export async function fetchSoundCloudMetadata(
  url: string
): Promise<{ playerUrl: string; trackTitle: string; artist: string; artworkUrl: string }> {
  // Ensure the endpoint uses HTTPS
  const endpoint = new URL("https://soundcloud.com/oembed");
  endpoint.searchParams.set("format", "json");
  endpoint.searchParams.set("url", url);
  endpoint.searchParams.set("maxheight", "166");
  endpoint.searchParams.set("maxwidth", "600");
  endpoint.searchParams.set("color", "A78BFA");

  const controller = new AbortController();
  const timeoutId = window.setTimeout(() => controller.abort(), 10000);

  try {
    const response = await fetch(endpoint.toString(), { signal: controller.signal });
    if (!response.ok) {
      throw new Error("Could not fetch SoundCloud oEmbed data.");
    }
    const data = await response.json();
    // Parse the iframe src from the returned html
    const doc = new DOMParser().parseFromString(data.html, "text/html");
    const iframe = doc.querySelector("iframe");
    if (!iframe?.src) {
      throw new Error("No SoundCloud player URL returned.");
    }
    const playerUrl = iframe.src;
    // Ensure it's the correct host
    const player = new URL(playerUrl);
    if (player.hostname !== "w.soundcloud.com") {
      throw new Error("Invalid SoundCloud player host.");
    }
    // Extract the track ID from the iframe src
    const trackId = player.searchParams.get("url");
    if (!trackId) {
      throw new Error("Could not determine track URL.");
    }
    // Use the oEmbed data for title, artist, and artwork
    const titleRaw = data.title as string | undefined;
    const artist = data.author_name as string | undefined;
    const artworkUrl = data.thumbnail_url as string | undefined;
    if (!titleRaw || !artist || !artworkUrl) {
      throw new Error("Incomplete metadata from oEmbed.");
    }
    // Strip " by <artist>" suffix from title if present
    const title = titleRaw.replace(/\s+by\s+.*$/i, "");
    return { playerUrl, trackTitle: title, artist, artworkUrl };
  } finally {
    window.clearTimeout(timeoutId);
  }
}
