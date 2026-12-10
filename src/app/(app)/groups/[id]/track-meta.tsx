"use client";

import { Avatar, Stack, Typography } from "@mui/material";
import type { StackProps } from "@mui/material";
import { MusicNote } from "@mui/icons-material";
import type { MetadataResult } from "./use-soundcloud-metadata";

interface Props {
  metadata: MetadataResult;
  title: string;
  artistName: string | null;
  displayName?: string | null;
  stackSx?: StackProps["sx"];
}

export function TrackMeta({
  metadata,
  title,
  artistName,
  displayName,
  stackSx,
}: Props) {
  return (
    <>
      <Avatar
        src={metadata.thumbnailUrl || undefined}
        sx={{ width: 40, height: 40, mr: 2 }}
      >
        {!metadata.thumbnailUrl && <MusicNote />}
      </Avatar>
      <Stack sx={{ flexGrow: 1, minWidth: 0, ...stackSx }}>
        <Typography variant="body2" noWrap>
          {title}
        </Typography>
        {artistName && (
          <Typography variant="body2" color="text.secondary" noWrap>
            {artistName}
          </Typography>
        )}
        {displayName && (
          <Typography variant="body2" color="text.disabled">
            {displayName}
          </Typography>
        )}
      </Stack>
    </>
  );
}
