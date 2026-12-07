"use client";

import React, { createContext, useContext, useEffect, useState } from "react";
import { AppLanguage, LANGUAGE_CODES, TRANSLATIONS } from "@/lib/i18n";
import { useAuth } from "@/context/AuthContext";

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
  firstName: "",
  lastName: "",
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

const LEGACY_STORAGE_KEY = "insightforge_settings_v1";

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
  const { user } = useAuth();
  const storageKey = user?.uid
    ? `insightforge_settings_v2_${user.uid}`
    : "insightforge_settings_guest";

  const [settings, setSettings] = useState<StoredSettings>(DEFAULT_SETTINGS);

  // Load settings strictly scoped to the signed-in user
  useEffect(() => {
    try {
      localStorage.removeItem(LEGACY_STORAGE_KEY);
    } catch {
      // ignore
    }
    try {
      const raw = localStorage.getItem(storageKey);
      if (raw) {
        setSettings({ ...DEFAULT_SETTINGS, ...JSON.parse(raw) });
        return;
      }
    } catch {
      // ignore parse errors
    }
    setSettings(DEFAULT_SETTINGS);
  }, [storageKey]);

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
        localStorage.setItem(storageKey, JSON.stringify(next));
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
