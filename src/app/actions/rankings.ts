"use server";

import { notFound } from "next/navigation";
import { getCurrentUser } from "@/app/lib/auth/dal";
import { getRoundState, RoundState } from "@/app/lib/helpers";
import { isUserMemberOfGroup } from "@/app/lib/groups";
import { getRoundById } from "@/app/lib/rounds";
import {
  getSongSubmissionByRoundAndUser,
  getSubmissionsByRoundId,
} from "@/app/lib/submissions";
import { saveRanking } from "@/app/lib/rankings";
import { type FormState, SaveRankingFormSchema } from "@/app/lib/form-schemas";

export async function saveRankingAction(
  previousState: FormState,
  formData: FormData,
) {
  const submissionIds = formData
    .getAll("submissionIds")
    .filter((value): value is string => typeof value === "string");

  const validatedFields = SaveRankingFormSchema.safeParse({
    roundId: formData.get("roundId"),
    submissionIds,
  });

  if (!validatedFields.success) {
    return {
      errors: validatedFields.error.flatten().fieldErrors,
    };
  }

  const user = await getCurrentUser();
  const round = await getRoundById(validatedFields.data.roundId);

  if (!round || !(await isUserMemberOfGroup(round.groupId, user.userId))) {
    notFound();
  }

  if (getRoundState(round) !== RoundState.Voting) {
    return {
      errors: {
        submissionIds: ["Voting is not open for this round."],
      },
    };
  }

  const submissions = await getSubmissionsByRoundId(round.roundId);
  const ownSubmission = await getSongSubmissionByRoundAndUser(
    round.roundId,
    user.userId,
  );

  const eligibleSubmissionIds = new Set(
    submissions
      .filter(
        (submission) => submission.submissionId !== ownSubmission?.submissionId,
      )
      .map((submission) => submission.submissionId),
  );

  const rankedIds = validatedFields.data.submissionIds;
  const isValidRanking =
    rankedIds.length === eligibleSubmissionIds.size &&
    new Set(rankedIds).size === rankedIds.length &&
    rankedIds.every((submissionId) => eligibleSubmissionIds.has(submissionId));

  if (!isValidRanking) {
    return {
      errors: {
        submissionIds: ["Rank every song except your own submission."],
      },
    };
  }

  await saveRanking({
    roundId: round.roundId,
    userId: user.userId,
    submissionIds: rankedIds,
  });

  return {
    message: "Rankings saved.",
  };
}
