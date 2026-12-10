import * as z from "zod";
import { createInsertSchema } from "drizzle-zod";
import { groups, users } from "./schema";

export const SignupFormSchema = createInsertSchema(users, {
  displayName: (schema) =>
    schema
      .trim()
      .min(2, { error: "Name must be at least 2 characters long." })
      .max(50, { error: "Name must be at most 50 characters long." }),
  username: (schema) =>
    schema
      .trim()
      .min(2, { error: "Username must be at least 2 characters long." })
      .max(30, { error: "Username must be at most 30 characters long." }),
})
  .pick({
    displayName: true,
    username: true,
  })
  .extend({
    password: z
      .string()
      .min(8, { error: "Be at least 8 characters long" })
      .max(72, { error: "Password must be at most 72 characters long." })
      .regex(/[a-zA-Z]/, {
        error: "Contain at least one letter.",
      })
      .regex(/[0-9]/, {
        error: "Contain at least one number.",
      })
      .regex(/[^a-zA-Z0-9]/, {
        error: "Contain at least one special character.",
      }),
  });

export const CreateGroupFormSchema = createInsertSchema(groups, {
  name: (schema) =>
    schema.trim().min(2, { error: "Name must be at least 2 characters long." }),
  description: (schema) =>
    schema
      .trim()
      .min(3, { error: "Description must be at least 3 characters long." }),
  submissionWindowDays: z.coerce
    .number()
    .int()
    .positive({ error: "Submission window must be at least 1 day." })
    .max(365, { error: "Submission window must be at most 365 days." }),
  votingWindowDays: z.coerce
    .number()
    .int()
    .positive({ error: "Voting window must be at least 1 day." })
    .max(365, { error: "Voting window must be at most 365 days." }),
}).pick({
  name: true,
  description: true,
  submissionWindowDays: true,
  votingWindowDays: true,
});

export const JoinGroupFormSchema = z.object({
  groupId: z.uuid({ error: "A valid group is required." }),
});

export const UpdateProfileFormSchema = z.object({
  displayName: z
    .string()
    .trim()
    .min(2, { error: "Name must be at least 2 characters long." }),
  avatar: z
    .string()
    .regex(/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/, {
      error: "Upload a valid image.",
    })
    .max(500_000, { error: "Image is too large." })
    .nullable(),
});

export type FormState =
  | {
      errors?: {
        displayName?: string[];
        username?: string[];
        password?: string[];
        avatar?: string[];
        name?: string[];
        description?: string[];
        submissionWindowDays?: string[];
        votingWindowDays?: string[];
        submissionDeadline?: string[];
        votingDeadline?: string[];
        groupId?: string[];
        songUrl?: string[];
        roundId?: string[];
        submissionIds?: string[];
      };
      message?: string;
    }
  | undefined;

export const LoginFormSchema = SignupFormSchema.pick({ username: true }).extend(
  {
    password: z.string().min(1, { error: "Enter your password." }),
  },
);

export const CreateRoundFormSchema = z
  .object({
    groupId: z.uuid({ error: "A valid group is required." }),
    name: z
      .string()
      .trim()
      .min(2, { error: "Name must be at least 2 characters long." }),
    description: z
      .string()
      .trim()
      .min(3, { error: "Description must be at least 3 characters long." }),
    submissionDeadline: z.iso
      .date()
      .refine((date) => date > new Date().toISOString().slice(0, 10), {
        error: "Submission deadline must be after today (UTC).",
      }),
    votingDeadline: z.iso
      .date()
      .refine((date) => date > new Date().toISOString().slice(0, 10), {
        error: "Voting deadline must be after today (UTC).",
      }),
  })
  .refine((data) => data.votingDeadline > data.submissionDeadline, {
    path: ["votingDeadline"],
    error: "Voting deadline must be after the submission deadline.",
  });

export const SubmitSongFormSchema = z.object({
  roundId: z.uuid({ error: "A valid round is required." }),
  songUrl: z
    .string()
    .trim()
    .pipe(
      z.url({ error: "Enter a valid URL." }).refine(
        (value) => {
          if (!URL.canParse(value)) {
            return false;
          }

          const url = new URL(value);
          return (
            url.protocol === "https:" &&
            (url.hostname === "soundcloud.com" ||
              url.hostname.endsWith(".soundcloud.com"))
          );
        },
        { error: "Enter a secure SoundCloud URL." },
      ),
    ),
});

export const SaveRankingFormSchema = z.object({
  roundId: z.uuid({ error: "A valid round is required." }),
  submissionIds: z
    .array(z.uuid({ error: "A valid submission is required." }))
    .min(1, { error: "Select at least one song to rank." }),
});
