import type { Group } from "@/app/lib/schema";
import Typography from "@mui/material/Typography";
import Stack from "@mui/material/Stack";
import Tooltip from "@mui/material/Tooltip";
import UserAvatar from "@/app/components/user-avatar";

export type GroupMember = {
  userId: string;
  displayName: string;
  avatar: string | null;
};

const MAX_VISIBLE_AVATARS = 6;

export default function GroupInfo({
  group,
  members,
}: {
  group: Group;
  members: GroupMember[];
}) {
  const visible = members.slice(0, MAX_VISIBLE_AVATARS);
  const overflow = members.length - visible.length;

  return (
    <div>
      <Typography variant="h1">{group.name}</Typography>
      <Stack
        direction="row"
        spacing={1}
        useFlexGap
        role="group"
        aria-label="Members"
        sx={{ mt: 1 }}
      >
        {visible.map((member) => (
          <Tooltip key={member.userId} title={member.displayName}>
            <span>
              <UserAvatar
                userId={member.userId}
                displayName={member.displayName}
                avatar={member.avatar}
                size={32}
              />
            </span>
          </Tooltip>
        ))}
        {overflow > 0 && (
          <Tooltip
            title={members
              .slice(MAX_VISIBLE_AVATARS)
              .map((m) => m.displayName)
              .join(", ")}
          >
            <span>
              <UserAvatar
                userId={`overflow-${members.length}`}
                displayName={`+${overflow}`}
                size={32}
              />
            </span>
          </Tooltip>
        )}
      </Stack>
    </div>
  );
}
