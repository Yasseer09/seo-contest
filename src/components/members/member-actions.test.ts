// @vitest-environment happy-dom
import { cleanup, render, screen } from "@testing-library/react";
import { createElement, Fragment } from "react";
import { afterEach, it, vi } from "vitest";
import type { MemberSummary } from "@/members";
import { MemberActions } from "./member-actions";

vi.mock("@/app/(app)/clubs/[slug]/actions", () => ({
  approveMemberAction: vi.fn(),
  reactivateMemberAction: vi.fn(),
  removeMemberAction: vi.fn(),
}));

afterEach(cleanup);

it.each([
  { action: "approve", status: "pending", label: "Aprobar solicitud de" },
  { action: "reactivate", status: "inactive", label: "Reactivar a" },
] as const)("$action buttons identify their targets", ({ action, status, label }) => {
  const members: MemberSummary[] = [
    { userId: "carmen", name: "Carmen Díaz", email: "carmen@example.test", image: null, role: "MEMBER", status },
    { userId: "pablo", name: "Pablo Torres", email: "pablo@example.test", image: null, role: "MEMBER", status },
  ];
  render(
    createElement(
      Fragment,
      null,
      members.map((member) => createElement(MemberActions, { key: member.userId, member, slug: "robotica", actions: [action] })),
    ),
  );

  screen.getByRole("button", { name: `${label} Carmen Díaz` });
  screen.getByRole("button", { name: `${label} Pablo Torres` });
});
