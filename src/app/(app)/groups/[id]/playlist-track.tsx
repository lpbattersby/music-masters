"use client";

import { Avatar, IconButton, ListItem, Stack, Typography } from "@mui/material";
import { Pause, PlayArrow, MusicNote } from "@mui/icons-material";
import type { SongWithSubmitter } from "@/app/lib/submissions";
import { useSoundCloudMetadata } from "./use-soundcloud-metadata";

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
  const rawTitle = metadata.title || song.songUrl;
  const artistSuffix = metadata.artistName
    ? ` by ${metadata.artistName}`
    : null;
  const title =
    metadata.title &&
    artistSuffix &&
    rawTitle.toLowerCase().endsWith(artistSuffix.toLowerCase())
      ? rawTitle.slice(0, -artistSuffix.length).trimEnd()
      : rawTitle;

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
            {title}
          </Typography>
          <Typography variant="body2" color="text.secondary" noWrap>
            {metadata.artistName || song.songUrl}
          </Typography>
          {displayName && (
            <Typography variant="body2" color="text.disabled">
              {displayName}
            </Typography>
          )}
        </Stack>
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
