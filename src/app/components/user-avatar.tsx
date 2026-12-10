import Avatar from "@mui/material/Avatar";

const COLORS = [
  "#1976d2",
  "#d32f2f",
  "#2e7d32",
  "#bf360c",
  "#7b1fa2",
  "#006064",
  "#c2185b",
  "#5d4037",
];

function getColor(userId: string): string {
  let hash = 0;
  for (let i = 0; i < userId.length; i++) {
    hash = userId.charCodeAt(i) + ((hash << 5) - hash);
  }
  return COLORS[Math.abs(hash) % COLORS.length];
}

function getInitials(displayName: string): string {
  return displayName
    .split(" ")
    .map((part) => part[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();
}

interface UserAvatarProps {
  userId: string;
  displayName: string;
  avatar?: string | null;
  size?: number;
}

export default function UserAvatar({
  userId,
  displayName,
  avatar,
  size = 40,
}: UserAvatarProps) {
  if (avatar) {
    return (
      <Avatar
        src={avatar}
        alt={displayName}
        sx={{ width: size, height: size }}
      />
    );
  }

  return (
    <Avatar
      sx={{
        width: size,
        height: size,
        bgcolor: getColor(userId),
        color: "#fff",
        fontSize: size * 0.4,
      }}
    >
      {getInitials(displayName)}
    </Avatar>
  );
}
