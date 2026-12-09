"use client";

import { createContext, useContext } from "react";

/**
 * Shared by every RoleShell, including the copy kept for roles still on the
 * previous release (src/legacy), so a page finds its shell whichever one
 * mounted it.
 */
export const RoleShellContext = createContext(false);

/** True when rendered inside a role layout that already mounts the sidebar. */
export function useRoleShell() {
  return useContext(RoleShellContext);
}
