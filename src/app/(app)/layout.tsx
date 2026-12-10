import { Suspense } from "react";
import type { ReactNode } from "react";
import MMAppBar from "@/app/appbar/appbar";
import { getCurrentUser } from "@/app/lib/auth/dal";

async function AppBarWithUser() {
  const user = await getCurrentUser();

  return (
    <MMAppBar
      userId={user.userId}
      displayName={user.displayName}
      avatar={user.avatar}
    />
  );
}

export default function AppLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <Suspense>
        <AppBarWithUser />
      </Suspense>
      {children}
    </>
  );
}
