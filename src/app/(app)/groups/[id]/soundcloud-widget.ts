/* SoundCloud Widget API loader */

export interface SCNamespace {
  Widget: (iframeEl: HTMLIFrameElement) => Widget;
  initialize?: (apiReady: () => void) => void;
}

declare global {
  interface Window {
    SC?: SCNamespace;
  }
}

export interface Widget {
  bind(event: string, callback: () => void): void;
  unbind(event: string, callback: () => void): void;
  load(url: string, options?: Record<string, unknown>): void;
  play(): void;
  pause(): void;
  next(): void;
  prev(): void;
  seekTo(position: number): void;
  setVolume(volume: number): void;
}

let widgetApiPromise: Promise<SCNamespace | null> | null = null;

export function loadWidgetApi(): Promise<SCNamespace | null> {
  if (widgetApiPromise) {
    return widgetApiPromise;
  }

  widgetApiPromise = new Promise((resolve, reject) => {
    if (typeof window === "undefined") {
      resolve(null);
      return;
    }

    if (window.SC) {
      resolve(window.SC);
      return;
    }

    const script = document.createElement("script");
    // Add a cache-buster to prevent serving a stale api.js that may be
    // missing or broken.
    script.src = "https://w.soundcloud.com/player/api.js?t=" + Date.now();
    script.async = true;
    script.onload = () => {
      if (window.SC) {
        resolve(window.SC);
      } else {
        reject(new Error("SoundCloud Widget API not loaded"));
      }
    };
    script.onerror = () => {
      reject(new Error("Failed to load SoundCloud Widget API"));
    };

    document.body.appendChild(script);
  });

  return widgetApiPromise;
}

export function createWidget(iframeEl: HTMLIFrameElement): Widget {
  const widget = window.SC?.Widget(iframeEl);
  if (!widget) {
    throw new Error("SoundCloud Widget API not available");
  }
  return widget;
}

export const WidgetEvents = {
  READY: "ready",
  PLAY: "play",
  PAUSE: "pause",
  FINISH: "finish",
  ERROR: "error",
} as const;
