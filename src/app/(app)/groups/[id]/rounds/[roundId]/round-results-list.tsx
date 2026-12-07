"use client";

import Accordion from "@mui/material/Accordion";
import AccordionSummary from "@mui/material/AccordionSummary";
import AccordionDetails from "@mui/material/AccordionDetails";
import Avatar from "@mui/material/Avatar";
import Divider from "@mui/material/Divider";
import List from "@mui/material/List";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import ExpandMoreIcon from "@mui/icons-material/ExpandMore";
import MusicNoteIcon from "@mui/icons-material/MusicNote";
import type { RoundResult, SubmissionVote } from "@/app/lib/rankings";
import {
  formatTrackTitle,
  useSoundCloudMetadata,
} from "../../use-soundcloud-metadata";

const ordinal = (rank: number): string => {
  const remainder = rank % 100;
  if (remainder >= 11 && remainder <= 13) return `${rank}th`;
  switch (rank % 10) {
    case 1:
      return `${rank}st`;
    case 2:
      return `${rank}nd`;
    case 3:
      return `${rank}rd`;
    default:
      return `${rank}th`;
  }
};

interface ResultTrackProps {
  result: RoundResult;
  rank: number;
}

function ResultTrack({ result, rank }: ResultTrackProps) {
  const metadata = useSoundCloudMetadata(result.songUrl);
  const pointsLabel =
    result.points === 1 ? "1 point" : `${result.points} points`;
  const votesLabel =
    result.voteCount === 1
      ? `${result.voteCount} vote`
      : `${result.voteCount} votes`;

  return (
    <Stack sx={{ width: "100%" }}>
      <Stack direction="row" sx={{ width: "100%", alignItems: "center" }}>
        <Typography
          variant="body2"
          color="text.secondary"
          sx={{ textAlign: "center", mr: 2 }}
        >
          {rank}.
        </Typography>
        <Avatar
          src={metadata.thumbnailUrl || undefined}
          sx={{ width: 40, height: 40, mr: 2 }}
        >
          {!metadata.thumbnailUrl && <MusicNoteIcon />}
        </Avatar>
        <Stack sx={{ flexGrow: 1, minWidth: 0 }}>
          <Typography variant="body2" noWrap>
            {formatTrackTitle(metadata, result.songUrl)}
          </Typography>
          {metadata.artistName && (
            <Typography variant="body2" color="text.secondary" noWrap>
              {metadata.artistName}
            </Typography>
          )}
          <Typography variant="body2" color="text.disabled">
            {result.displayName}
          </Typography>
        </Stack>
      </Stack>
      <Stack
        direction="row"
        divider={<Divider orientation="vertical" flexItem sx={{ mx: 1 }} />}
        spacing={1}
        sx={{ width: "100%", justifyContent: "space-around", mt: 1, ml: 1 }}
      >
        <Typography variant="body2" color="text.secondary">
          {pointsLabel}
        </Typography>
        <Typography variant="body2" color="text.secondary">
          {votesLabel}
        </Typography>
      </Stack>
    </Stack>
  );
}

interface Props {
  results: RoundResult[];
  votesBySubmission: Record<string, SubmissionVote[]>;
}

export default function RoundResultsList({
  results,
  votesBySubmission,
}: Props) {
  return (
    <List aria-label="Round results" sx={{ mt: 3 }}>
      {results.map((result, index) => {
        const votes = votesBySubmission[result.submissionId] ?? [];
        return (
          <Accordion
            elevation={0}
            key={result.submissionId}
            disableGutters
            sx={{ mb: 0.5 }}
          >
            <AccordionSummary expandIcon={<ExpandMoreIcon />}>
              <ResultTrack result={result} rank={index + 1} />
            </AccordionSummary>
            <AccordionDetails>
              {votes.length === 0 ? (
                <Typography color="text.secondary">
                  Nobody ranked this song.
                </Typography>
              ) : (
                votes.map((vote) => (
                  <Typography key={vote.userId}>
                    {vote.displayName}: {ordinal(vote.rank)}
                  </Typography>
                ))
              )}
            </AccordionDetails>
          </Accordion>
        );
      })}
    </List>
  );
}
