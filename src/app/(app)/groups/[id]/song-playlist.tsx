"use client";

import { useEffect, useRef, useState, useCallback } from "react";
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
import { PlaylistControls } from "./playlist-controls";

type WidgetEventName =
  | typeof WidgetEvents.READY
  | typeof WidgetEvents.PLAY
  | typeof WidgetEvents.PAUSE
  | typeof WidgetEvents.FINISH
  | typeof WidgetEvents.ERROR;

interface Props {
  songs: SongWithSubmitter[];
  revealNames: boolean;
  loading?: boolean;
  error?: string | null;
}

export default function SongPlaylist({
  songs,
  revealNames,
  loading,
  error,
}: Props) {
  const [currentIndex, setCurrentIndex] = useState<number | null>(null);
  const currentIndexRef = useRef<number | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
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
  useEffect(() => {
    songsRef.current = songs;
  }, [songs]);

  const startPlayback = useCallback(
    (index: number) => {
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
    },
    [widgetRef],
  );

  const loadAndPlay = useCallback(
    (songUrl: string) => {
      const widget = widgetRef.current;
      if (!widget) return;
      loadingRef.current = true;
      trackLoadedRef.current = false;
      loadedUrlRef.current = songUrl;
      pendingPlayRef.current = true;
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
        },
      });
    },
    [widgetRef],
  );

  const playIndex = useCallback(
    (index: number) => {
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
    },
    [widgetRef, startPlayback, loadAndPlay],
  );

  useEffect(() => {
    if (songs.length === 0 || !isReady || !widgetRef.current) return;

    const handlers: Record<WidgetEventName, () => void> = {} as Record<
      WidgetEventName,
      () => void
    >;

    handlers[WidgetEvents.READY] = () => {
      trackLoadedRef.current = true;
      loadingRef.current = false;
    };
    handlers[WidgetEvents.PLAY] = () => setIsPlaying(true);
    handlers[WidgetEvents.PAUSE] = () => setIsPlaying(false);
    handlers[WidgetEvents.FINISH] = () => {
      const idx = currentIndexRef.current;
      if (idx !== null && idx < songs.length - 1) playIndex(idx + 1);
      else setIsPlaying(false);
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
      Object.entries(handlers).forEach(([event, handler]) =>
        widget.unbind(event, handler),
      );
    };
  }, [songs.length, isReady, widgetRef, playIndex]);

  const play = () => {
    if (!widgetRef.current) return;
    if (currentIndex === null) {
      playIndex(0);
    } else if (!trackLoadedRef.current) {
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
            {songs.map((song, index) => (
              <PlaylistTrack
                key={song.submissionId}
                song={song}
                index={index}
                isCurrent={currentIndex === index}
                isPlaying={isPlaying}
                onPlay={handleRowPlay}
                revealNames={revealNames}
              />
            ))}
          </List>
          <Divider sx={{ my: 2 }} />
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
