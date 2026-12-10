import { vi } from "vitest";

// Mock the global fetch used by the SoundCloudPlayer component.
// Mimics the oEmbed response: the iframe src points to an API endpoint.
// Track URLs get /tracks/{id}; artist page URLs get /users/{id}.
export function mockSoundCloudOembed() {
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string) => {
      const urlObj = new URL(url);
      const trackUrl = urlObj.searchParams.get("url") ?? "";
      const pathSegments = trackUrl
        .replace(/^https?:\/\/[^/]+\//, "")
        .split("/");
      const isArtistPage = pathSegments.length === 1; // only one path segment = artist
      const apiType = isArtistPage ? "users" : "tracks";
      const apiId = isArtistPage
        ? pathSegments[0]
        : (pathSegments.at(-1) ?? "1");
      const apiUrl = `https://api.soundcloud.com/${apiType}/${apiId}`;
      return new Response(
        JSON.stringify({
          html: `<iframe src="https://w.soundcloud.com/player/?url=${encodeURIComponent(
            apiUrl,
          )}"></iframe>`,
        }),
        {
          status: 200,
          headers: { "Content-Type": "application/json" },
        },
      );
    }),
  );
}
