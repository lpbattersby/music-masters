"use client";

import { useEffect, useRef, useState } from "react";
import type { Widget } from "./soundcloud-widget";
import { loadWidgetApi, createWidget } from "./soundcloud-widget";

const SOUNDCLOUD_PLAYER_BASE = "https://w.soundcloud.com/player/";

export function useSoundCloudWidget(
  iframeRef: React.RefObject<HTMLIFrameElement | null>,
  initialUrl: string | null,
  onReady?: (url: string) => void,
) {
  const [isReady, setIsReady] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const widgetRef = useRef<Widget | null>(null);

  useEffect(() => {
    if (!initialUrl) return;

    let disposed = false;

    loadWidgetApi()
      .then((SC) => {
        if (disposed || !iframeRef.current || !SC) return;

        const currentSrc = iframeRef.current.src;
        if (
          currentSrc === "about:blank" ||
          !currentSrc.startsWith(SOUNDCLOUD_PLAYER_BASE)
        ) {
          iframeRef.current.src =
            SOUNDCLOUD_PLAYER_BASE +
            "?url=" +
            encodeURIComponent(initialUrl) +
            "&auto_play=false";
        }

        const widget = createWidget(iframeRef.current);
        widgetRef.current = widget;
        setIsReady(true);
        if (onReady) onReady(initialUrl);
      })
      .catch((err) => {
        console.error("Failed to load SoundCloud Widget API:", err);
        setError(err.message);
      });

    return () => {
      disposed = true;
      // Don't null out widgetRef on cleanup - the component may still need it
    };
  }, [iframeRef, initialUrl, onReady]);

  return { widgetRef, isReady, error };
}
