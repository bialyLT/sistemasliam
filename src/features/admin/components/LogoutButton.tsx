"use client";

import { logout } from "@/features/admin/actions/auth";
import { secondaryButton } from "@/features/admin/components/styles";

export function LogoutButton() {
  return (
    <button
      type="button"
      onClick={() => logout()}
      className={secondaryButton}
    >
      Cerrar sesión
    </button>
  );
}