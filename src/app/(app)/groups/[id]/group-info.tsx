import type { Group } from "@/app/lib/schema";
import Typography from "@mui/material/Typography";

export default function GroupInfo({ group }: { group: Group }) {
  return (
    <div>
      <Typography variant="h1">{group.name}</Typography>
      <Typography
        color="text.secondary"
        sx={{ mt: 1, overflowWrap: "anywhere" }}
      >
        {group.description}
      </Typography>
    </div>
  );
}
