"use client";

import { login, signup } from "@/app/actions/auth";
import GeneratedForm, { type GeneratedField } from "@/app/form/generated-form";
import Link from "@mui/material/Link";
import Typography from "@mui/material/Typography";

type AuthMode = "login" | "signup";

export default function AuthForm({ mode }: { mode: AuthMode }) {
  const isSignup = mode === "signup";
  const fields: GeneratedField[] = [
    { name: "username", label: "Username", autoComplete: "username" },
    ...(isSignup
      ? [
          {
            name: "displayName" as const,
            label: "Display Name",
            autoComplete: "nickname",
          },
        ]
      : []),
    {
      name: "password",
      label: "Password",
      type: "password",
      autoComplete: isSignup ? "new-password" : "current-password",
      helperText: (errors) =>
        errors.length > 0 && (
          <>
            Password must:
            <ul>
              {errors.map((error) => (
                <li key={error}>- {error}</li>
              ))}
            </ul>
          </>
        ),
    },
  ];

  return (
    <GeneratedForm
      action={isSignup ? signup : login}
      ariaLabel={isSignup ? "Sign up" : "Login"}
      fields={fields}
      title={isSignup ? "Sign Up" : "Login"}
      buttonFullWidth
      footer={
        <Typography variant="body2">
          {isSignup ? (
            <>
              Already have an account? <Link href="/login">Log in</Link>
            </>
          ) : (
            <>
              {"Don't have an account?"} <Link href="/signup">Sign up</Link>
            </>
          )}
        </Typography>
      }
    />
  );
}
