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
}

export function cleanTrackTitle(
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

const METADATA_CACHE_LIMIT = 200;
const metadataCache = new Map<string, MetadataResult>();

function cacheMetadata(songUrl: string, result: MetadataResult) {
  if (metadataCache.has(songUrl)) {
    metadataCache.delete(songUrl);
  }
  metadataCache.set(songUrl, result);
  while (metadataCache.size > METADATA_CACHE_LIMIT) {
    const oldest = metadataCache.keys().next().value;
    if (oldest === undefined) break;
    metadataCache.delete(oldest);
  }
}

const EMPTY_METADATA: MetadataResult = {
  artistName: null,
  title: null,
  thumbnailUrl: null,
};

export function useSoundCloudMetadata(songUrl: string): MetadataResult {
  const [metadata, setMetadata] = useState<MetadataResult>(EMPTY_METADATA);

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

        const result: MetadataResult = {
          artistName: data.author_name || null,
          title: data.title || null,
          thumbnailUrl: data.thumbnail_url || null,
        };

        if (isMounted) {
          setMetadata(result);
        }

        cacheMetadata(songUrl, result);
      } catch {
        // If fetch fails or URL is invalid, return null values
        if (isMounted) {
          setMetadata(EMPTY_METADATA);
        }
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
