import { getCurrentUser, getCurrentUserGroup } from "@/app/lib/auth/dal";
import { getMembersByGroupId } from "@/app/lib/users";
import { getRoundsByGroupId } from "@/app/lib/rounds";
import {
  getSongSubmissionByRoundAndUser,
  getSubmissionsByRoundId,
} from "@/app/lib/submissions";
import { getRankingByRoundAndUser } from "@/app/lib/rankings";
import GroupInfo from "./group-info";
import Link from "next/link";
import Paper, { type PaperProps } from "@mui/material/Paper";
import Typography from "@mui/material/Typography";
import List from "@mui/material/List";
import ListItem from "@mui/material/ListItem";
import ListItemText from "@mui/material/ListItemText";
import { ArrowBack } from "@mui/icons-material";
import { Suspense, type ReactNode } from "react";
import { io } from "next/cache";
import DialogButton from "@/app/components/dialog-button";
import CreateRoundForm from "./_forms/round-form";
import DeadlineCaption from "./deadline-caption";
import SongSubmissionForm from "./_forms/song-submission-form";
import SongPlaylist from "./_playlist/song-playlist";
import { VotingSection } from "./_playlist/vote-playlist";
import { RoundState, getRoundState, findDeadline } from "@/app/lib/round-state";
import Button from "@mui/material/Button";
import Stack from "@mui/material/Stack";
import Divider from "@mui/material/Divider";
import JoinButton from "./join-button";
import InviteButton from "./invite-button";

export default function GroupPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <Suspense fallback={<p>Loading group...</p>}>
      <GroupPageContent params={params} />
    </Suspense>
  );
}

async function GroupPageContent({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await io();
  const { id } = await params;
  const { group, isMember } = await getCurrentUserGroup(id);
  const user = await getCurrentUser();
  const isOwner = group.createdBy === user.userId;
  const members = await getMembersByGroupId(id);
  const rounds = await getRoundsByGroupId(id);

  const latestRound = rounds.at(0);
  const roundState = latestRound && getRoundState(latestRound);
  const songSubmission =
    latestRound && isMember && roundState === RoundState.Submitting
      ? await getSongSubmissionByRoundAndUser(latestRound.roundId, user.userId)
      : undefined;
  const submissions =
    latestRound &&
    (roundState === RoundState.Voting || roundState === RoundState.Finished)
      ? await getSubmissionsByRoundId(latestRound.roundId)
      : [];

  const isVotingMember =
    roundState === RoundState.Voting && isMember && !!latestRound;
  const ownSubmission =
    isVotingMember && latestRound
      ? await getSongSubmissionByRoundAndUser(latestRound.roundId, user.userId)
      : undefined;
  const eligibleSubmissions = isVotingMember
    ? submissions.filter(
        (submission) => submission.submissionId !== ownSubmission?.submissionId,
      )
    : [];
  const savedRanking =
    isVotingMember && latestRound
      ? await getRankingByRoundAndUser(latestRound.roundId, user.userId)
      : [];
  const canVote = isVotingMember && eligibleSubmissions.length > 0;
  const eligibleIds = new Set(
    eligibleSubmissions.map((submission) => submission.submissionId),
  );
  const savedRankingSet = new Set(savedRanking);
  const initialOrder = [
    ...savedRanking.filter((id) => eligibleIds.has(id)),
    ...[...eligibleIds].filter((id) => !savedRankingSet.has(id)),
  ];

  return (
    <main className="app-content flex flex-col gap-6">
      <Stack
        direction="row"
        sx={{ alignItems: "center", justifyContent: "space-between" }}
      >
        <Link
          href="/dashboard"
          className="inline-block text-blue hover:underline"
        >
          <ArrowBack /> Home
        </Link>
        {isMember ? <InviteButton /> : <JoinButton groupId={id} />}
      </Stack>
      <GroupInfo group={group} />
      <Paper
        component="section"
        aria-labelledby="current-round-title"
        sx={{ p: 2 }}
      >
        <Typography variant="h3" component="h2" id="current-round-title">
          Current round
        </Typography>
        <Typography color="text.secondary" sx={{ mt: 2, mb: 3 }}>
          {latestRound
            ? `${latestRound.name} | ${latestRound.description}`
            : "No round yet."}
        </Typography>

        <Stack direction="column" spacing={2} useFlexGap sx={{ mt: 3 }}>
          {roundState === undefined && isOwner && (
            <DialogButton
              id="create-round-dialog"
              name="Create Round"
              buttonLabel="Create round"
              sx={{ width: "100%" }}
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
          {roundState === RoundState.Submitting && latestRound && (
            <DialogButton
              id={`submit-song-dialog-${latestRound.roundId}`}
              name="Submit Song"
              buttonLabel={
                <>
                  Submit Song{" "}
                  <DeadlineCaption deadline={latestRound.submissionDeadline} />
                </>
              }
              sx={{ width: "100%" }}
            >
              <SongSubmissionForm
                roundId={latestRound.roundId}
                initialSongUrl={songSubmission?.songUrl}
              />
            </DialogButton>
          )}
          {roundState === RoundState.Finished && latestRound && (
            <Button
              component="a"
              href={`/groups/${id}/rounds/${latestRound.roundId}`}
              variant="contained"
              sx={{ width: "100%" }}
            >
              See Results
            </Button>
          )}
        </Stack>
        {canVote && latestRound && (
          <VotingSection
            roundId={latestRound.roundId}
            songs={submissions}
            initialOrder={initialOrder}
            deadline={latestRound.votingDeadline}
          />
        )}
        {!canVote && submissions.length > 0 && (
          <>
            <Divider sx={{ my: 3 }} />
            <SongPlaylist
              songs={submissions}
              revealNames={roundState === RoundState.Finished}
            />
          </>
        )}
      </Paper>
      <SectionPaper titleId="members-title" title="Members">
        {members.map((member) => (
          <ListItem key={member.userId} disableGutters>
            <ListItemText primary={member.displayName} />
          </ListItem>
        ))}
      </SectionPaper>
      <SectionPaper
        titleId="past-rounds-title"
        title="Past Rounds"
        sx={{ color: "info.main", borderStyle: "dashed" }}
      >
        {rounds.slice(1).map((round) => (
          <ListItem key={round.roundId} disableGutters>
            <ListItemText
              primary={
                <Link
                  href={`/groups/${id}/rounds/${round.roundId}`}
                  className="text-blue hover:underline"
                >
                  {round.name}
                </Link>
              }
            />
          </ListItem>
        ))}
      </SectionPaper>
    </main>
  );
}

function SectionPaper({
  titleId,
  title,
  sx,
  children,
}: {
  titleId: string;
  title: string;
  sx?: PaperProps["sx"];
  children: ReactNode;
}) {
  return (
    <Paper
      component="section"
      aria-labelledby={titleId}
      variant="outlined"
      sx={{ bgcolor: "transparent", p: 2, ...sx }}
    >
      <Typography variant="h3" component="h2" id={titleId}>
        {title}
      </Typography>
      <List dense sx={{ mt: 2 }}>
        {children}
      </List>
    </Paper>
  );
}
