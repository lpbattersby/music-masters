// @vitest-environment jsdom
import { expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import CreateRoundForm from "./round-form";
import { createRoundAction } from "@/app/actions/rounds";
import { TEST_GROUP_ID } from "@/test/factories";

vi.mock("@/app/actions/rounds", () => ({ createRoundAction: vi.fn() }));

it("submits the group ID with the visible form fields", async () => {
  const event = userEvent.setup();
  render(
    <CreateRoundForm
      group={{
        groupId: TEST_GROUP_ID,
        name: "Music",
        description: "Our music",
        createdBy: "owner",
        submissionWindowDays: 2,
        votingWindowDays: 3,
        createdAt: "2025-01-01T00:00:00.000Z",
      }}
      submissionDeadline="2026-12-12"
      votingDeadline="2026-12-15"
    />,
  );
  await event.type(screen.getByRole("textbox", { name: "Name" }), "Round one");
  await event.type(
    screen.getByRole("textbox", { name: "Description" }),
    "Favourite tracks",
  );
  await event.click(screen.getByRole("button", { name: "Confirm" }));

  await waitFor(() => expect(createRoundAction).toHaveBeenCalledOnce());
  const data = vi.mocked(createRoundAction).mock.calls[0][1];
  expect(data.get("groupId")).toBe(TEST_GROUP_ID);
  expect(data.get("name")).toBe("Round one");
  expect(data.get("roundNumber")).toBeNull();
});
