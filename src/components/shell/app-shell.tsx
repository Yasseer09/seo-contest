"use client";

import {
  createContext,
  type HTMLAttributes,
  type ReactNode,
  use,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { SidebarProvider, useSidebar } from "@/components/ui/sidebar";
import { SIDEBAR_COOKIE } from "./sidebar-cookie";

const COOKIE_MAX_AGE = 60 * 60 * 24 * 365;
// Short delays keep a pointer that only crosses the rail from opening it, and a brief exit from closing it.
const OPEN_DELAY_MS = 120;
const CLOSE_DELAY_MS = 220;

interface ShellContextValue {
  /** Pinned: the sidebar stays expanded and pushes the sheet. Unpinned: an icon rail that peeks on hover. */
  pinned: boolean;
  togglePinned: () => void;
  setHovered: (hovered: boolean) => void;
  setFocusInside: (inside: boolean) => void;
  /** Keeps a peeking sidebar open while one of its menus is open in a portal. */
  setHeld: (held: boolean) => void;
}

const ShellContext = createContext<ShellContextValue | null>(null);

function persistPinned(pinned: boolean) {
  const expires = Date.now() + COOKIE_MAX_AGE * 1000;
  if ("cookieStore" in window) {
    void window.cookieStore.set({ name: SIDEBAR_COOKIE, value: String(pinned), path: "/", expires, sameSite: "lax" });
    return;
  }
  // biome-ignore lint/suspicious/noDocumentCookie: fallback for browsers without the Cookie Store API.
  document.cookie = `${SIDEBAR_COOKIE}=${pinned}; path=/; max-age=${COOKIE_MAX_AGE}; samesite=lax`;
}

const noSubscription = () => () => {};

/** The pin shortcut as this keyboard writes it. The server renders the non-Apple form. */
export function useShortcutLabel(): string {
  return useSyncExternalStore(
    noSubscription,
    () => (/Mac|iPhone|iPad/.test(navigator.userAgent) ? "⌘B" : "Ctrl+B"),
    () => "Ctrl+B",
  );
}

export function useShell(): ShellContextValue {
  const value = use(ShellContext);
  if (!value) throw new Error("useShell must be used inside <AppShell>.");
  return value;
}

export function AppShell({ defaultPinned, children }: { defaultPinned: boolean; children: ReactNode }) {
  const [pinned, setPinned] = useState(defaultPinned);
  const [hovered, setHoveredNow] = useState(false);
  const [focusInside, setFocusInside] = useState(false);
  const [held, setHeld] = useState(false);
  const hoverTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  useEffect(() => () => clearTimeout(hoverTimer.current), []);

  const setHovered = useCallback((next: boolean) => {
    clearTimeout(hoverTimer.current);
    hoverTimer.current = setTimeout(() => setHoveredNow(next), next ? OPEN_DELAY_MS : CLOSE_DELAY_MS);
  }, []);

  const togglePinned = useCallback(() => {
    const next = !pinned;
    setPinned(next);
    persistPinned(next);
    // Unpinning collapses at once, even with the pointer still over the rail.
    clearTimeout(hoverTimer.current);
    setHoveredNow(false);
    setFocusInside(false);
  }, [pinned]);

  const peeking = !pinned && (hovered || focusInside || held);
  const value = useMemo(
    () => ({ pinned, togglePinned, setHovered, setFocusInside, setHeld }),
    [pinned, togglePinned, setHovered],
  );

  return (
    <ShellContext value={value}>
      <SidebarProvider
        open={pinned || peeking}
        // The provider's own toggle (⌘B / Ctrl+B) lands here: it always flips the pin, so the
        // shortcut pins a peeking sidebar instead of closing it. Our cookie write runs last.
        onOpenChange={togglePinned}
        data-sidebar-peek={peeking ? "" : undefined}
      >
        {children}
      </SidebarProvider>
    </ShellContext>
  );
}

/**
 * Handlers for the desktop sidebar panel: pointer or keyboard focus inside the unpinned rail
 * opens it as an overlay. Phones use the sheet, so they get no handlers.
 */
export function useSidebarPeek(): Pick<HTMLAttributes<HTMLDivElement>, "onMouseEnter" | "onMouseLeave" | "onFocus" | "onBlur"> {
  const { pinned, setHovered, setFocusInside } = useShell();
  const { isMobile } = useSidebar();
  if (pinned || isMobile) return {};

  return {
    onMouseEnter: () => setHovered(true),
    onMouseLeave: () => setHovered(false),
    onFocus: (event) => {
      // Only keyboard focus opens it: a mouse click leaves focus on the link it followed.
      if (event.target.matches(":focus-visible")) setFocusInside(true);
    },
    onBlur: (event) => {
      if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setFocusInside(false);
    },
  };
}
