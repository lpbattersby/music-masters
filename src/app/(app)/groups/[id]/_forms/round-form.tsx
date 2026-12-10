"use client";

import { createRoundAction } from "@/app/actions/rounds";
import GeneratedForm, { type GeneratedField } from "@/app/form/generated-form";
import { Group } from "@/app/lib/schema";

interface Props {
  group: Group;
  submissionDeadline: string;
  votingDeadline: string;
}

export default function CreateRoundForm({
  group,
  submissionDeadline,
  votingDeadline,
}: Props) {
  const fields: GeneratedField[] = [
    { name: "name", label: "Name" },
    { name: "description", label: "Description" },
    { name: "submissionDeadline", label: "Submission Deadline", type: "date" },
    { name: "votingDeadline", label: "Voting Deadline", type: "date" },
  ];

  return (
    <GeneratedForm
      action={createRoundAction}
      ariaLabel="Create Round"
      fields={fields}
      initialValues={{ submissionDeadline, votingDeadline }}
      hiddenFields={[{ name: "groupId", value: group.groupId }]}
      alertErrors={["groupId"]}
      alignItems="center"
    />
  );
}
