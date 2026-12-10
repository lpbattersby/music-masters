"use client";

import { IconButton, Stack } from "@mui/material";
import { Pause, PlayArrow, SkipPrevious, SkipNext } from "@mui/icons-material";

interface Props {
  isPlaying: boolean;
  currentIndex: number | null;
  totalSongs: number;
  onPlayPause: () => void;
  onPrev: () => void;
  onNext: () => void;
}

export function PlaylistControls({
  isPlaying,
  currentIndex,
  totalSongs,
  onPlayPause,
  onPrev,
  onNext,
}: Props) {
  return (
    <Stack direction="row" spacing={2} sx={{ justifyContent: "space-between" }}>
      <IconButton
        onClick={onPrev}
        disabled={currentIndex === 0 || currentIndex === null}
      >
        <SkipPrevious />
      </IconButton>
      <IconButton onClick={onPlayPause} disabled={totalSongs === 0}>
        {isPlaying ? <Pause /> : <PlayArrow />}
      </IconButton>
      <IconButton
        onClick={onNext}
        disabled={currentIndex === totalSongs - 1 || currentIndex === null}
      >
        <SkipNext />
      </IconButton>
    </Stack>
  );
}
