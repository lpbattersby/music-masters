"use server";

import { getCurrentUser } from "@/app/lib/auth/dal";
import { createGroupWithOwner, getGroupWithMembership } from "@/app/lib/groups";
import { createMembership } from "@/app/lib/memberships";
import {
  type FormState,
  CreateGroupFormSchema,
  JoinGroupFormSchema,
} from "@/app/lib/form-schemas";
import { notFound, redirect } from "next/navigation";

export async function createGroupAction(
  previousState: FormState,
  formData: FormData,
) {
  const validatedFields = CreateGroupFormSchema.safeParse({
    name: formData.get("name"),
    description: formData.get("description"),
    submissionWindowDays: formData.get("submissionWindowDays"),
    votingWindowDays: formData.get("votingWindowDays"),
  });

  if (!validatedFields.success) {
    return {
      errors: validatedFields.error.flatten().fieldErrors,
    };
  }
  const user = await getCurrentUser();

  const group = await createGroupWithOwner({
    ...validatedFields.data,
    createdBy: user.userId,
  });

  redirect(`/groups/${group.groupId}`);
}

export async function joinGroupAction(formData: FormData) {
  const user = await getCurrentUser();

  const validatedFields = JoinGroupFormSchema.safeParse({
    groupId: formData.get("groupId"),
  });

  if (!validatedFields.success) {
    notFound();
  }

  const result = await getGroupWithMembership(
    validatedFields.data.groupId,
    user.userId,
  );

  if (!result) {
    notFound();
  }

  if (!result.isMember) {
    await createMembership({
      groupId: validatedFields.data.groupId,
      userId: user.userId,
    });
  }
  redirect(`/groups/${validatedFields.data.groupId}`);
}
