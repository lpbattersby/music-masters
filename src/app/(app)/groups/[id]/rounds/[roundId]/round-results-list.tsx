"use client";

import Accordion from "@mui/material/Accordion";
import AccordionSummary from "@mui/material/AccordionSummary";
import AccordionDetails from "@mui/material/AccordionDetails";
import Divider from "@mui/material/Divider";
import List from "@mui/material/List";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import ExpandMoreIcon from "@mui/icons-material/ExpandMore";
import type { RoundResult, SubmissionVote } from "@/app/lib/rankings";
import {
  cleanTrackTitle,
  useSoundCloudMetadata,
} from "@/app/soundcloud/use-metadata";
import { TrackMeta } from "@/app/soundcloud/track-meta";
import UserAvatar from "@/app/components/user-avatar";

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

const plural = (count: number, word: string): string =>
  `${count} ${word}${count === 1 ? "" : "s"}`;

interface ResultTrackProps {
  result: RoundResult;
  rank: number;
}

function ResultTrack({ result, rank }: ResultTrackProps) {
  const metadata = useSoundCloudMetadata(result.songUrl);
  const pointsLabel = plural(result.points, "point");
  const votesLabel = plural(result.voteCount, "vote");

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
        <TrackMeta
          metadata={metadata}
          title={cleanTrackTitle(metadata, result.songUrl)}
          artistName={metadata.artistName}
          displayName={result.displayName}
        />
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

function VoteRankChart({ votes }: { votes: SubmissionVote[] }) {
  const maxRank = Math.max(...votes.map((vote) => vote.rank));

  return (
    <Stack spacing={1} sx={{ width: "100%" }}>
      {Array.from({ length: maxRank }, (_, index) => index + 1).map((rank) => (
        <Stack
          key={rank}
          direction="row"
          spacing={1}
          sx={{ alignItems: "center" }}
        >
          <Typography
            variant="body2"
            color="text.secondary"
            sx={{ minWidth: 40 }}
          >
            {ordinal(rank)}
          </Typography>
          {votes
            .filter((vote) => vote.rank === rank)
            .map((vote) => (
              <span key={vote.userId} title={vote.displayName}>
                <UserAvatar
                  userId={vote.userId}
                  displayName={vote.displayName}
                  avatar={vote.avatar}
                  size={28}
                />
              </span>
            ))}
        </Stack>
      ))}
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
                <VoteRankChart votes={votes} />
              )}
            </AccordionDetails>
          </Accordion>
        );
      })}
    </List>
  );
}
