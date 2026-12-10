"use server";

import {
  UpdateProfileFormSchema,
  type FormState,
} from "@/app/lib/form-schemas";
import { getCurrentUser } from "@/app/lib/auth/dal";
import { updateProfile } from "@/app/lib/users";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

export async function updateProfileAction(
  state: FormState,
  formData: FormData,
) {
  const user = await getCurrentUser();

  const validatedFields = UpdateProfileFormSchema.safeParse({
    displayName: formData.get("displayName"),
    avatar: formData.get("avatar") || null,
  });

  if (!validatedFields.success) {
    return {
      errors: validatedFields.error.flatten().fieldErrors,
    };
  }

  const { displayName, avatar } = validatedFields.data;

  await updateProfile(user.userId, { displayName, avatar });

  revalidatePath("/dashboard");
  revalidatePath("/profile");
  redirect("/dashboard");
}
