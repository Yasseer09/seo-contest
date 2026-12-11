// @vitest-environment happy-dom
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { createElement } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MemberFilters } from "./member-filters";

const { replace } = vi.hoisted(() => ({ replace: vi.fn() }));

vi.mock("next/navigation", () => ({
  usePathname: () => "/clubs/robotica",
  useRouter: () => ({ replace }),
}));

describe("directory filters", () => {
  beforeEach(() => {
    replace.mockClear();
    vi.useFakeTimers();
  });

  afterEach(() => {
    cleanup();
    vi.useRealTimers();
  });

  function typeSearch() {
    fireEvent.change(screen.getByRole("searchbox", { name: "Buscar miembros por nombre o email" }), {
      target: { value: " Pablo " },
    });
    expect(replace).not.toHaveBeenCalled();
  }

  function finishDebounce() {
    act(() => {
      vi.advanceTimersByTime(250);
    });
  }

  it("applies a typed search when no filter action interrupts it", () => {
    render(createElement(MemberFilters, { values: { status: "active" } }));
    typeSearch();

    finishDebounce();
    expect(replace).toHaveBeenCalledExactlyOnceWith("/clubs/robotica?q=Pablo&status=active", { scroll: false });
  });

  it.each([
    { filter: "rol", option: "MANAGER", search: "q=Pablo&role=MANAGER&status=active" },
    { filter: "estado", option: "Pendiente", search: "q=Pablo&role=MEMBER&status=pending" },
  ])("applying a filter by $filter cancels the queued search", ({ filter, option, search }) => {
    render(createElement(MemberFilters, { values: { role: "MEMBER", status: "active" } }));
    typeSearch();

    fireEvent.keyDown(screen.getByRole("combobox", { name: `Filtrar por ${filter}` }), { key: "Enter" });
    fireEvent.click(screen.getByRole("option", { name: option }));
    expect(replace).toHaveBeenCalledExactlyOnceWith(`/clubs/robotica?${search}`, { scroll: false });

    finishDebounce();
    expect(replace).toHaveBeenCalledTimes(1);
  });

  it("clearing filters cancels the queued search", () => {
    render(createElement(MemberFilters, { values: { q: "Ana", role: "MEMBER", status: "active" } }));
    typeSearch();

    fireEvent.click(screen.getByRole("button", { name: "Quitar filtros" }));
    expect(replace).toHaveBeenCalledExactlyOnceWith("/clubs/robotica", { scroll: false });

    finishDebounce();
    expect(replace).toHaveBeenCalledTimes(1);
  });
});
