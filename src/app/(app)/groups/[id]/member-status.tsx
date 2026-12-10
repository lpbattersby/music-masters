import UserAvatar from "@/app/components/user-avatar";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";

type Member = {
  userId: string;
  displayName: string;
  avatar: string | null;
};

function AvatarRow({ label, members }: { label: string; members: Member[] }) {
  return (
    <Stack spacing={1} useFlexGap role="group" aria-label={label}>
      <Typography variant="body2" color="text.secondary">
        {label} ({members.length})
      </Typography>
      <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: "wrap" }}>
        {members.map((member) => (
          <span key={member.userId} title={member.displayName}>
            <UserAvatar
              userId={member.userId}
              displayName={member.displayName}
              avatar={member.avatar}
              size={32}
            />
          </span>
        ))}
      </Stack>
    </Stack>
  );
}

export default function MemberStatus({
  members,
  doneIds,
  doneLabel,
  pendingLabel,
}: {
  members: Member[];
  doneIds: Set<string>;
  doneLabel: string;
  pendingLabel: string;
}) {
  const done = members.filter((member) => doneIds.has(member.userId));
  const pending = members.filter((member) => !doneIds.has(member.userId));

  return (
    <Stack spacing={1} useFlexGap>
      <AvatarRow label={doneLabel} members={done} />
      <AvatarRow label={pendingLabel} members={pending} />
    </Stack>
  );
}
