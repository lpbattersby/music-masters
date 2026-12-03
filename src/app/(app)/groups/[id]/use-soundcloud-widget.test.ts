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
    const iframeRef = { current: document.createElement("iframe") };
    iframeRef.current.src = "about:blank";

    renderHook(() =>
      useSoundCloudWidget(iframeRef, "https://soundcloud.com/artist/song"),
    );

    await waitFor(() => expect(widgetApiMock.loadWidgetApi).toHaveBeenCalled());

    expect(iframeRef.current.src).toBe(
      "https://w.soundcloud.com/player/?url=" +
        encodeURIComponent("https://soundcloud.com/artist/song") +
        "&auto_play=false",
    );
    expect(widgetApiMock.createWidget).toHaveBeenCalledWith(iframeRef.current);
  });

  it("calls onReady when the widget is initialized", async () => {
    const iframeRef = { current: document.createElement("iframe") };
    iframeRef.current.src = "about:blank";
    const onReady = vi.fn();

    renderHook(() =>
      useSoundCloudWidget(
        iframeRef,
        "https://soundcloud.com/artist/song",
        onReady,
      ),
    );

    await waitFor(() => expect(onReady).toHaveBeenCalled());
    expect(onReady).toHaveBeenCalledWith("https://soundcloud.com/artist/song");
  });

  it("sets isReady to true after initialization", async () => {
    const iframeRef = { current: document.createElement("iframe") };
    iframeRef.current.src = "about:blank";

    const { result } = renderHook(() =>
      useSoundCloudWidget(iframeRef, "https://soundcloud.com/artist/song"),
    );

    expect(result.current.isReady).toBe(false);

    await waitFor(() => expect(result.current.isReady).toBe(true));
  });

  it("does not reinitialize if iframe src is already set", async () => {
    const iframeRef = { current: document.createElement("iframe") };
    iframeRef.current.src =
      "https://w.soundcloud.com/player/?url=" +
      encodeURIComponent("https://soundcloud.com/artist/song") +
      "&auto_play=false";

    renderHook(() =>
      useSoundCloudWidget(iframeRef, "https://soundcloud.com/artist/song"),
    );

    await waitFor(() => expect(widgetApiMock.loadWidgetApi).toHaveBeenCalled());

    // createWidget is still called, but src is not changed
    expect(widgetApiMock.createWidget).toHaveBeenCalledWith(iframeRef.current);
    expect(iframeRef.current.src).toBe(
      "https://w.soundcloud.com/player/?url=" +
        encodeURIComponent("https://soundcloud.com/artist/song") +
        "&auto_play=false",
    );
  });

  it("handles errors during initialization", async () => {
    const iframeRef = { current: document.createElement("iframe") };
    iframeRef.current.src = "about:blank";
    widgetApiMock.loadWidgetApi.mockRejectedValue(
      new Error("Failed to load API"),
    );

    const { result } = renderHook(() =>
      useSoundCloudWidget(iframeRef, "https://soundcloud.com/artist/song"),
    );

    await waitFor(() =>
      expect(result.current.error).toBe("Failed to load API"),
    );
    expect(result.current.isReady).toBe(false);
  });

  it("does not initialize without a URL", async () => {
    const iframeRef = { current: document.createElement("iframe") };
    iframeRef.current.src = "about:blank";

    renderHook(() => useSoundCloudWidget(iframeRef, null));

    await new Promise((resolve) => setTimeout(resolve, 100));

    expect(widgetApiMock.loadWidgetApi).not.toHaveBeenCalled();
  });
});
