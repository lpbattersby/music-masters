import { notFound } from "next/navigation";
import { Suspense } from "react";
import { io } from "next/cache";
import Link from "next/link";
import Paper from "@mui/material/Paper";
import Typography from "@mui/material/Typography";
import Divider from "@mui/material/Divider";
import { ArrowBack } from "@mui/icons-material";
import { getCurrentUser, getCurrentUserGroup } from "@/app/lib/auth/dal";
import { getRoundsByGroupId, getRoundById } from "@/app/lib/rounds";
import {
  getResultsByRoundId,
  getRoundChooserFromResults,
  getVotesByRoundId,
  pickWinner,
} from "@/app/lib/rankings";
import { RoundState, getRoundState, findDeadline } from "@/app/lib/round-state";
import { formatDeadlineDate } from "@/app/lib/date-utils";
import DialogButton from "@/app/components/dialog-button";
import CreateRoundForm from "../../_forms/round-form";
import RoundResultsList from "./round-results-list";
import WinnerBanner from "./winner-banner";

export default function RoundResultsPage({
  params,
}: {
  params: Promise<{ id: string; roundId: string }>;
}) {
  return (
    <Suspense fallback={<p>Loading round results...</p>}>
      <RoundResultsPageContent params={params} />
    </Suspense>
  );
}

async function RoundResultsPageContent({
  params,
}: {
  params: Promise<{ id: string; roundId: string }>;
}) {
  await io();
  const { id, roundId } = await params;
  const { group } = await getCurrentUserGroup(id);
  const user = await getCurrentUser();

  const round = await getRoundById(roundId);
  if (!round || round.groupId !== id) {
    notFound();
  }

  const roundState = getRoundState(round);
  if (roundState !== RoundState.Finished) {
    notFound();
  }

  const [results, votesBySubmission] = await Promise.all([
    getResultsByRoundId(roundId),
    getVotesByRoundId(roundId),
  ]);
  const rounds = await getRoundsByGroupId(id);
  const latestRound = rounds[0];
  const chooserId = await getRoundChooserFromResults(id, results);
  const canCreateNextRound =
    latestRound?.roundId === round.roundId && chooserId === user.userId;

  const winner = pickWinner(results);

  return (
    <main className="app-content flex flex-col gap-6">
      <Link
        href={`/groups/${id}`}
        className="inline-block text-blue hover:underline"
      >
        <ArrowBack /> {group.name}
      </Link>
      <Paper
        component="section"
        aria-labelledby="round-results-title"
        sx={{ p: 2 }}
      >
        <Typography variant="h3" component="h2" id="round-results-title">
          {round.name}
        </Typography>
        <Typography color="text.secondary" sx={{ mt: 2 }}>
          {round.description}
        </Typography>
        <Typography color="text.secondary">
          Voting closed {formatDeadlineDate(round.votingDeadline)}
        </Typography>

        <Divider sx={{ my: 3 }} />

        {winner ? (
          <WinnerBanner
            displayName={winner.displayName}
            songUrl={winner.songUrl}
          />
        ) : (
          <Typography color="text.secondary">
            {results.length > 0 ? "No rankings recorded." : "No submissions."}
          </Typography>
        )}

        {results.length > 0 && (
          <RoundResultsList
            results={results}
            votesBySubmission={Object.fromEntries(votesBySubmission)}
          />
        )}

        {canCreateNextRound && (
          <DialogButton
            id="create-next-round-dialog"
            name="Create Next Round"
            buttonLabel="Create Next Round"
            sx={{ width: "100%", mt: 3 }}
          >
            <CreateRoundForm
              group={group}
              submissionDeadline={findDeadline(group.submissionWindowDays)}
              votingDeadline={findDeadline(
                group.submissionWindowDays + group.votingWindowDays,
              )}
            />
          </DialogButton>
        )}
      </Paper>
    </main>
  );
}
