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

export interface WidgetLoadOptions {
  auto_play?: boolean;
  callback?: () => void;
}

// Widget getters return their values asynchronously through callbacks.
export interface Widget {
  bind(event: string, callback: (...args: unknown[]) => void): this;
  unbind(event: string, callback: (...args: unknown[]) => void): this;
  load(url: string, options?: WidgetLoadOptions): this;
  play(): this;
  pause(): this;
  toggle(): this;
  next(): this;
  prev(): this;
  skip(): this;
  seekTo(position: number): this;
  setVolume(volume: number): this;
  getPosition(callback: (position: number) => void): this;
  getDuration(callback: (duration: number) => void): this;
  isPaused(callback: (paused: boolean) => void): this;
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
  PLAY_PROGRESS: "playProgress",
  SEEK: "seek",
} as const;
