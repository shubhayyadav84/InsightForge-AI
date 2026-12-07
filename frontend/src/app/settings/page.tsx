"use client";

import React, { useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  User,
  SlidersHorizontal,
  Palette,
  Globe,
  Trash2,
  Upload,
  Save,
  Sun,
  Moon,
  Monitor,
  CheckCircle2,
  Lock,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { ThemeOption, useSettings } from "@/context/SettingsContext";
import { AppLanguage } from "@/lib/i18n";

type SettingsTab =
  | "profile"
  | "preferences"
  | "appearance"
  | "language";

export default function SettingsPage() {
  const router = useRouter();
  const { user, deleteAccount } = useAuth();
  const { settings, updateSettings, t } = useSettings();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [activeTab, setActiveTab] = useState<SettingsTab>("profile");
  const [savedNotice, setSavedNotice] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [deletingAccount, setDeletingAccount] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [deleteSuccess, setDeleteSuccess] = useState<string | null>(null);

  // Local draft state synced from SettingsContext
  const [firstName, setFirstName] = useState(
    settings.firstName || user?.displayName?.split(" ")[0] || ""
  );
  const [lastName, setLastName] = useState(
    settings.lastName ||
      user?.displayName?.split(" ").slice(1).join(" ") ||
      ""
  );
  const [draftAvatar, setDraftAvatar] = useState<string | null>(
    settings.avatarUrl
  );
  const [rememberWorkspace, setRememberWorkspace] = useState(
    settings.rememberWorkspace
  );
  const [autoSaveDrafts, setAutoSaveDrafts] = useState(settings.autoSaveDrafts);
  const [autoRagasCheck, setAutoRagasCheck] = useState(settings.autoRagasCheck);
  const [theme, setTheme] = useState<ThemeOption>(settings.theme);
  const [language, setLanguage] = useState<AppLanguage>(settings.language);

  const email = user?.email || "";
  const effectiveAvatar = draftAvatar || user?.photoURL || null;

  const triggerSavedNotice = () => {
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 2500);
  };

  const handleSave = () => {
    updateSettings({
      firstName: firstName.trim() || "Shubhay",
      lastName: lastName.trim(),
      avatarUrl: draftAvatar,
      rememberWorkspace,
      autoSaveDrafts,
      autoRagasCheck,
      theme,
      language,
    });
    triggerSavedNotice();
  };

  const handleCancel = () => {
    setFirstName(settings.firstName);
    setLastName(settings.lastName);
    setDraftAvatar(settings.avatarUrl);
    setRememberWorkspace(settings.rememberWorkspace);
    setAutoSaveDrafts(settings.autoSaveDrafts);
    setAutoRagasCheck(settings.autoRagasCheck);
    setTheme(settings.theme);
    setLanguage(settings.language);
    setUploadError(null);
  };

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    setUploadError(null);
    const file = e.target.files?.[0];
    if (!file) return;

    const allowedTypes = ["image/jpeg", "image/png", "image/webp"];
    if (!allowedTypes.includes(file.type)) {
      setUploadError("Please select a JPG, PNG, or WEBP image.");
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      setUploadError("Image size must be 5MB or less.");
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = reader.result as string;
      setDraftAvatar(dataUrl);
      updateSettings({ avatarUrl: dataUrl });
      triggerSavedNotice();
    };
    reader.readAsDataURL(file);
    e.target.value = "";
  };

  const handleRemoveImage = () => {
    setDraftAvatar(null);
    setUploadError(null);
    updateSettings({ avatarUrl: null });
    triggerSavedNotice();
  };

  const handleThemeSelect = (nextTheme: ThemeOption) => {
    setTheme(nextTheme);
    updateSettings({ theme: nextTheme });
  };

  const navTabs: {
    id: SettingsTab;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }[] = [
    { id: "profile", label: "Profile", icon: User },
    { id: "preferences", label: "Preferences", icon: SlidersHorizontal },
    { id: "appearance", label: "Appearance", icon: Palette },
    { id: "language", label: "Language", icon: Globe },
  ];

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      {/* Top Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3.5">
          <Link
            href="/dashboard"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-slate-200/90 bg-white text-slate-600 shadow-2xs transition hover:bg-slate-50 hover:text-slate-900 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
            aria-label="Back to Dashboard"
          >
            <ArrowLeft className="h-4 w-4" />
          </Link>
          <div>
            <h1 className="text-xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
              {t.profileSettingsTitle}
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400 sm:text-sm">
              {t.profileSettingsSubtitle}
            </p>
          </div>
        </div>

        {savedNotice && (
          <div className="inline-flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2 text-xs font-semibold text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300">
            <CheckCircle2 className="h-4 w-4" />
            {t.changesSaved}
          </div>
        )}
      </div>

      {/* Main Two-Column Settings Layout */}
      <div className="flex flex-col gap-6 lg:flex-row lg:items-start">
        {/* Left Profile & Navigation Card */}
        <aside className="w-full shrink-0 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900 lg:w-[270px]">
          <div className="flex flex-col items-center pb-5 text-center">
            <div className="relative mb-3 flex h-16 w-16 items-center justify-center rounded-full bg-teal-700 text-2xl font-semibold text-white">
              {effectiveAvatar ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={effectiveAvatar}
                  alt={`${firstName} ${lastName}`}
                  className="h-16 w-16 rounded-full object-cover"
                />
              ) : (
                firstName.charAt(0).toUpperCase() || "S"
              )}
              <span
                className="absolute bottom-0.5 right-0.5 h-3.5 w-3.5 rounded-full bg-emerald-500 ring-2 ring-white dark:ring-slate-900"
                title="Online"
              />
            </div>
            <p className="text-sm font-bold text-slate-900 dark:text-slate-100">
              {firstName} {lastName}
            </p>
            <p className="mt-0.5 text-xs text-slate-400">{email}</p>
          </div>

          <div className="border-t border-slate-100 pt-4 dark:border-slate-800">
            <nav className="space-y-1" aria-label="Settings sections">
              {navTabs.map((tab) => {
                const Icon = tab.icon;
                const isActive = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveTab(tab.id)}
                    className={`flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-left text-[13.5px] transition ${
                      isActive
                        ? "bg-[#eff6ff] font-semibold text-blue-600 dark:bg-blue-950/60 dark:text-blue-300"
                        : "font-medium text-slate-600 hover:bg-slate-50 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-200"
                    }`}
                  >
                    <Icon
                      className={`h-4 w-4 shrink-0 ${
                        isActive
                          ? "text-blue-600 dark:text-blue-300"
                          : "text-slate-400"
                      }`}
                    />
                    <span>{tab.label}</span>
                  </button>
                );
              })}
            </nav>
          </div>

          <div className="mt-5 border-t border-slate-100 pt-4 dark:border-slate-800">
            <button
              type="button"
              onClick={() => setShowDeleteModal(true)}
              className="flex w-full items-center gap-2.5 rounded-xl border border-red-200/80 bg-red-50/70 px-3.5 py-2.5 text-[13.5px] font-semibold text-red-600 transition hover:bg-red-100/70 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-400 dark:hover:bg-red-950/70"
            >
              <Trash2 className="h-4 w-4 shrink-0" />
              <span>Delete Account</span>
            </button>
          </div>
        </aside>

        {/* Right Content Panel */}
        <section className="flex-1 rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900 sm:p-8">
          {/* PROFILE TAB */}
          {activeTab === "profile" && (
            <div className="space-y-6">
              <div>
                <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">
                  Profile Information
                </h2>
                <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                  Update your personal details and avatar photo.
                </p>
              </div>

              {/* Hidden File Input */}
              <input
                ref={fileInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={handleImageUpload}
                className="hidden"
              />

              {/* Avatar Upload Box */}
              <div className="flex flex-col gap-4 rounded-2xl border border-slate-200/70 bg-slate-50/80 p-5 dark:border-slate-800 dark:bg-slate-800/50 sm:flex-row sm:items-center">
                <div className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-full bg-teal-700 text-xl font-semibold text-white">
                  {effectiveAvatar ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={effectiveAvatar}
                      alt="Profile avatar"
                      className="h-14 w-14 rounded-full object-cover"
                    />
                  ) : (
                    firstName.charAt(0).toUpperCase() || "S"
                  )}
                </div>
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white shadow-2xs transition hover:bg-blue-700"
                    >
                      <Upload className="h-3.5 w-3.5" />
                      Upload Picture
                    </button>
                    <button
                      type="button"
                      onClick={handleRemoveImage}
                      disabled={!effectiveAvatar}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-600 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Remove
                    </button>
                  </div>
                  <p className="text-[11px] text-slate-400">
                    Supports JPG, PNG or WEBP formats up to 5MB.
                  </p>
                  {uploadError && (
                    <p className="text-[11px] font-medium text-red-600">
                      {uploadError}
                    </p>
                  )}
                </div>
              </div>

              {/* Name Fields */}
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 flex items-center justify-between text-xs font-semibold text-slate-700 dark:text-slate-300">
                    <span>First Name</span>
                    <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    value={firstName}
                    onChange={(e) => setFirstName(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-sm text-slate-800 focus:border-blue-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:focus:bg-slate-800"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Last Name
                  </label>
                  <input
                    type="text"
                    value={lastName}
                    onChange={(e) => setLastName(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-sm text-slate-800 focus:border-blue-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:focus:bg-slate-800"
                  />
                </div>
              </div>

              {/* Email Read-only */}
              <div>
                <div className="mb-1.5 flex items-center justify-between text-xs">
                  <span className="font-semibold text-slate-700 dark:text-slate-300">
                    Email Address
                  </span>
                  <span className="inline-flex items-center gap-1 text-[11px] text-slate-400">
                    <Lock className="h-3 w-3" />
                    Managed by Authentication (Read-only)
                  </span>
                </div>
                <input
                  type="email"
                  value={email}
                  readOnly
                  className="w-full cursor-not-allowed rounded-xl border border-slate-200/80 bg-slate-100/80 px-3.5 py-2.5 text-sm text-slate-500 dark:border-slate-700 dark:bg-slate-800/60 dark:text-slate-400"
                />
              </div>

              <FooterActions
                onSave={handleSave}
                onCancel={handleCancel}
                saveLabel={t.saveChanges}
                cancelLabel={t.cancel}
              />
            </div>
          )}

          {/* PREFERENCES TAB */}
          {activeTab === "preferences" && (
            <div className="space-y-6">
              <div className="border-b border-slate-100 pb-4 dark:border-slate-800">
                <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">
                  Application Preferences
                </h2>
                <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                  Configure InsightForge AI workspace persistence, draft
                  auto-saving, and validation behavior.
                </p>
              </div>

              <div className="space-y-3">
                <ToggleRow
                  title="Remember Workspace State"
                  description="Remembers your last uploaded feedback dataset, active flow step, and cluster filters when you return."
                  checked={rememberWorkspace}
                  onChange={setRememberWorkspace}
                />
                <ToggleRow
                  title="Auto-Save Requirement Drafts"
                  description="Saves incomplete user stories, acceptance criteria, and HITL edits locally so you can resume planning later."
                  checked={autoSaveDrafts}
                  onChange={setAutoSaveDrafts}
                />
                <ToggleRow
                  title="Auto-Run RAGAS Faithfulness Check"
                  description="Automatically validates AI-generated requirements against retrieved customer feedback to flag unsupported claims."
                  checked={autoRagasCheck}
                  onChange={setAutoRagasCheck}
                />
              </div>

              <FooterActions
                onSave={handleSave}
                onCancel={handleCancel}
                saveLabel={t.saveChanges}
                cancelLabel={t.cancel}
              />
            </div>
          )}

          {/* APPEARANCE TAB */}
          {activeTab === "appearance" && (
            <div className="space-y-6">
              <div className="border-b border-slate-100 pb-4 dark:border-slate-800">
                <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">
                  Appearance Settings
                </h2>
                <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                  Choose your interface color palette (Light, Dark, or System
                  Default).
                </p>
              </div>

              <div>
                <p className="mb-3 text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Interface Theme
                </p>
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                  {/* Light Card */}
                  <button
                    type="button"
                    onClick={() => handleThemeSelect("light")}
                    className={`rounded-2xl border p-3 text-left transition ${
                      theme === "light"
                        ? "border-2 border-blue-500 bg-white shadow-xs dark:bg-slate-800"
                        : "border-slate-200 bg-slate-50/60 hover:border-slate-300 dark:border-slate-700 dark:bg-slate-800/50"
                    }`}
                  >
                    <div className="mb-3 flex h-16 overflow-hidden rounded-xl border border-slate-200/80 bg-white">
                      <div className="w-1/3 border-r border-slate-100 bg-slate-100/80 p-2">
                        <div className="h-2.5 w-2.5 rounded-sm bg-blue-600" />
                      </div>
                      <div className="flex flex-1 flex-col justify-center gap-1.5 p-2.5">
                        <div className="h-1.5 w-3/4 rounded-full bg-blue-500" />
                        <div className="h-1.5 w-1/2 rounded-full bg-slate-200" />
                      </div>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-800 dark:text-slate-200">
                        <Sun className="h-3.5 w-3.5 text-amber-500" />
                        Light
                      </span>
                      {theme === "light" && (
                        <span className="h-2 w-2 rounded-full bg-blue-600" />
                      )}
                    </div>
                  </button>

                  {/* Dark Card */}
                  <button
                    type="button"
                    onClick={() => handleThemeSelect("dark")}
                    className={`rounded-2xl border p-3 text-left transition ${
                      theme === "dark"
                        ? "border-2 border-blue-500 bg-white shadow-xs dark:bg-slate-800"
                        : "border-slate-200 bg-slate-50/60 hover:border-slate-300 dark:border-slate-700 dark:bg-slate-800/50"
                    }`}
                  >
                    <div className="mb-3 flex h-16 overflow-hidden rounded-xl bg-slate-950">
                      <div className="w-1/3 border-r border-slate-800 bg-slate-900 p-2">
                        <div className="h-2.5 w-2.5 rounded-sm bg-blue-500" />
                      </div>
                      <div className="flex flex-1 flex-col justify-center gap-1.5 p-2.5">
                        <div className="h-1.5 w-3/4 rounded-full bg-blue-400" />
                        <div className="h-1.5 w-1/2 rounded-full bg-slate-700" />
                      </div>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-800 dark:text-slate-200">
                        <Moon className="h-3.5 w-3.5 text-blue-500" />
                        Dark
                      </span>
                      {theme === "dark" && (
                        <span className="h-2 w-2 rounded-full bg-blue-600" />
                      )}
                    </div>
                  </button>

                  {/* System Default Card */}
                  <button
                    type="button"
                    onClick={() => handleThemeSelect("system")}
                    className={`rounded-2xl border p-3 text-left transition ${
                      theme === "system"
                        ? "border-2 border-blue-500 bg-white shadow-xs dark:bg-slate-800"
                        : "border-slate-200 bg-slate-50/60 hover:border-slate-300 dark:border-slate-700 dark:bg-slate-800/50"
                    }`}
                  >
                    <div className="mb-3 flex h-16 overflow-hidden rounded-xl border border-slate-200/80 dark:border-slate-700">
                      <div className="flex w-1/2 bg-white">
                        <div className="w-1/3 bg-slate-100 p-1.5">
                          <div className="h-2 w-2 rounded-xs bg-blue-600" />
                        </div>
                        <div className="flex flex-1 flex-col justify-center gap-1 p-1.5">
                          <div className="h-1.5 w-full rounded-full bg-blue-500" />
                          <div className="h-1.5 w-2/3 rounded-full bg-slate-200" />
                        </div>
                      </div>
                      <div className="flex w-1/2 bg-slate-950">
                        <div className="w-1/3 bg-slate-900 p-1.5">
                          <div className="h-2 w-2 rounded-xs bg-blue-500" />
                        </div>
                        <div className="flex flex-1 flex-col justify-center gap-1 p-1.5">
                          <div className="h-1.5 w-full rounded-full bg-blue-400" />
                          <div className="h-1.5 w-2/3 rounded-full bg-slate-700" />
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-800 dark:text-slate-200">
                        <Monitor className="h-3.5 w-3.5 text-slate-500" />
                        System Default
                      </span>
                      {theme === "system" && (
                        <span className="h-2 w-2 rounded-full bg-blue-600" />
                      )}
                    </div>
                  </button>
                </div>
              </div>

              <FooterActions
                onSave={handleSave}
                onCancel={handleCancel}
                saveLabel={t.saveChanges}
                cancelLabel={t.cancel}
              />
            </div>
          )}

          {/* LANGUAGE TAB */}
          {activeTab === "language" && (
            <div className="space-y-6">
              <div className="border-b border-slate-100 pb-4 dark:border-slate-800">
                <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">
                  Language
                </h2>
                <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                  Select your preferred regional language for the InsightForge AI
                  workspace and generated reports.
                </p>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Interface Language
                </label>
                <select
                  value={language}
                  onChange={(e) => {
                    const nextLang = e.target.value as AppLanguage;
                    setLanguage(nextLang);
                    updateSettings({ language: nextLang });
                    triggerSavedNotice();
                  }}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-sm text-slate-800 focus:border-blue-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                >
                  <option value="English">English</option>
                  <option value="Hindi">Hindi (हिन्दी)</option>
                  <option value="Spanish">Spanish (Español)</option>
                  <option value="French">French (Français)</option>
                  <option value="German">German (Deutsch)</option>
                </select>
              </div>

              <FooterActions
                onSave={handleSave}
                onCancel={handleCancel}
                saveLabel={t.saveChanges}
                cancelLabel={t.cancel}
              />
            </div>
          )}
        </section>
      </div>

      {/* Delete Account Confirmation Modal */}
      {showDeleteModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-lg dark:border-slate-700 dark:bg-slate-900">
            <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
              Delete Account?
            </h3>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
              This will permanently remove your InsightForge AI profile, saved
              feedback analyses, and generated reports. This action cannot be
              undone.
            </p>
            {deleteError && (
              <div className="mt-3 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700 dark:border-red-900/50 dark:bg-red-950/40 dark:text-red-300">
                {deleteError}
              </div>
            )}
            {deleteSuccess && (
              <div className="mt-3 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-700 dark:border-emerald-900/50 dark:bg-emerald-950/40 dark:text-emerald-300">
                {deleteSuccess}
              </div>
            )}
            <div className="mt-5 flex justify-end gap-2.5">
              <button
                type="button"
                disabled={deletingAccount}
                onClick={() => {
                  setDeleteError(null);
                  setShowDeleteModal(false);
                }}
                className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={deletingAccount || Boolean(deleteSuccess)}
                onClick={async () => {
                  setDeleteError(null);
                  setDeletingAccount(true);
                  try {
                    await deleteAccount();
                    setDeleteSuccess(
                      "Your account has been permanently deleted. Redirecting to login..."
                    );
                    setTimeout(() => {
                      setShowDeleteModal(false);
                      router.replace("/login");
                    }, 1200);
                  } catch (err) {
                    const code = (err as { code?: string })?.code || "";
                    if (code === "auth/requires-recent-login") {
                      setDeleteError(
                        "For security, please log out and sign back in, then try deleting your account again."
                      );
                    } else {
                      setDeleteError(
                        (err as { message?: string })?.message ||
                          "Failed to delete account. Please try again."
                      );
                    }
                  } finally {
                    setDeletingAccount(false);
                  }
                }}
                className="rounded-xl bg-red-600 px-4 py-2 text-xs font-semibold text-white hover:bg-red-700 disabled:opacity-60"
              >
                {deletingAccount ? "Deleting..." : "Confirm Delete"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function ToggleRow({
  title,
  description,
  checked,
  onChange,
}: {
  title: string;
  description: string;
  checked: boolean;
  onChange: (next: boolean) => void;
}) {
  return (
    <div className="flex items-center justify-between gap-4 rounded-2xl border border-slate-200/70 bg-slate-50/60 px-5 py-4 dark:border-slate-800 dark:bg-slate-800/50">
      <div className="min-w-0">
        <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
          {title}
        </p>
        <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
          {description}
        </p>
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full transition-colors ${
          checked ? "bg-blue-600" : "bg-slate-300 dark:bg-slate-600"
        }`}
      >
        <span
          className={`inline-block h-4 w-4 transform rounded-full bg-white shadow-xs transition-transform ${
            checked ? "translate-x-6" : "translate-x-1"
          }`}
        />
      </button>
    </div>
  );
}

function FooterActions({
  onSave,
  onCancel,
  saveLabel,
  cancelLabel,
}: {
  onSave: () => void;
  onCancel: () => void;
  saveLabel: string;
  cancelLabel: string;
}) {
  return (
    <div className="flex items-center justify-end gap-3 border-t border-slate-100 pt-5 dark:border-slate-800">
      <button
        type="button"
        onClick={onCancel}
        className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
      >
        {cancelLabel}
      </button>
      <button
        type="button"
        onClick={onSave}
        className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-blue-700"
      >
        <Save className="h-3.5 w-3.5" />
        {saveLabel}
      </button>
    </div>
  );
}
