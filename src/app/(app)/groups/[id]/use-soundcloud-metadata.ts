/* SoundCloud oEmbed metadata fetcher */

import { useEffect, useState } from "react";

interface OEmbedResponse {
  html: string;
  title: string;
  author_name: string;
  thumbnail_url: string;
  thumbnail_height: number;
  thumbnail_width: number;
}

export interface MetadataResult {
  artistName: string | null;
  title: string | null;
  thumbnailUrl: string | null;
  playerUrl: string | null;
  loading: boolean;
}

export function formatTrackTitle(
  metadata: Pick<MetadataResult, "title" | "artistName">,
  fallback: string,
): string {
  const rawTitle = metadata.title || fallback;
  const artistSuffix = metadata.artistName
    ? ` by ${metadata.artistName}`
    : null;
  return metadata.title &&
    artistSuffix &&
    rawTitle.toLowerCase().endsWith(artistSuffix.toLowerCase())
    ? rawTitle.slice(0, -artistSuffix.length).trimEnd()
    : rawTitle;
}

const metadataCache = new Map<string, MetadataResult>();

export function useSoundCloudMetadata(songUrl: string): MetadataResult {
  const [metadata, setMetadata] = useState<MetadataResult>({
    artistName: null,
    title: null,
    thumbnailUrl: null,
    playerUrl: null,
    loading: true,
  });

  useEffect(() => {
    const cached = metadataCache.get(songUrl);
    if (cached) {
      queueMicrotask(() => {
        if (cached) {
          setMetadata(cached);
        }
      });
      return;
    }

    let isMounted = true;
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 10000);

    const fetchMetadata = async () => {
      try {
        const response = await fetch(
          `https://soundcloud.com/oembed?format=json&url=${encodeURIComponent(songUrl)}&maxheight=166&maxwidth=600&color=A78BFA`,
          { signal: controller.signal },
        );

        if (!response.ok) {
          throw new Error("Failed to fetch oEmbed data");
        }

        const data: OEmbedResponse = await response.json();

        // Validate that this is a valid SoundCloud player iframe
        if (!data.html || !data.html.includes("w.soundcloud.com/player")) {
          throw new Error("Invalid SoundCloud URL");
        }

        // Extract player URL from iframe
        const parser = new DOMParser();
        const doc = parser.parseFromString(data.html, "text/html");
        const iframe = doc.querySelector("iframe");
        const playerUrl = iframe?.src || null;

        if (!playerUrl || !playerUrl.includes("w.soundcloud.com/player")) {
          throw new Error("Invalid player URL");
        }

        const result: MetadataResult = {
          artistName: data.author_name || null,
          title: data.title || null,
          thumbnailUrl: data.thumbnail_url || null,
          playerUrl: playerUrl,
          loading: false,
        };

        if (isMounted) {
          setMetadata(result);
        }

        // Cache the result
        metadataCache.set(songUrl, result);
      } catch {
        // If fetch fails or URL is invalid, return null values
        const fallbackResult: MetadataResult = {
          artistName: null,
          title: null,
          thumbnailUrl: null,
          playerUrl: null,
          loading: false,
        };

        if (isMounted) {
          setMetadata(fallbackResult);
        }

        // Cache the fallback result
        metadataCache.set(songUrl, fallbackResult);
      } finally {
        clearTimeout(timeout);
      }
    };

    fetchMetadata();

    return () => {
      isMounted = false;
      controller.abort();
      clearTimeout(timeout);
    };
  }, [songUrl]);

  return metadata;
}
