"use client";

import Card from "@mui/material/Card";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import { EmojiEvents } from "@mui/icons-material";
import {
  cleanTrackTitle,
  useSoundCloudMetadata,
} from "../../use-soundcloud-metadata";

interface Props {
  displayName: string;
  songUrl: string;
}

export default function WinnerBanner({ displayName, songUrl }: Props) {
  const metadata = useSoundCloudMetadata(songUrl);
  const title = cleanTrackTitle(metadata, songUrl);
  const byline = metadata.artistName ? ` by ${metadata.artistName}` : "";
  const songLabel = `${title}${byline}`;

  return (
    <Card className="gradient-border" sx={{ p: 2 }}>
      <Stack direction="column" spacing={1} sx={{ alignItems: "center" }}>
        <Typography
          variant="h5"
          sx={{
            overflowWrap: "anywhere",
            minWidth: 0,
            gap: 1,
            display: "flex",
            alignItems: "center",
          }}
        >
          <EmojiEvents color="warning" />
          Winner: {displayName}
        </Typography>
        <Typography
          variant="body1"
          color="text.secondary"
          sx={{ overflowWrap: "anywhere", minWidth: 0 }}
        >
          {songLabel}
        </Typography>
      </Stack>
    </Card>
  );
}
