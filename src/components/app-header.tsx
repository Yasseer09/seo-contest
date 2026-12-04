import type { MyClub } from "@/members";
import { ClubSwitcher } from "./club-switcher";
import { ThemeToggle } from "./theme-toggle";
import { UserMenu } from "./user-menu";
import { Wordmark } from "./wordmark";

interface AppHeaderProps {
  user: { name: string; email: string };
  clubs: MyClub[];
}

export function AppHeader({ user, clubs }: AppHeaderProps) {
  return (
    <header className="sticky top-0 z-40 border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/80">
      <div className="mx-auto flex h-14 w-full max-w-6xl items-center gap-3 px-4 sm:px-6">
        <Wordmark />
        <div className="ml-auto flex items-center gap-1.5 sm:gap-2">
          {clubs.length > 0 ? <ClubSwitcher clubs={clubs} /> : null}
          <ThemeToggle />
          <UserMenu name={user.name} email={user.email} />
        </div>
      </div>
    </header>
  );
}
