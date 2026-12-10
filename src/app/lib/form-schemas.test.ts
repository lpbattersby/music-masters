import { describe, expect, it } from "vitest";

import { SignupFormSchema, LoginFormSchema } from "@/app/lib/form-schemas";

describe("SignupFormSchema", () => {
  it.each([
    [
      "accepts a valid payload",
      {
        username: "ada_username",
        displayName: "Ada",
        password: "abcdefg1234!",
      },
      true,
    ],
    [
      "rejects an invalid username",
      { username: "n", displayName: "Ada", password: "abcdefg1234!" },
      false,
    ],
    [
      "requires a non-empty display name",
      {
        username: "ada_username",
        displayName: "   ",
        password: "abcdefg1234!",
      },
      false,
    ],
    [
      "requires a valid password",
      { username: "ada_username", displayName: "Ada", password: "short" },
      false,
    ],
  ])("%s", (_name, payload, expected) => {
    expect(SignupFormSchema.safeParse(payload).success).toBe(expected);
  });
});

describe("LoginFormSchema", () => {
  it.each([
    [
      "accepts a valid login payload",
      { username: "ada_username", password: "abcdefg1234!" },
      true,
    ],
    [
      "rejects an invalid login payload",
      { username: "n", password: "short" },
      false,
    ],
  ])("%s", (_name, payload, expected) => {
    expect(LoginFormSchema.safeParse(payload).success).toBe(expected);
  });
});
