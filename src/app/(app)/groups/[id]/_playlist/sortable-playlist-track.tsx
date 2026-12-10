"use client";

import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { Box, Stack, Typography } from "@mui/material";
import { DragIndicator } from "@mui/icons-material";
import type { SongWithSubmitter } from "@/app/lib/submissions";
import { PlaylistTrack } from "./playlist-track";

interface Props {
  song: SongWithSubmitter;
  rank: number;
  index: number;
  isCurrent: boolean;
  isPlaying: boolean;
  onPlay: (index: number) => void;
  revealNames: boolean;
}

export function SortablePlaylistTrack({
  song,
  rank,
  index,
  isCurrent,
  isPlaying,
  onPlay,
  revealNames,
}: Props) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: song.submissionId });

  return (
    <Box
      ref={setNodeRef as (node: HTMLDivElement | null) => void}
      style={{
        transform: CSS.Transform.toString(transform),
        transition,
      }}
      sx={{
        display: "flex",
        alignItems: "center",
        opacity: isDragging ? 0.6 : 1,
        bgcolor: isDragging ? "action.hover" : "transparent",
      }}
    >
      <Stack
        {...attributes}
        {...listeners}
        aria-label={`Reorder rank ${rank}`}
        sx={{
          px: 1,
          cursor: "grab",
          touchAction: "none",
          color: "text.disabled",
          "&:active": { cursor: "grabbing" },
        }}
      >
        <DragIndicator fontSize="small" />
      </Stack>
      <Typography
        variant="body2"
        sx={{ width: 32, flexShrink: 0, textAlign: "center" }}
      >
        {rank}
      </Typography>
      <Box sx={{ flexGrow: 1, minWidth: 0 }}>
        <PlaylistTrack
          song={song}
          index={index}
          isCurrent={isCurrent}
          isPlaying={isPlaying}
          onPlay={onPlay}
          revealNames={revealNames}
        />
      </Box>
    </Box>
  );
}
