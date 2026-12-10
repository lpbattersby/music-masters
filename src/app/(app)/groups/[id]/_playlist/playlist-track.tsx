"use client";

import { IconButton, ListItem, Stack } from "@mui/material";
import { Pause, PlayArrow } from "@mui/icons-material";
import type { SongWithSubmitter } from "@/app/lib/submissions";
import {
  cleanTrackTitle,
  useSoundCloudMetadata,
} from "@/app/soundcloud/use-metadata";
import { TrackMeta } from "@/app/soundcloud/track-meta";

interface Props {
  song: SongWithSubmitter;
  index: number;
  isCurrent: boolean;
  isPlaying: boolean;
  onPlay: (index: number) => void;
  revealNames: boolean;
}

export function PlaylistTrack({
  song,
  index,
  isCurrent,
  isPlaying,
  onPlay,
  revealNames,
}: Props) {
  const metadata = useSoundCloudMetadata(song.songUrl);
  const displayName = revealNames ? song.displayName : null;
  const title = cleanTrackTitle(metadata, song.songUrl);

  return (
    <ListItem sx={{ p: 0 }}>
      <Stack
        component="div"
        direction="row"
        sx={{ width: "100%", p: 1, "&:hover": { bgcolor: "action.hover" } }}
      >
        <TrackMeta
          metadata={metadata}
          title={title}
          artistName={metadata.artistName || song.songUrl}
          displayName={displayName}
          stackSx={{ mr: 2 }}
        />
        <IconButton
          onClick={() => onPlay(index)}
          aria-label={
            isCurrent && isPlaying ? `Pause ${title}` : `Play ${title}`
          }
        >
          {isCurrent && isPlaying ? <Pause /> : <PlayArrow />}
        </IconButton>
      </Stack>
    </ListItem>
  );
}
