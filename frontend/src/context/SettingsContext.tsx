"use client";

import React, { createContext, useContext, useEffect, useState } from "react";
import { AppLanguage, LANGUAGE_CODES, TRANSLATIONS } from "@/lib/i18n";

export type ThemeOption = "light" | "dark" | "system";

interface StoredSettings {
  firstName: string;
  lastName: string;
  avatarUrl: string | null;
  theme: ThemeOption;
  language: AppLanguage;
  rememberWorkspace: boolean;
  autoSaveDrafts: boolean;
  autoRagasCheck: boolean;
  primaryLlm: string;
  enableOpenAiFallback: boolean;
  fallbackLlm: string;
  jiraProjectKey: string;
}

const DEFAULT_SETTINGS: StoredSettings = {
  firstName: "Shubhay",
  lastName: "Yadav",
  avatarUrl: null,
  theme: "light",
  language: "English",
  rememberWorkspace: true,
  autoSaveDrafts: true,
  autoRagasCheck: true,
  primaryLlm: "gemini-2.5-pro",
  enableOpenAiFallback: true,
  fallbackLlm: "gpt-4o-mini",
  jiraProjectKey: "IFAI",
};

const STORAGE_KEY = "insightforge_settings_v1";

interface SettingsContextValue {
  settings: StoredSettings;
  updateSettings: (partial: Partial<StoredSettings>) => void;
  t: (typeof TRANSLATIONS)["English"];
  hideSidebar: boolean;
  setHideSidebar: (hidden: boolean) => void;
  feedbackHubResetKey: number;
  triggerFeedbackHubReset: () => void;
}

const SettingsContext = createContext<SettingsContextValue | undefined>(
  undefined
);

export function SettingsProvider({ children }: { children: React.ReactNode }) {
  const [settings, setSettings] = useState<StoredSettings>(() => {
    if (typeof window === "undefined") return DEFAULT_SETTINGS;
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        return { ...DEFAULT_SETTINGS, ...JSON.parse(raw) };
      }
    } catch {
      // ignore parse errors
    }
    return DEFAULT_SETTINGS;
  });

  // Apply theme class on <html>
  useEffect(() => {
    const root = document.documentElement;
    const applyTheme = (theme: ThemeOption) => {
      const prefersDark = window.matchMedia(
        "(prefers-color-scheme: dark)"
      ).matches;
      const shouldBeDark =
        theme === "dark" || (theme === "system" && prefersDark);
      root.classList.toggle("dark", shouldBeDark);
    };

    applyTheme(settings.theme);

    if (settings.theme === "system") {
      const mq = window.matchMedia("(prefers-color-scheme: dark)");
      const listener = () => applyTheme("system");
      mq.addEventListener("change", listener);
      return () => mq.removeEventListener("change", listener);
    }
  }, [settings.theme]);

  // Apply <html lang="...">
  useEffect(() => {
    document.documentElement.lang = LANGUAGE_CODES[settings.language] || "en";
  }, [settings.language]);

  const updateSettings = (partial: Partial<StoredSettings>) => {
    setSettings((prev) => {
      const next = { ...prev, ...partial };
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      } catch {
        // ignore storage quota errors
      }
      return next;
    });
  };

  const [hideSidebar, setHideSidebar] = useState(false);
  const [feedbackHubResetKey, setFeedbackHubResetKey] = useState(0);
  const triggerFeedbackHubReset = () =>
    setFeedbackHubResetKey((prev) => prev + 1);

  const t = TRANSLATIONS[settings.language] || TRANSLATIONS.English;

  return (
    <SettingsContext.Provider
      value={{
        settings,
        updateSettings,
        t,
        hideSidebar,
        setHideSidebar,
        feedbackHubResetKey,
        triggerFeedbackHubReset,
      }}
    >
      {children}
    </SettingsContext.Provider>
  );
}

export function useSettings() {
  const ctx = useContext(SettingsContext);
  if (!ctx) {
    throw new Error("useSettings must be used within a SettingsProvider");
  }
  return ctx;
}
