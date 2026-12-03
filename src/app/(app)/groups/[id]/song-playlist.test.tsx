// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { SongWithSubmitter } from "@/app/lib/submissions";
import SongPlaylist from "./song-playlist";

vi.stubGlobal(
  "fetch",
  vi.fn(async (url: string) => {
    const urlObj = new URL(String(url));
    const trackUrl = urlObj.searchParams.get("url") ?? "";
    const pathSegments = trackUrl.replace(/^https?:\/\/[^/]+\//, "").split("/");
    const isArtistPage = pathSegments.length === 1;
    const apiType = isArtistPage ? "users" : "tracks";
    const apiId = isArtistPage ? pathSegments[0] : (pathSegments.at(-1) ?? "1");
    const apiUrl = `https://api.soundcloud.com/${apiType}/${apiId}`;
    return new Response(
      JSON.stringify({
        html: `<iframe src="https://w.soundcloud.com/player/?url=${encodeURIComponent(
          apiUrl,
        )}"></iframe>`,
      }),
      { status: 200, headers: { "Content-Type": "application/json" } },
    );
  }),
);

// Mirror the Widget API's event payload and asynchronous getter callbacks.
const createMockWidget = () => {
  const handlers: Record<string, ((...args: unknown[]) => void)[]> = {};
  const calls = {
    load: vi.fn(),
    play: vi.fn(),
    pause: vi.fn(),
    seekTo: vi.fn(),
    next: vi.fn(),
    prev: vi.fn(),
  };
  const emit = (event: string, ...args: unknown[]) =>
    handlers[event]?.forEach((h) => h(...args));
  const widget = {
    bind: (event: string, callback: (...args: unknown[]) => void) => {
      handlers[event] = [...(handlers[event] ?? []), callback];
    },
    unbind: (event: string, callback: (...args: unknown[]) => void) => {
      handlers[event] = (handlers[event] ?? []).filter((h) => h !== callback);
    },
    ...calls,
    setVolume: vi.fn(),
    getDuration: vi.fn(function (
      this: unknown,
      callback: (duration: number) => void,
    ) {
      callback(180_000);
      return this;
    }),
    getPosition: vi.fn(function (
      this: unknown,
      callback: (position: number) => void,
    ) {
      callback(0);
      return this;
    }),
    _emit: emit,
    _boundCount: () =>
      Object.values(handlers).reduce((sum, h) => sum + h.length, 0),
  };
  return widget;
};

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
    PLAY_PROGRESS: "playProgress",
  },
}));

const songs: SongWithSubmitter[] = [
  {
    submissionId: "sub-1",
    songUrl: "https://soundcloud.com/artist/song-1",
    displayName: "Alice",
  },
  {
    submissionId: "sub-2",
    songUrl: "https://soundcloud.com/artist/song-2",
    displayName: "Bob",
  },
  {
    submissionId: "sub-3",
    songUrl: "https://soundcloud.com/artist/song-3",
    displayName: "Charlie",
  },
];

// Renders the playlist wired to a fresh mock widget. The READY event is
// emitted after the component binds its widget event handlers, which
// happens after waitReady() resolves.
const setupPlayer = () => {
  const mock = createMockWidget();
  widgetApiMock.createWidget.mockImplementation(() => mock);
  const result = render(<SongPlaylist songs={songs} revealNames={true} />);
  return { mock, ...result };
};

const playButton = (url: string) =>
  screen.getByRole("button", { name: `Play ${url}` });

const pauseButton = (url: string) =>
  screen.getByRole("button", { name: `Pause ${url}` });

const emitPaused = (mock: ReturnType<typeof createMockWidget>) => {
  act(() => {
    mock._emit("pause");
  });
};

const emitReady = (mock: ReturnType<typeof createMockWidget>) => {
  act(() => {
    mock._emit("ready");
  });
};

// Waits for the component to wire up the widget, bind handlers, and load metadata.
const waitReady = (mock: ReturnType<typeof createMockWidget>) =>
  waitFor(() => {
    expect(widgetApiMock.loadWidgetApi).toHaveBeenCalled();
    expect(widgetApiMock.createWidget).toHaveBeenCalled();
    expect(mock._boundCount()).toBeGreaterThan(0);
    expect(playButton(songs[0].songUrl)).toBeInTheDocument();
  });

describe("SongPlaylist SoundCloud widget wiring", () => {
  beforeEach(() => {
    vi.resetModules();
    widgetApiMock.loadWidgetApi.mockClear();
    widgetApiMock.createWidget.mockClear();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("initialises the iframe with the real player page for the first song", async () => {
    const { mock } = setupPlayer();

    await waitReady(mock);

    const iframe = document.querySelector(
      "iframe[title='SoundCloud Player']",
    ) as HTMLIFrameElement;
    expect(iframe).toBeTruthy();
    expect(iframe.src).toBe(
      "https://w.soundcloud.com/player/?url=" +
        encodeURIComponent(songs[0].songUrl) +
        "&auto_play=false",
    );
    // The widget is created after the src is set.
    expect(mock._boundCount()).toBeGreaterThan(0);
  });

  it("plays, pauses, and plays again without console errors", async () => {
    const event = userEvent.setup();
    const { mock } = setupPlayer();
    const errors: unknown[] = [];
    vi.spyOn(console, "error").mockImplementation((...args: unknown[]) =>
      errors.push(args),
    );

    await waitReady(mock);
    emitReady(mock);

    // 1. Press play on the first song: the track is already loaded via
    //    the initial iframe src, so the widget resumes directly without
    //    a redundant load() that would reset playback.
    await event.click(playButton(songs[0].songUrl));
    await waitFor(() => expect(mock.play).toHaveBeenCalledTimes(1));
    expect(mock.load).not.toHaveBeenCalled();
    // The row button flips to Pause while the track is playing.
    expect(pauseButton(songs[0].songUrl)).toBeInTheDocument();

    // 2. Press pause: the widget is paused and nothing is thrown.
    await event.click(pauseButton(songs[0].songUrl));
    await waitFor(() => expect(mock.pause).toHaveBeenCalledTimes(1));
    emitPaused(mock);
    expect(errors).toEqual([]);

    // 3. Press play again: the widget resumes without reloading.
    await event.click(playButton(songs[0].songUrl));
    await waitFor(() => expect(mock.play).toHaveBeenCalledTimes(2));
    expect(mock.load).not.toHaveBeenCalled();
    expect(errors).toEqual([]);
  });

  it("does not call pause on a widget whose track is still loading", async () => {
    const event = userEvent.setup();
    const { mock, rerender } = setupPlayer();
    const errors: unknown[] = [];
    vi.spyOn(console, "error").mockImplementation((...args: unknown[]) =>
      errors.push(args),
    );

    // Suppress the initial READY that setupPlayer queues so the track
    // is never marked as loaded.
    widgetApiMock.createWidget.mockClear();
    rerender(<SongPlaylist songs={songs} revealNames={true} />);
    // Re-arm the widget mock without the ready emission.
    widgetApiMock.createWidget.mockImplementation(() => mock);

    await waitReady(mock);

    // Click play on the current track while it is still loading.
    await event.click(playButton(songs[0].songUrl));
    expect(mock.load).toHaveBeenCalledTimes(1);
    expect(mock.load).toHaveBeenCalledWith(songs[0].songUrl, {
      auto_play: false,
      callback: expect.any(Function),
    });

    // The track never finished loading, so isPlaying is never set to true
    // and the pause button is never shown.  No errors are logged.
    expect(mock.pause).not.toHaveBeenCalled();
    expect(errors).toEqual([]);
    expect(playButton(songs[0].songUrl)).toBeInTheDocument();
    expect(() => pauseButton(songs[0].songUrl)).toThrow();
  });

  it("resumes via the transport play button after pausing", async () => {
    const event = userEvent.setup();
    const { mock } = setupPlayer();

    await waitReady(mock);
    emitReady(mock);

    // Start playing the first song (direct play, no load).
    await event.click(playButton(songs[0].songUrl));
    await waitFor(() => expect(mock.play).toHaveBeenCalledTimes(1));

    // Pause via the transport controls.
    const transportPause = screen
      .getAllByRole("button")
      .find((btn) => btn.querySelector("svg[data-testid='PauseIcon']"));
    expect(transportPause).toBeDefined();
    await event.click(transportPause!);
    await waitFor(() => expect(mock.pause).toHaveBeenCalledTimes(1));
    emitPaused(mock);

    // Play again via the transport controls: resumes, does not reload.
    const transportPlay = screen
      .getAllByRole("button")
      .find((btn) => btn.querySelector("svg[data-testid='PlayArrowIcon']"));
    expect(transportPlay).toBeDefined();
    await event.click(transportPlay!);
    await waitFor(() => expect(mock.play).toHaveBeenCalledTimes(2));
    expect(mock.load).not.toHaveBeenCalled();
  });

  it("loads a different song when its row is clicked", async () => {
    const event = userEvent.setup();
    const { mock } = setupPlayer();

    await waitReady(mock);

    await event.click(playButton(songs[1].songUrl));
    expect(mock.load).toHaveBeenCalledTimes(1);
    expect(mock.load).toHaveBeenCalledWith(songs[1].songUrl, {
      auto_play: false,
      callback: expect.any(Function),
    });
  });

  it("reloads a previous song when skipping back", async () => {
    const event = userEvent.setup();
    const { mock } = setupPlayer();

    await waitReady(mock);
    emitReady(mock);

    // Play first song
    await event.click(playButton(songs[0].songUrl));
    await waitFor(() => expect(mock.play).toHaveBeenCalledTimes(1));

    // Skip forward to second song
    await event.click(playButton(songs[1].songUrl));
    await waitFor(() =>
      expect(mock.load).toHaveBeenCalledWith(
        songs[1].songUrl,
        expect.anything(),
      ),
    );

    // Simulate the widget finishing loading song 1 by calling its callback
    const loadCall = mock.load.mock.calls.find(
      (call) => call[0] === songs[1].songUrl,
    );
    expect(loadCall).toBeDefined();
    const loadCallback = loadCall![1].callback;
    act(() => {
      loadCallback();
    });

    // Skip back to first song - should reload it
    await event.click(playButton(songs[0].songUrl));
    await waitFor(() =>
      expect(mock.load).toHaveBeenCalledWith(
        songs[0].songUrl,
        expect.anything(),
      ),
    );

    // Verify load was called twice: once for song 1, once for song 0 again
    expect(mock.load).toHaveBeenCalledTimes(2);
  });

  it("unbinds the widget on unmount", async () => {
    const event = userEvent.setup();
    const { mock, unmount } = setupPlayer();

    await waitReady(mock);
    emitReady(mock);

    // Start playing.
    await event.click(playButton(songs[0].songUrl));
    await waitFor(() => expect(mock.play).toHaveBeenCalledTimes(1));

    const boundBeforeUnmount = mock._boundCount();
    expect(boundBeforeUnmount).toBeGreaterThan(0);

    // Unmounting unbinds the widget's event handlers.  No pause is
    // issued: on a true unmount the iframe is removed from the DOM and
    // the widget dies with it, and pausing would break React 19 strict
    // mode re-mounts.
    unmount();
    expect(mock._boundCount()).toBe(0);
  });

  it("tracks progress events and seeks to the selected position", async () => {
    const event = userEvent.setup();
    const { mock } = setupPlayer();
    const errors: unknown[] = [];
    vi.spyOn(console, "error").mockImplementation((...args: unknown[]) =>
      errors.push(args),
    );

    await waitReady(mock);
    emitReady(mock);

    // Start playing the first song.
    await event.click(playButton(songs[0].songUrl));
    await waitFor(() => expect(mock.play).toHaveBeenCalledTimes(1));

    act(() => {
      mock._emit("playProgress", { currentPosition: 30_000 });
    });

    const seekBar = screen.getByRole("slider");
    expect(seekBar).toBeInTheDocument();
    expect(seekBar).toHaveAttribute("aria-valuenow", "30000");
    expect(seekBar).toHaveAttribute("aria-valuemax", "180000");

    act(() => seekBar.focus());
    await event.keyboard("{ARROWRIGHT}");
    expect(mock.seekTo).toHaveBeenCalledWith(30_100);
    expect(errors).toEqual([]);
  });

  it("ignores malformed progress event payloads", async () => {
    const event = userEvent.setup();
    const { mock } = setupPlayer();
    const errors: unknown[] = [];
    vi.spyOn(console, "error").mockImplementation((...args: unknown[]) =>
      errors.push(args),
    );

    await waitReady(mock);
    emitReady(mock);

    await event.click(playButton(songs[0].songUrl));
    await waitFor(() => expect(mock.play).toHaveBeenCalledTimes(1));

    // A malformed position must not overwrite the valid getter response.
    act(() => {
      mock._emit("playProgress", { position: 45_000 });
    });

    const seekBar = screen.getByRole("slider");
    expect(seekBar).toBeInTheDocument();
    expect(seekBar).toHaveAttribute("aria-valuenow", "0");
    expect(seekBar).toHaveAttribute("aria-valuemax", "180000");
    expect(errors).toEqual([]);
  });

  it("shows loading state", () => {
    render(<SongPlaylist songs={[]} loading revealNames={true} />);
    expect(screen.getByRole("progressbar")).toBeTruthy();
  });

  it("shows empty state when no songs", () => {
    render(<SongPlaylist songs={[]} revealNames={true} />);
    expect(screen.getByText("No songs in the playlist yet.")).toBeTruthy();
  });

  it("shows track count in header", () => {
    render(<SongPlaylist songs={songs} revealNames={true} />);
    expect(screen.getByText("3 songs")).toBeTruthy();
  });

  it("handles error state", () => {
    render(
      <SongPlaylist
        songs={[]}
        error="Failed to load tracks"
        revealNames={true}
      />,
    );
    expect(screen.getByText("Failed to load tracks")).toBeTruthy();
  });
});
