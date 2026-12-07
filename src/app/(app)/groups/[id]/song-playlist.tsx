"use client";

import { useEffect, useRef, useState } from "react";
import {
  Box,
  CardContent,
  List,
  Stack,
  Typography,
  Divider,
  LinearProgress,
} from "@mui/material";
import type { SongWithSubmitter } from "@/app/lib/submissions";
import { WidgetEvents } from "./soundcloud-widget";
import { useSoundCloudWidget } from "./use-soundcloud-widget";
import { PlaylistTrack } from "./playlist-track";
import { SortablePlaylistTrack } from "./sortable-playlist-track";
import { PlaylistControls } from "./playlist-controls";
import { PlaylistSeekBar } from "./playlist-seek-bar";

type WidgetEventName =
  | typeof WidgetEvents.READY
  | typeof WidgetEvents.PLAY
  | typeof WidgetEvents.PAUSE
  | typeof WidgetEvents.FINISH
  | typeof WidgetEvents.ERROR
  | typeof WidgetEvents.PLAY_PROGRESS;

const toMs = (value: unknown): number | null =>
  typeof value === "number" && Number.isFinite(value) ? value : null;

const getCurrentPosition = (event: unknown): number | null => {
  if (
    event === null ||
    typeof event !== "object" ||
    !("currentPosition" in event)
  ) {
    return null;
  }
  return toMs(event.currentPosition);
};

interface Props {
  songs: SongWithSubmitter[];
  revealNames: boolean;
  ranking?: { order: string[] } | null;
  loading?: boolean;
  error?: string | null;
}

export default function SongPlaylist({
  songs,
  revealNames,
  ranking,
  loading,
  error,
}: Props) {
  const [currentIndex, setCurrentIndex] = useState<number | null>(null);
  const currentIndexRef = useRef<number | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [positionMs, setPositionMs] = useState(0);
  const [durationMs, setDurationMs] = useState<number | null>(null);
  const trackLoadedRef = useRef(false);
  const loadingRef = useRef(false);
  const loadedUrlRef = useRef<string | null>(null);
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const pendingPlayRef = useRef(false);

  const { widgetRef, isReady } = useSoundCloudWidget(
    iframeRef,
    songs.length > 0 ? songs[0].songUrl : null,
    (url) => {
      loadedUrlRef.current = url;
    },
  );

  const songsRef = useRef(songs);
  const playIndexRef = useRef<(index: number) => void>(() => {});
  useEffect(() => {
    songsRef.current = songs;
  }, [songs]);

  // Reset the seek UI and request the values through the widget's async getters.
  const trackChange = () => {
    setPositionMs(0);
    setDurationMs(null);
    const widget = widgetRef.current;
    const songUrl = loadedUrlRef.current;
    if (!widget || !songUrl) return;
    try {
      widget.getDuration((duration) => {
        if (loadedUrlRef.current !== songUrl) return;
        const durationMs = toMs(duration);
        if (durationMs !== null) setDurationMs(durationMs);
      });
      widget.getPosition((position) => {
        if (loadedUrlRef.current !== songUrl) return;
        const positionMs = toMs(position);
        if (positionMs !== null) setPositionMs(positionMs);
      });
    } catch (error) {
      console.error("Error reading SoundCloud playback time:", error);
    }
  };

  const startPlayback = (index: number) => {
    const widget = widgetRef.current;
    if (!widget || !trackLoadedRef.current) return;
    try {
      widget.play();
    } catch (error) {
      console.error("Error playing widget:", error);
      setIsPlaying(false);
    }
    setCurrentIndex(index);
    currentIndexRef.current = index;
    setIsPlaying(true);
    const song = songsRef.current[index];
    if (song) trackChange();
  };

  const loadAndPlay = (songUrl: string) => {
    const widget = widgetRef.current;
    if (!widget) return;
    loadingRef.current = true;
    trackLoadedRef.current = false;
    loadedUrlRef.current = songUrl;
    pendingPlayRef.current = true;
    setPositionMs(0);
    setDurationMs(null);
    widget.load(songUrl, {
      auto_play: false,
      callback: () => {
        trackLoadedRef.current = true;
        loadingRef.current = false;
        if (!pendingPlayRef.current) return;
        pendingPlayRef.current = false;
        try {
          widget.play();
        } catch (error) {
          console.error("Error playing widget after load:", error);
        }
        trackChange();
      },
    });
  };

  const playIndex = (index: number) => {
    if (!widgetRef.current) return;
    if (loadingRef.current) return;
    const song = songsRef.current[index];
    setCurrentIndex(index);
    currentIndexRef.current = index;

    if (loadedUrlRef.current === song.songUrl && trackLoadedRef.current) {
      startPlayback(index);
      return;
    }
    loadAndPlay(song.songUrl);
  };

  useEffect(() => {
    playIndexRef.current = playIndex;
  });

  useEffect(() => {
    if (songs.length === 0 || !isReady || !widgetRef.current) return;

    const handlers = {} as Record<
      WidgetEventName,
      (...args: unknown[]) => void
    >;

    handlers[WidgetEvents.READY] = () => {
      trackLoadedRef.current = true;
      loadingRef.current = false;
    };
    handlers[WidgetEvents.PLAY] = () => setIsPlaying(true);
    handlers[WidgetEvents.PAUSE] = () => setIsPlaying(false);
    handlers[WidgetEvents.FINISH] = () => {
      const idx = currentIndexRef.current;
      if (idx !== null && idx < songs.length - 1) playIndexRef.current(idx + 1);
      else {
        setIsPlaying(false);
        setPositionMs(0);
      }
    };
    // Audio events include currentPosition in milliseconds.
    handlers[WidgetEvents.PLAY_PROGRESS] = (event) => {
      if (loadedUrlRef.current === null) return;
      const positionMs = getCurrentPosition(event);
      if (positionMs !== null) setPositionMs(positionMs);
    };
    handlers[WidgetEvents.ERROR] = () => {
      trackLoadedRef.current = false;
      loadingRef.current = false;
      pendingPlayRef.current = false;
      setIsPlaying(false);
    };

    const widget = widgetRef.current;
    Object.entries(handlers).forEach(([event, handler]) =>
      widget.bind(event, handler),
    );

    return () => {
      Object.entries(handlers).forEach(([event, handler]) => {
        try {
          widget.unbind(event, handler);
        } catch (error) {
          console.error("Error unbinding SoundCloud widget events:", error);
        }
      });
    };
  }, [songs.length, isReady, widgetRef]);

  const handleSeek = (newPositionMs: number) => {
    const widget = widgetRef.current;
    if (!widget || durationMs === null) return;
    setPositionMs(newPositionMs);
    try {
      widget.seekTo(newPositionMs);
    } catch (error) {
      console.error("Error seeking widget:", error);
    }
  };

  const play = () => {
    if (!widgetRef.current) return;
    if (currentIndex === null) {
      playIndex(0);
    } else {
      try {
        widgetRef.current.play();
      } catch (error) {
        console.error("Error playing widget:", error);
        setIsPlaying(false);
      }
    }
  };
  const pause = () => {
    if (!widgetRef.current) return;
    if (trackLoadedRef.current) {
      try {
        widgetRef.current.pause();
      } catch (error) {
        console.error("Error pausing widget:", error);
        setIsPlaying(false);
      }
    } else {
      setIsPlaying(false);
    }
  };

  const togglePlayPause = () => (isPlaying ? pause() : play());

  const next = () => {
    if (
      widgetRef.current &&
      currentIndex !== null &&
      currentIndex < songs.length - 1
    )
      playIndex(currentIndex + 1);
  };

  const prev = () => {
    if (widgetRef.current && currentIndex !== null && currentIndex > 0)
      playIndex(currentIndex - 1);
  };

  const handleRowPlay = (index: number) => {
    if (currentIndex === null || index !== currentIndex) {
      playIndex(index);
    } else {
      togglePlayPause();
    }
  };

  if (loading) {
    return (
      <Box sx={{ borderRadius: 1, m: 0, p: 0, bgcolor: "background.paper" }}>
        <CardContent sx={{ p: 0 }}>
          <Stack>
            <Typography variant="h3" component="h2">
              Songs
            </Typography>
            <LinearProgress sx={{ mt: 2 }} />
          </Stack>
        </CardContent>
      </Box>
    );
  }

  if (error) {
    return (
      <Box sx={{ borderRadius: 1, m: 0, p: 0, bgcolor: "background.paper" }}>
        <CardContent sx={{ p: 0 }}>
          <Stack>
            <Typography variant="h3" component="h2">
              Songs
            </Typography>
            <Typography color="error" sx={{ mt: 2 }}>
              {error}
            </Typography>
          </Stack>
        </CardContent>
      </Box>
    );
  }

  if (songs.length === 0) {
    return (
      <Box sx={{ borderRadius: 1, m: 0, p: 0, bgcolor: "background.paper" }}>
        <CardContent sx={{ p: 0 }}>
          <Stack>
            <Typography variant="h3" component="h2">
              Songs
            </Typography>
            <Typography sx={{ mt: 2 }}>
              No songs in the playlist yet.
            </Typography>
          </Stack>
        </CardContent>
      </Box>
    );
  }

  return (
    <Box sx={{ borderRadius: 1, m: 0, p: 0, bgcolor: "background.paper" }}>
      <CardContent sx={{ p: 0 }}>
        <Stack>
          <Typography variant="h3" component="h2">
            Songs
          </Typography>
          <Typography variant="body2" color="text.secondary">
            {songs.length} songs
          </Typography>
          <List dense sx={{ mt: 2, p: 0 }}>
            {(ranking ? ranking.order : songs).map((idOrSong, displayIndex) => {
              const song =
                typeof idOrSong === "string"
                  ? songs.find((item) => item.submissionId === idOrSong)
                  : idOrSong;
              if (!song) return null;
              const stableIndex = songs.findIndex(
                (item) => item.submissionId === song.submissionId,
              );
              if (ranking) {
                return (
                  <SortablePlaylistTrack
                    key={song.submissionId}
                    song={song}
                    rank={displayIndex + 1}
                    index={stableIndex}
                    isCurrent={currentIndex === stableIndex}
                    isPlaying={isPlaying}
                    onPlay={handleRowPlay}
                    revealNames={revealNames}
                  />
                );
              }
              return (
                <PlaylistTrack
                  key={song.submissionId}
                  song={song}
                  index={stableIndex}
                  isCurrent={currentIndex === stableIndex}
                  isPlaying={isPlaying}
                  onPlay={handleRowPlay}
                  revealNames={revealNames}
                />
              );
            })}
          </List>
          <Divider sx={{ my: 2 }} />
          <PlaylistSeekBar
            positionMs={positionMs}
            durationMs={durationMs}
            onSeek={handleSeek}
          />
          <PlaylistControls
            isPlaying={isPlaying}
            currentIndex={currentIndex}
            totalSongs={songs.length}
            onPlayPause={togglePlayPause}
            onPrev={prev}
            onNext={next}
          />
        </Stack>
      </CardContent>
      <iframe
        ref={iframeRef}
        src="about:blank"
        title="SoundCloud Player"
        allow="autoplay; encrypted-media"
        style={{
          position: "absolute",
          width: 1,
          height: 1,
          border: 0,
          left: "-9999px",
        }}
      />
    </Box>
  );
}
