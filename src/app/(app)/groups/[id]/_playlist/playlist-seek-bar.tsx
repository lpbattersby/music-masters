"use client";

import { Slider, Stack, Typography } from "@mui/material";

export function formatMs(ms: number | null): string {
  if (ms == null || Number.isNaN(ms) || ms < 0) return "--:--";
  const totalSeconds = Math.floor(ms / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}:${seconds.toString().padStart(2, "0")}`;
}

interface Props {
  positionMs: number;
  durationMs: number | null;
  onSeek: (positionMs: number) => void;
}

export function PlaylistSeekBar({ positionMs, durationMs, onSeek }: Props) {
  const hasDuration = durationMs !== null && durationMs > 0;
  const value = hasDuration ? positionMs : 0;

  return (
    <Stack direction="row" spacing={2} sx={{ alignItems: "center" }}>
      <Typography
        variant="body2"
        color="text.secondary"
        component="span"
        sx={{ minWidth: "2.75rem", fontVariantNumeric: "tabular-nums" }}
      >
        {formatMs(positionMs)}
      </Typography>
      <Slider
        size="small"
        value={value}
        min={0}
        max={hasDuration ? durationMs : 1}
        step={100}
        disabled={!hasDuration}
        onChangeCommitted={(_event, newValue) => {
          onSeek(newValue as number);
        }}
      />
      <Typography
        variant="body2"
        color="text.secondary"
        component="span"
        sx={{
          minWidth: "2.75rem",
          textAlign: "right",
          fontVariantNumeric: "tabular-nums",
        }}
      >
        {formatMs(durationMs)}
      </Typography>
    </Stack>
  );
}
