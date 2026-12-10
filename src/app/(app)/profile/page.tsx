import { getCurrentUser } from "@/app/lib/auth/dal";
import { getUserByUsername } from "@/app/lib/users";
import ProfileForm from "./profile-form";
import Typography from "@mui/material/Typography";

export default async function ProfilePage() {
  const { username } = await getCurrentUser();
  const user = await getUserByUsername(username);

  if (!user) {
    return null;
  }

  return (
    <main className="app-content">
      <Typography variant="h1">
        Edit profile<span className="text-brand">.</span>
      </Typography>
      <ProfileForm
        userId={user.userId}
        displayName={user.displayName}
        avatar={user.avatar}
      />
    </main>
  );
}
