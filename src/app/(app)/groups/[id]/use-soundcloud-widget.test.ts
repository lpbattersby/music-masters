// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { renderHook, waitFor } from "@testing-library/react";
import { useSoundCloudWidget } from "./use-soundcloud-widget";

const widgetApiMock = vi.hoisted(() => {
  const createWidget = vi.fn();
  return {
    loadWidgetApi: vi.fn(async () => ({ Widget: createWidget })),
    createWidget,
  };
});

vi.mock("./soundcloud-widget", () => ({
  loadWidgetApi: widgetApiMock.loadWidgetApi,
  createWidget: widgetApiMock.createWidget,
  WidgetEvents: {
    READY: "ready",
    PLAY: "play",
    PAUSE: "pause",
    FINISH: "finish",
    ERROR: "error",
  },
}));

const SONG_URL = "https://soundcloud.com/artist/song";
const EMBED_URL =
  "https://w.soundcloud.com/player/?url=" +
  encodeURIComponent(SONG_URL) +
  "&auto_play=false";

const makeIframeRef = (src = "about:blank") => {
  const iframe = document.createElement("iframe");
  iframe.src = src;
  return { current: iframe };
};

describe("useSoundCloudWidget", () => {
  beforeEach(() => {
    vi.resetModules();
    widgetApiMock.loadWidgetApi.mockClear();
    widgetApiMock.createWidget.mockClear();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("initializes the widget with the provided URL", async () => {
    const iframeRef = makeIframeRef();

    renderHook(() => useSoundCloudWidget(iframeRef, SONG_URL));

    await waitFor(() => expect(widgetApiMock.loadWidgetApi).toHaveBeenCalled());

    expect(iframeRef.current.src).toBe(EMBED_URL);
    expect(widgetApiMock.createWidget).toHaveBeenCalledWith(iframeRef.current);
  });

  it("calls onReady when the widget is initialized", async () => {
    const iframeRef = makeIframeRef();
    const onReady = vi.fn();

    renderHook(() => useSoundCloudWidget(iframeRef, SONG_URL, onReady));

    await waitFor(() => expect(onReady).toHaveBeenCalled());
    expect(onReady).toHaveBeenCalledWith(SONG_URL);
  });

  it("sets isReady to true after initialization", async () => {
    const iframeRef = makeIframeRef();

    const { result } = renderHook(() =>
      useSoundCloudWidget(iframeRef, SONG_URL),
    );

    expect(result.current.isReady).toBe(false);

    await waitFor(() => expect(result.current.isReady).toBe(true));
  });

  it("does not reinitialize if iframe src is already set", async () => {
    const iframeRef = makeIframeRef(EMBED_URL);

    renderHook(() => useSoundCloudWidget(iframeRef, SONG_URL));

    await waitFor(() => expect(widgetApiMock.loadWidgetApi).toHaveBeenCalled());

    // createWidget is still called, but src is not changed
    expect(widgetApiMock.createWidget).toHaveBeenCalledWith(iframeRef.current);
    expect(iframeRef.current.src).toBe(EMBED_URL);
  });

  it("handles errors during initialization", async () => {
    const iframeRef = makeIframeRef();
    widgetApiMock.loadWidgetApi.mockRejectedValue(
      new Error("Failed to load API"),
    );
    const consoleError = vi
      .spyOn(console, "error")
      .mockImplementation(() => {});

    const { result } = renderHook(() =>
      useSoundCloudWidget(iframeRef, SONG_URL),
    );

    await waitFor(() =>
      expect(consoleError).toHaveBeenCalledWith(
        "Failed to load SoundCloud Widget API:",
        expect.any(Error),
      ),
    );
    expect(result.current.isReady).toBe(false);
  });

  it("does not initialize without a URL", async () => {
    const iframeRef = makeIframeRef();

    renderHook(() => useSoundCloudWidget(iframeRef, null));

    await new Promise((resolve) => setTimeout(resolve, 100));

    expect(widgetApiMock.loadWidgetApi).not.toHaveBeenCalled();
  });
});
