"use client";

import { useEffect, useRef, useState, useCallback } from "react";
import {
  Box,
  CardContent,
  List,
  ListItem,
  Stack,
  Typography,
  Avatar,
  IconButton,
  Divider,
} from "@mui/material";
import {
  PlayArrow,
  Pause,
  SkipPrevious,
  SkipNext,
  MusicNote,
} from "@mui/icons-material";
import type { SongWithSubmitter } from "@/app/lib/submissions";
import type { Widget } from "./soundcloud-widget";
import { loadWidgetApi, createWidget, WidgetEvents } from "./soundcloud-widget";
import { useSoundCloudMetadata } from "./use-soundcloud-metadata";

/**
 * Production SoundCloud player page.  The Widget API's load() derives the
 * base from the iframe src by splitting on "?", so the iframe must start
 * on this real player page (not "about:blank") for load() to work.
 */
const SOUNDCLOUD_PLAYER_BASE = "https://w.soundcloud.com/player/";

interface Props {
  songs: SongWithSubmitter[];
  revealNames: boolean;
}

interface SongRowProps {
  song: SongWithSubmitter;
  index: number;
  isCurrent: boolean;
  isPlaying: boolean;
  handleRowPlay: (index: number) => void;
  revealNames: boolean;
}

const SongRow = ({
  song,
  index,
  isCurrent,
  isPlaying,
  handleRowPlay,
  revealNames,
}: SongRowProps) => {
  const metadata = useSoundCloudMetadata(song.songUrl);
  const displayName = revealNames ? song.displayName : null;

  return (
    <ListItem sx={{ p: 0 }}>
      <Stack
        component="div"
        direction="row"
        sx={{ width: "100%", p: 1, "&:hover": { bgcolor: "action.hover" } }}
      >
        <Avatar
          src={metadata.thumbnailUrl || undefined}
          sx={{ width: 40, height: 40, mr: 2 }}
        >
          {!metadata.thumbnailUrl && <MusicNote />}
        </Avatar>
        <Stack sx={{ flexGrow: 1, minWidth: 0, mr: 2 }}>
          <Typography variant="body2" noWrap>
            {metadata.artistName || song.songUrl}
          </Typography>
          <Typography variant="body2" color="text.secondary" noWrap>
            {metadata.title || song.songUrl}
          </Typography>
          {displayName && (
            <Typography variant="body2" color="text.disabled">
              {displayName}
            </Typography>
          )}
        </Stack>
        <IconButton
          onClick={() => handleRowPlay(index)}
          aria-label={
            isCurrent && isPlaying
              ? `Pause ${metadata.title || song.songUrl}`
              : `Play ${metadata.title || song.songUrl}`
          }
        >
          {isCurrent && isPlaying ? <Pause /> : <PlayArrow />}
        </IconButton>
      </Stack>
    </ListItem>
  );
};

export default function SongPlaylist({ songs, revealNames }: Props) {
  const [currentIndex, setCurrentIndex] = useState<number | null>(null);
  const currentIndexRef = useRef<number | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  // A track has finished loading and the widget can actually play/pause it.
  // Only flipped by the widget's own ready event, never optimistically.
  const trackLoadedRef = useRef(false);
  // True while a track load has been requested but the ready event has not
  // yet fired.  Prevents duplicate load() calls from rapid user input.
  const loadingRef = useRef(false);
  // The URL currently loaded in the widget.  Used to skip redundant load()
  // calls when the user clicks play on the already-loaded track.
  const loadedUrlRef = useRef<string | null>(null);
  const widgetRef = useRef<Widget | null>(null);
  const iframeRef = useRef<HTMLIFrameElement>(null);
  // Set by loadAndPlay; consumed exactly once by the load() callback when
  // the new player page reports ready.  play() before the widget is ready
  // is a silent no-op in the SoundCloud API, so the play call is deferred.
  const pendingPlayRef = useRef(false);

  // Keep a ref to songs so playIndex has a stable identity without
  // re-creating it (and re-running the widget effect) on every render.
  const songsRef = useRef(songs);
  useEffect(() => {
    songsRef.current = songs;
  }, [songs]);

  // The widget is currently in a user-gesture context (a click handler),
  // so play() here can bypass cross-site autoplay restrictions even though
  // the player iframe is third-party.
  const startPlayback = useCallback((index: number) => {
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
  }, []);

  // Loads a track without auto-play (cross-site autoplay is blocked by the
  // browser).  The load callback fires via the API's internal onload path
  // when the new player page reports ready — at that point play() works,
  // and the PLAY event updates isPlaying so the UI is correct.
  const loadAndPlay = useCallback((songUrl: string, index: number) => {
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
  }, []);

  const playIndex = useCallback(
    (index: number) => {
      if (!widgetRef.current) return;
      if (loadingRef.current) return;
      const song = songsRef.current[index];
      setCurrentIndex(index);
      currentIndexRef.current = index;

      // If this exact track is already loaded, just play it instead of
      // re-loading.
      if (loadedUrlRef.current === song.songUrl && trackLoadedRef.current) {
        startPlayback(index);
        return;
      }
      loadAndPlay(song.songUrl, index);
    },
    [startPlayback, loadAndPlay],
  );

  useEffect(() => {
    if (songs.length === 0) return;

    let disposed = false;
    const handlers: Record<string, () => void> = {};
    let createdWidget: Widget | null = null;

    loadWidgetApi()
      .then((SC) => {
        if (disposed || !iframeRef.current || !SC) return;

        // Set the iframe src to the first track so the player page loads
        // a valid URL (the base player page without a track 404s).  The
        // player auto-plays on load; this is fine because the user has
        // not yet interacted — the PLAY event will set isPlaying and the
        // UI will show the pause button.  If the user clicks play again,
        // playIndex sees the same URL already loaded and just calls play().
        const currentSrc = iframeRef.current.src;
        if (
          currentSrc === "about:blank" ||
          !currentSrc.startsWith(SOUNDCLOUD_PLAYER_BASE)
        ) {
          iframeRef.current.src =
            SOUNDCLOUD_PLAYER_BASE +
            "?url=" +
            encodeURIComponent(songs[0].songUrl) +
            "&auto_play=false";
          loadedUrlRef.current = songs[0].songUrl;
        }

        const widget = createWidget(iframeRef.current);
        widgetRef.current = widget;
        createdWidget = widget;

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

        Object.entries(handlers).forEach(([event, handler]) =>
          widget.bind(event, handler),
        );
      })
      .catch((error) =>
        console.error("Failed to load SoundCloud Widget API:", error),
      );

    return () => {
      disposed = true;
      // Unbind this run's handlers.  Do NOT pause or null the widget:
      // in React 19 strict mode the effect runs twice and the first
      // run's cleanup would kill playback that the second run depends
      // on.  On true unmount the iframe is removed from the DOM and
      // the widget dies with it.
      const widget = createdWidget;
      if (widget) {
        Object.entries(handlers).forEach(([event, handler]) =>
          widget.unbind(event, handler),
        );
      }
    };
  }, [songs.length]);

  const play = () => {
    if (!widgetRef.current) return;
    if (currentIndex === null) {
      playIndex(0);
    } else if (!trackLoadedRef.current) {
      // Load is in flight or failed; there is nothing to resume yet.
    } else {
      try {
        widgetRef.current.play();
      } catch (error) {
        console.error("Error playing widget:", error);
        setIsPlaying(false);
      }
    }
  };
  // play and pause are used in render for the transport buttons; they don't
  // need to be memoized — they read from refs and widgetRef directly.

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
      // Load never completed; there is nothing to pause.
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

  return (
    <Box sx={{ borderRadius: 1, m: 0, p: 0, bgcolor: "background.paper" }}>
      <CardContent sx={{ p: 0 }}>
        <Stack>
          <Typography variant="h3" component="h2">
            Songs
          </Typography>
          <List dense sx={{ mt: 2, p: 0 }}>
            {songs.map((song, index) => {
              const isCurrent = currentIndex === index;
              return (
                <SongRow
                  key={song.submissionId}
                  song={song}
                  index={index}
                  isCurrent={isCurrent}
                  isPlaying={isPlaying}
                  handleRowPlay={handleRowPlay}
                  revealNames={revealNames}
                />
              );
            })}
          </List>
          <Divider sx={{ my: 2 }} />
          <Stack component="div" direction="row" spacing={2}>
            <IconButton
              onClick={prev}
              disabled={currentIndex === 0 || currentIndex === null}
            >
              <SkipPrevious />
            </IconButton>
            <IconButton onClick={togglePlayPause} disabled={songs.length === 0}>
              {isPlaying ? <Pause /> : <PlayArrow />}
            </IconButton>
            <IconButton
              onClick={next}
              disabled={
                currentIndex === songs.length - 1 || currentIndex === null
              }
            >
              <SkipNext />
            </IconButton>
          </Stack>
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
