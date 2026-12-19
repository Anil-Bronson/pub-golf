"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";

const TABS = [
  { href: "/", label: "Score", icon: "⛳" },
  { href: "/board", label: "Leaderboard", icon: "🏆" },
  { href: "/teams", label: "Teams", icon: "🎲" },
  { href: "/course", label: "Course", icon: "🗺️" },
];

export default function BottomNav() {
  const path = usePathname();
  if (path.startsWith("/host") || path.startsWith("/qr")) return null;
  return (
    <nav className="tabs">
      {TABS.map((t) => (
        <Link key={t.href} href={t.href} className={path === t.href ? "tab on" : "tab"}>
          <span className="tab-icon">{t.icon}</span>
          <span>{t.label}</span>
        </Link>
      ))}
    </nav>
  );
}
