"use client";

import { submitSongAction } from "@/app/actions/submissions";
import GeneratedForm, { type GeneratedField } from "@/app/form/generated-form";
import { useEffect, useState } from "react";
import SoundCloudPlayer from "@/app/soundcloud/player";

const DEBOUNCE_MS = 500;

export default function SongSubmissionForm({
  roundId,
  initialSongUrl,
}: {
  roundId: string;
  initialSongUrl?: string;
}) {
  const [inputValue, setInputValue] = useState<string>(initialSongUrl ?? "");
  const [previewUrl, setPreviewUrl] = useState<string>(initialSongUrl ?? "");

  useEffect(() => {
    if (inputValue === previewUrl) {
      return;
    }
    const timer = setTimeout(() => {
      setPreviewUrl(inputValue);
    }, DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [inputValue, previewUrl]);

  const fields: GeneratedField[] = [
    {
      name: "songUrl",
      label: "SoundCloud URL",
      type: "url",
      onChange: setInputValue,
    },
  ];

  return (
    <>
      {previewUrl && (
        <SoundCloudPlayer remountKey="song-preview" url={previewUrl} />
      )}
      <GeneratedForm
        action={submitSongAction}
        ariaLabel="Submit Song"
        fields={fields}
        initialValues={{ songUrl: initialSongUrl }}
        hiddenFields={[{ name: "roundId", value: roundId }]}
        alertErrors={["roundId"]}
        alignItems="center"
      />
    </>
  );
}
