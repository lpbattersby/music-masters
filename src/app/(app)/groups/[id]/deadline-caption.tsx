import Typography from "@mui/material/Typography";
import { formatDeadlineDate, formatRelativeTime } from "@/app/lib/date-utils";

export default function DeadlineCaption({ deadline }: { deadline: string }) {
  return (
    <Typography
      component="span"
      variant="caption"
      color="text.secondary"
      sx={{ paddingLeft: 1 }}
    >
      Due {formatRelativeTime(deadline)} • {formatDeadlineDate(deadline)}
    </Typography>
  );
}
