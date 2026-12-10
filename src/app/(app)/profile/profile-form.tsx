"use client";

import { useState } from "react";
import Button from "@mui/material/Button";
import Box from "@mui/material/Box";
import { updateProfileAction } from "@/app/actions/profile";
import GeneratedForm from "@/app/form/generated-form";
import UserAvatar from "@/app/components/user-avatar";

interface ProfileFormProps {
  userId: string;
  displayName: string;
  avatar: string | null;
}

async function resizeToSquareDataUrl(file: File): Promise<string> {
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });

  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error("Could not load image"));
    image.src = dataUrl;
  });

  const size = 256;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (!ctx) return dataUrl;

  const minDim = Math.min(img.width, img.height);
  const sx = (img.width - minDim) / 2;
  const sy = (img.height - minDim) / 2;
  ctx.drawImage(img, sx, sy, minDim, minDim, 0, 0, size, size);

  return canvas.toDataURL("image/jpeg", 0.8);
}

export default function ProfileForm({
  userId,
  displayName: initialDisplayName,
  avatar: initialAvatar,
}: ProfileFormProps) {
  const [avatarPreview, setAvatarPreview] = useState<string | null>(
    initialAvatar,
  );

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      setAvatarPreview(await resizeToSquareDataUrl(file));
    } catch {
      // Keep the current preview when the file cannot be read.
    }
  };

  return (
    <GeneratedForm
      action={updateProfileAction}
      ariaLabel="Edit profile"
      fields={[{ name: "displayName", label: "Display name" }]}
      initialValues={{ displayName: initialDisplayName }}
      hiddenFields={[{ name: "avatar", value: avatarPreview ?? "" }]}
      alertErrors={["displayName"]}
      maxWidth={400}
    >
      <Box
        sx={{
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
        }}
      >
        <UserAvatar
          userId={userId}
          displayName={initialDisplayName}
          avatar={avatarPreview}
          size={120}
        />
        <Button variant="outlined" component="label" sx={{ mt: 2 }}>
          Change photo
          <input
            type="file"
            accept="image/*"
            hidden
            onChange={handleFileChange}
          />
        </Button>
      </Box>
    </GeneratedForm>
  );
}
