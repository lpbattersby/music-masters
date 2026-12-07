"use client";

import { useActionState, useState } from "react";
import {
  DndContext,
  KeyboardSensor,
  PointerSensor,
  TouchSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import {
  SortableContext,
  arrayMove,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import Alert from "@mui/material/Alert";
import Button from "@mui/material/Button";
import Divider from "@mui/material/Divider";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import type { SongWithSubmitter } from "@/app/lib/submissions";
import type { FormState } from "@/app/lib/form-schemas";
import { saveRankingAction } from "@/app/actions/rankings";
import SongPlaylist from "./song-playlist";

interface Props {
  roundId: string;
  songs: SongWithSubmitter[];
  initialOrder: string[];
  deadlineRelative: string;
  deadlineDate: string;
}

export function VotingSection({
  roundId,
  songs,
  initialOrder,
  deadlineRelative,
  deadlineDate,
}: Props) {
  const [state, formAction, pending] = useActionState<FormState, FormData>(
    saveRankingAction,
    undefined,
  );
  const [isRanking, setIsRanking] = useState(false);
  const [order, setOrder] = useState<string[]>(initialOrder);
  const [savedOrder, setSavedOrder] = useState<string[]>(initialOrder);
  const [confirmed, setConfirmed] = useState(false);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 8 } }),
    useSensor(TouchSensor, {
      activationConstraint: { delay: 250, tolerance: 8 },
    }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    }),
  );

  const [handledState, setHandledState] = useState(state);
  if (state !== handledState) {
    setHandledState(state);
    if (state?.message) {
      setIsRanking(false);
      setSavedOrder(order);
      setConfirmed(true);
    }
  }

  const startRanking = () => {
    setOrder(savedOrder);
    setConfirmed(false);
    setIsRanking(true);
  };

  const cancelRanking = () => {
    setOrder(savedOrder);
    setConfirmed(false);
    setIsRanking(false);
  };

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    setOrder((current) => {
      const oldIndex = current.indexOf(String(active.id));
      const newIndex = current.indexOf(String(over.id));
      if (oldIndex === -1 || newIndex === -1) return current;
      return arrayMove(current, oldIndex, newIndex);
    });
  };

  const error = state?.errors?.submissionIds?.[0];

  return (
    <Stack direction="column" spacing={2} useFlexGap sx={{ mt: 3 }}>
      {!isRanking && (
        <Button
          variant="contained"
          color="info"
          onClick={startRanking}
          sx={{ width: "100%" }}
        >
          Vote{" "}
          <Typography
            component="span"
            variant="caption"
            color="text.secondary"
            sx={{ paddingLeft: 1 }}
          >
            Due {deadlineRelative} • {deadlineDate}
          </Typography>
        </Button>
      )}
      {isRanking && (
        <Stack direction="row" spacing={2} useFlexGap>
          <Button
            variant="outlined"
            color="error"
            onClick={cancelRanking}
            sx={{ width: "100%" }}
          >
            Cancel
          </Button>
          <form action={formAction} style={{ flex: 1, display: "contents" }}>
            <input type="hidden" name="roundId" value={roundId} />
            {order.map((submissionId) => (
              <input
                key={submissionId}
                type="hidden"
                name="submissionIds"
                value={submissionId}
              />
            ))}
            <Button
              type="submit"
              variant="contained"
              color="info"
              disabled={pending || order.length === 0}
              sx={{ width: "100%" }}
            >
              Submit
            </Button>
          </form>
        </Stack>
      )}
      {confirmed && !isRanking && (
        <Alert severity="success">Rankings saved.</Alert>
      )}
      {error && (
        <Alert severity="error" sx={{ mt: 0 }}>
          {error}
        </Alert>
      )}
      {isRanking ? (
        <>
          <Divider />
          <DndContext
            sensors={sensors}
            collisionDetection={closestCenter}
            onDragEnd={handleDragEnd}
          >
            <SortableContext
              items={order}
              strategy={verticalListSortingStrategy}
            >
              <SongPlaylist
                songs={songs}
                revealNames={false}
                ranking={{ order }}
              />
            </SortableContext>
          </DndContext>
        </>
      ) : (
        <>
          <Divider />
          <SongPlaylist songs={songs} revealNames={false} />
        </>
      )}
    </Stack>
  );
}
