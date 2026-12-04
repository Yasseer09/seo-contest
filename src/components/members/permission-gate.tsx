"use client";

import type { ReactElement } from "react";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import type { PermissionName } from "@/members";

/**
 * Wraps a control the viewer may not use. When `missing` is set the control is shown
 * disabled, inside a focusable wrapper so keyboard users also get the tooltip.
 */
export function PermissionGate({
  label,
  missing,
  children,
}: {
  label: string;
  missing?: PermissionName;
  children: ReactElement;
}) {
  if (!missing) {
    return (
      <Tooltip>
        <TooltipTrigger asChild>{children}</TooltipTrigger>
        <TooltipContent>{label}</TooltipContent>
      </Tooltip>
    );
  }
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <span tabIndex={0} className="inline-flex rounded-sm" aria-label={`${label}: necesitas el permiso ${missing}`}>
          {children}
        </span>
      </TooltipTrigger>
      <TooltipContent>
        Necesitas el permiso <span className="font-mono">{missing}</span>
      </TooltipContent>
    </Tooltip>
  );
}
