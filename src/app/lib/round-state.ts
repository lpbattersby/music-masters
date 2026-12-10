import { Round } from "@/app/lib/schema";

export function findDeadline(days: number, from = new Date()): string {
  if (!Number.isInteger(days) || days <= 0) {
    throw new Error("Days must be a positive integer");
  }

  const date = new Date(from);
  date.setUTCDate(date.getUTCDate() + days);

  return date.toISOString().slice(0, 10);
}

export enum RoundState {
  Submitting = "Submitting",
  Voting = "Voting",
  Finished = "Finished",
}

export function getRoundState(round: Round, now = new Date()): RoundState {
  const today = now.toISOString().slice(0, 10);

  if (today <= round.submissionDeadline) {
    return RoundState.Submitting;
  }

  if (today <= round.votingDeadline) {
    return RoundState.Voting;
  }

  return RoundState.Finished;
}
