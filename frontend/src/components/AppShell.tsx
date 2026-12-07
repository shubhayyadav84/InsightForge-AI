"use client";

import React, { useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useAuth } from "@/context/AuthContext";
import { useSettings } from "@/context/SettingsContext";
import Sidebar from "@/components/Sidebar";

export default function AppShell({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth();
  const { hideSidebar } = useSettings();
  const pathname = usePathname();
  const router = useRouter();
  const isLoginPage = pathname === "/login";
  const isPublicPage = pathname === "/" || isLoginPage;

  useEffect(() => {
    if (loading) return;
    if (!user && !isPublicPage) {
      router.replace("/login");
    } else if (user && isLoginPage) {
      router.replace("/feedback-hub");
    }
  }, [user, loading, isPublicPage, isLoginPage, router]);

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 dark:bg-zinc-950">
        <div className="flex flex-col items-center gap-3">
          <div className="h-6 w-6 animate-spin rounded-full border-2 border-blue-600 border-t-transparent" />
          <p className="text-xs font-medium text-slate-500 dark:text-zinc-400">
            Loading InsightForge AI...
          </p>
        </div>
      </div>
    );
  }

  if (!user && !isPublicPage) {
    return null;
  }

  if (isPublicPage) {
    return <>{children}</>;
  }

  return (
    <div className="flex min-h-screen flex-col lg:flex-row bg-slate-50 dark:bg-zinc-950">
      {!hideSidebar && <Sidebar />}
      <main className="flex-1 overflow-y-auto px-5 py-5 lg:px-8 lg:py-6">
        {children}
      </main>
    </div>
  );
}
