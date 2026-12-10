"use client";

import { useState } from "react";
import { Logout, Edit } from "@mui/icons-material";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Menu from "@mui/material/Menu";
import MenuItem from "@mui/material/MenuItem";
import Link from "next/link";
import { logout } from "@/app/actions/auth";
import UserAvatar from "@/app/components/user-avatar";

interface ProfileMenuProps {
  userId: string;
  displayName: string;
  avatar?: string | null;
}

export default function ProfileMenu({
  userId,
  displayName,
  avatar,
}: ProfileMenuProps) {
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);

  return (
    <>
      <Button
        aria-haspopup="menu"
        aria-expanded={Boolean(anchor)}
        onClick={(event) => setAnchor(event.currentTarget)}
        sx={{ color: "inherit", minWidth: 48 }}
      >
        <Box
          component="span"
          sx={{
            position: "absolute",
            width: 1,
            height: 1,
            overflow: "hidden",
            clip: "rect(0 0 0 0)",
            whiteSpace: "nowrap",
          }}
        >
          Profile
        </Box>
        <UserAvatar
          userId={userId}
          displayName={displayName}
          avatar={avatar}
          size={32}
        />
      </Button>
      <Menu
        anchorEl={anchor}
        open={Boolean(anchor)}
        onClose={() => setAnchor(null)}
      >
        <Link href="/profile" passHref>
          <MenuItem
            onClick={() => setAnchor(null)}
            sx={{ color: "text.primary" }}
          >
            <Edit fontSize="small" sx={{ mr: 1 }} />
            Edit profile
          </MenuItem>
        </Link>
        <form action={logout}>
          <MenuItem
            component="button"
            type="submit"
            onClick={() => setAnchor(null)}
            sx={{ color: "text.primary" }}
          >
            <Logout fontSize="small" sx={{ mr: 1 }} />
            Sign out
          </MenuItem>
        </form>
      </Menu>
    </>
  );
}
