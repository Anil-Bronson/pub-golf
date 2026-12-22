"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import Icon from "./Icon";
import { getHostPin, useGame } from "./useGame";

const TABS = [
  { href: "/", label: "Score", icon: "flag" },
  { href: "/board", label: "Leaderboard", icon: "trophy" },
  { href: "/teams", label: "Teams", icon: "teams" },
  { href: "/course", label: "Course", icon: "map" },
];

export default function BottomNav() {
  const path = usePathname();
  const { state } = useGame();
  if (path.startsWith("/host") || path.startsWith("/qr") || path.startsWith("/receipt")) return null;
  // Only captains (and the host) score, so everyone else's first tab is their own night.
  const me = state ? localStorage.getItem("pg-me") : null;
  const scores = !state || !!getHostPin() || state.config.teams.some((t) => t.captainId === me);
  return (
    <nav className="tabs">
      {TABS.map((t) => (
        <Link key={t.href} href={t.href} aria-current={path === t.href ? "page" : undefined} className={path === t.href ? "tab on" : "tab"}>
          <Icon name={t.href === "/" && !scores ? "moon" : t.icon} size={26} />
          <span>{t.href === "/" && !scores ? "My Night" : t.label}</span>
        </Link>
      ))}
    </nav>
  );
}
