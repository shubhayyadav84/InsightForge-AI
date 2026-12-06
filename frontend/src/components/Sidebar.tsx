"use client";

import React, { useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { usePathname, useRouter } from "next/navigation";
import {
  LayoutGrid,
  UploadCloud,
  BookOpen,
  FileText,
  Settings,
  Search,
  LogOut,
  Menu,
  X,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { useSettings } from "@/context/SettingsContext";

interface NavItem {
  label: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  badge?: string;
  keywords: string[];
}

const NAV_ITEMS: NavItem[] = [
  {
    label: "Dashboard",
    href: "/",
    icon: LayoutGrid,
    badge: "Overview",
    keywords: ["upload", "analytics", "planner", "assistant", "report", "flow"],
  },
  {
    label: "History & Reports",
    href: "/history",
    icon: FileText,
    keywords: ["past", "saved", "export", "jira", "pdf", "runs"],
  },
  {
    label: "Settings",
    href: "/settings",
    icon: Settings,
    keywords: ["gemini", "openai", "chatgpt", "jira", "api", "neondb", "qdrant"],
  },
];

export default function Sidebar() {
  const pathname = usePathname();
  const router = useRouter();
  const { user, logout } = useAuth();
  const { settings, t } = useSettings();
  const [searchQuery, setSearchQuery] = useState("");
  const [mobileOpen, setMobileOpen] = useState(false);
  const [showLogoutConfirm, setShowLogoutConfirm] = useState(false);
  const [signingOut, setSigningOut] = useState(false);

  const navItems: NavItem[] = [
    {
      label: t.dashboard,
      href: "/",
      icon: LayoutGrid,
      badge: t.overview,
      keywords: ["home", "welcome", "overview"],
    },
    {
      label: t.feedbackHub,
      href: "/feedback-hub",
      icon: UploadCloud,
      keywords: ["upload", "analyze", "analytics", "planner", "assistant", "report"],
    },
    {
      label: t.knowledgeAssistant,
      href: "/knowledge-assistant",
      icon: BookOpen,
      keywords: ["rag", "docs", "product", "assistant", "search", "questions"],
    },
    {
      label: t.historyReports,
      href: "/history",
      icon: FileText,
      keywords: ["past", "saved", "export", "jira", "pdf", "runs"],
    },
    {
      label: t.settings,
      href: "/settings",
      icon: Settings,
      keywords: ["gemini", "openai", "chatgpt", "jira", "api", "neondb", "qdrant"],
    },
  ];

  const fullNameFromSettings = `${settings.firstName} ${settings.lastName}`.trim();
  const displayName =
    fullNameFromSettings ||
    user?.displayName ||
    user?.email?.split("@")[0] ||
    "InsightForge User";
  const displayEmail = user?.email || "shubhayyadav84@gmail.com";
  const avatarUrl = settings.avatarUrl || user?.photoURL || null;
  const avatarInitial = displayName.charAt(0).toUpperCase();

  const handleLogout = async () => {
    setSigningOut(true);
    try {
      await logout();
      setShowLogoutConfirm(false);
      router.replace("/login");
    } finally {
      setSigningOut(false);
    }
  };

  const filteredItems = navItems.filter((item) => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return true;
    return (
      item.label.toLowerCase().includes(q) ||
      item.keywords.some((kw) => kw.includes(q))
    );
  });

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between bg-white px-4 py-5 dark:bg-slate-900">
      {/* Top Section */}
      <div>
        {/* Brand Header */}
        <div className="flex items-center justify-between px-1.5 mb-5">
          <Link
            href="/"
            className="flex items-center gap-3 group"
            onClick={() => setMobileOpen(false)}
          >
            <div className="relative h-9 w-9 shrink-0 overflow-hidden rounded-xl shadow-sm">
              <Image
                src="/logo.png"
                alt="InsightForge AI Logo"
                fill
                sizes="36px"
                className="object-contain"
                priority
              />
            </div>
            <span className="text-[17px] font-bold tracking-tight text-slate-900 dark:text-slate-100">
              InsightForge AI
            </span>
          </Link>

          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600 lg:hidden"
            aria-label="Close sidebar"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Search Input */}
        <div className="relative mb-6">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={t.searchPlaceholder}
            className="w-full rounded-xl border border-slate-200/90 bg-slate-50/70 py-2.5 pl-10 pr-3 text-[13px] text-slate-700 placeholder:text-slate-400 focus:border-indigo-300 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-100 transition dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:focus:bg-slate-800"
          />
        </div>

        {/* Main Menu */}
        <div>
          <p className="mb-2.5 px-3 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            {t.mainMenu}
          </p>

          <nav className="space-y-1" aria-label="Main Navigation">
            {filteredItems.length > 0 ? (
              filteredItems.map((item) => {
                const Icon = item.icon;
                const isActive =
                  item.href === "/"
                    ? pathname === "/"
                    : pathname.startsWith(item.href);

                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setMobileOpen(false)}
                    className={`relative flex items-center justify-between rounded-xl px-3.5 py-2.5 text-[14px] transition-all ${
                      isActive
                        ? "bg-[#eff1fe] font-semibold text-indigo-600 dark:bg-indigo-950/60 dark:text-indigo-300"
                        : "font-medium text-slate-600 hover:bg-slate-50 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-200"
                    }`}
                  >
                    {isActive && (
                      <span
                        className="absolute left-0 top-1/2 h-6 w-1 -translate-y-1/2 rounded-r-full bg-indigo-600"
                        aria-hidden="true"
                      />
                    )}
                    <span className="flex items-center gap-3">
                      <Icon
                        className={`h-[18px] w-[18px] shrink-0 ${
                          isActive ? "text-indigo-600" : "text-slate-500"
                        }`}
                      />
                      <span>{item.label}</span>
                    </span>

                    {item.badge && (
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                          isActive
                            ? "bg-indigo-100/90 text-indigo-600"
                            : "bg-slate-100 text-slate-500"
                        }`}
                      >
                        {item.badge}
                      </span>
                    )}
                  </Link>
                );
              })
            ) : (
              <p className="px-3.5 py-2 text-xs text-slate-400">
                No matching modules
              </p>
            )}
          </nav>
        </div>
      </div>

      {/* Bottom User Profile Card */}
      <div className="border-t border-slate-100 pt-4 dark:border-slate-800">
        <div className="flex items-center justify-between gap-2 rounded-2xl border border-slate-200/80 bg-white p-2.5 shadow-[0_1px_2px_rgba(15,23,42,0.03)] dark:border-slate-800 dark:bg-slate-800/60">
          <div className="flex min-w-0 items-center gap-2.5">
            <div className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-teal-700 text-sm font-semibold text-white">
              {avatarUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={avatarUrl}
                  alt={displayName}
                  className="h-9 w-9 rounded-full object-cover"
                />
              ) : (
                avatarInitial
              )}
              <span
                className="absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full bg-emerald-500 ring-2 ring-white dark:ring-slate-900"
                title="Online"
              />
            </div>
            <div className="min-w-0">
              <p className="truncate text-[13px] font-semibold text-slate-900 dark:text-slate-100">
                {displayName}
              </p>
              <p className="truncate text-[11px] text-slate-400">
                {displayEmail}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setShowLogoutConfirm(true)}
            title="Sign out"
            aria-label="Sign out"
            className="shrink-0 rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-600"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <>
      {/* Mobile Top Bar */}
      <div className="sticky top-0 z-30 flex items-center justify-between border-b border-slate-200 bg-white px-4 py-3 lg:hidden">
        <Link href="/" className="flex items-center gap-2.5">
          <div className="relative h-8 w-8 overflow-hidden rounded-lg">
            <Image
              src="/logo.png"
              alt="InsightForge AI Logo"
              fill
              sizes="32px"
              className="object-contain"
            />
          </div>
          <span className="text-base font-bold text-slate-900">
            InsightForge AI
          </span>
        </Link>
        <button
          type="button"
          onClick={() => setMobileOpen(true)}
          className="rounded-lg p-2 text-slate-600 hover:bg-slate-100"
          aria-label="Open menu"
        >
          <Menu className="h-5 w-5" />
        </button>
      </div>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-40 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-900/30 backdrop-blur-xs"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative z-50 w-[268px] max-w-[85vw] border-r border-slate-200 bg-white">
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Desktop Fixed Sidebar */}
      <aside className="hidden lg:sticky lg:top-0 lg:block lg:h-screen lg:w-[236px] lg:shrink-0 lg:border-r lg:border-slate-200/80 dark:lg:border-slate-800">
        {sidebarContent}
      </aside>

      {/* Sign Out Confirmation Modal */}
      {showLogoutConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-xs">
          <div className="w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
            <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-xl bg-red-50 text-red-600">
              <LogOut className="h-5 w-5" />
            </div>
            <h3 className="text-base font-bold text-slate-900">
              Sign out of InsightForge AI?
            </h3>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-500">
              You will need to sign in again to access your feedback workspace,
              analytics, and product plans.
            </p>
            <div className="mt-5 flex justify-end gap-2.5">
              <button
                type="button"
                disabled={signingOut}
                onClick={() => setShowLogoutConfirm(false)}
                className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-60"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={signingOut}
                onClick={handleLogout}
                className="rounded-xl bg-red-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-red-700 disabled:opacity-60"
              >
                {signingOut ? "Signing out..." : "Yes, Sign Out"}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
