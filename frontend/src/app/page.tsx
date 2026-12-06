"use client";

import React from "react";
import Link from "next/link";
import Image from "next/image";
import {
  Play,
  Sparkles,
  Lightbulb,
  TrendingUp,
  UploadCloud,
  Bot,
  FileCheck2,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { useSettings } from "@/context/SettingsContext";

const PLATFORM_STEPS = [
  {
    id: 1,
    title: "Upload or Write Feedback",
    description:
      "Upload a CSV/JSON/TXT file or write about customer feedback directly, then immediately view sentiment distribution, aspect extraction, semantic clusters, and emerging trends on the same page.",
    image: null as string | null,
    icon: UploadCloud,
    href: "/feedback-hub",
  },
  {
    id: 2,
    title: "Product Planner & Assistant",
    description:
      "Chat with the RAG Knowledge Assistant with source citations while LangGraph agents score feature priorities and draft user stories & acceptance criteria.",
    image: "/images/step-planner.jpg" as string | null,
    icon: Bot,
    href: "/feedback-hub",
  },
  {
    id: 3,
    title: "Final Strategy Report",
    description:
      "Review RAGAS faithfulness checks, approve generated requirements, and export polished reports to Markdown, CSV, PDF, or Jira.",
    image: null as string | null,
    icon: FileCheck2,
    href: "/feedback-hub",
  },
];

export default function DashboardPage() {
  const { user } = useAuth();
  const { settings } = useSettings();

  const fullName =
    `${settings.firstName} ${settings.lastName}`.trim() ||
    user?.displayName ||
    "Shubhay Yadav";

  return (
    <div className="w-full space-y-5">
      {/* Greeting Header */}
      <div className="border-b border-slate-200/80 pb-3 dark:border-slate-800">
        <h1 className="text-lg font-bold tracking-tight text-slate-900 dark:text-slate-100">
          Welcome, {fullName} 👋
        </h1>
        <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
          Welcome to the InsightForge AI Customer Feedback & Product Strategy
          platform
        </p>
      </div>

      {/* Hero Banner Card */}
      <section className="relative overflow-hidden rounded-2xl border border-slate-200/80 bg-gradient-to-br from-slate-50 via-white to-indigo-50/70 p-6 shadow-xs dark:border-slate-800 dark:from-slate-900 dark:via-slate-900 dark:to-indigo-950/30 sm:px-8 sm:py-7">
        <div className="grid grid-cols-1 items-center gap-6 lg:grid-cols-12">
          {/* Left Copy */}
          <div className="space-y-3.5 lg:col-span-6">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-indigo-200/80 bg-indigo-50 px-3 py-1 text-[11px] font-semibold text-indigo-600 dark:border-indigo-800 dark:bg-indigo-950/60 dark:text-indigo-300">
              <Sparkles className="h-3 w-3" />
              AI-Powered Product Intelligence
            </span>

            <h2 className="text-2xl font-extrabold tracking-tight text-slate-900 dark:text-slate-100 sm:text-[28px]">
              Analyze. Prioritize.{" "}
              <span className="text-blue-600 dark:text-blue-400">Build.</span>
            </h2>

            <p className="max-w-lg text-[13px] leading-relaxed text-slate-600 dark:text-slate-300">
              An autonomous AI-powered product intelligence platform designed to
              transform raw customer feedback into sentiment insights,
              RAG-grounded answers, and prioritized software requirements.
            </p>

            <div className="pt-1">
              <Link
                href="/feedback-hub"
                className="inline-flex items-center gap-2 rounded-full bg-blue-600 px-5 py-2.5 text-xs font-bold text-white shadow-sm transition hover:bg-blue-700"
              >
                <Play className="h-3.5 w-3.5 fill-current" />
                Get Started
              </Link>
            </div>
          </div>

          {/* Right Illustration + Floating Badges */}
          <div className="group relative lg:col-span-6">
            <div className="relative h-52 w-full overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-md transition-all duration-500 ease-out group-hover:-translate-y-1.5 group-hover:shadow-xl group-hover:shadow-indigo-500/10 dark:border-slate-700 dark:bg-slate-800 sm:h-56">
              <Image
                src="/images/hero-insight.jpg"
                alt="AI Product Intelligence Workspace"
                fill
                sizes="(max-width: 1024px) 100vw, 50vw"
                className="object-cover transition-transform duration-500 ease-out group-hover:scale-105"
                priority
              />
            </div>

            {/* Top-left floating badge */}
            <div className="animate-float-slow absolute -left-2 -top-3 hidden items-center gap-1.5 rounded-full border border-slate-200/80 bg-white px-3.5 py-1.5 text-xs font-semibold text-slate-700 shadow-md transition-transform duration-500 group-hover:-translate-y-1 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 sm:inline-flex">
              <Lightbulb className="h-3.5 w-3.5 text-amber-500" />
              Strategy & Insight
            </div>

            {/* Bottom-right floating badge */}
            <div className="animate-float-delayed absolute -bottom-3 right-3 hidden items-center gap-1.5 rounded-full border border-slate-200/80 bg-white px-3.5 py-1.5 text-xs font-semibold text-slate-700 shadow-md transition-transform duration-500 group-hover:-translate-y-1 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 sm:inline-flex">
              <TrendingUp className="h-3.5 w-3.5 text-emerald-500" />
              Real-time Analytics
            </div>
          </div>
        </div>
      </section>

      {/* Explore the Platform */}
      <section className="space-y-3.5">
        <div>
          <h2 className="text-base font-bold tracking-tight text-slate-900 dark:text-slate-100">
            Explore the Platform
          </h2>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            Upload customer feedback, plan with AI agents, and generate
            evidence-based product reports.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          {PLATFORM_STEPS.map((step) => {
            const Icon = step.icon;
            return (
              <Link
                key={step.id}
                href={step.href}
                className="group flex flex-col overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-xs transition hover:-translate-y-0.5 hover:border-blue-200 hover:shadow-md dark:border-slate-800 dark:bg-slate-900 dark:hover:border-blue-800"
              >
                <div className="relative h-36 w-full overflow-hidden bg-gradient-to-br from-blue-50 via-indigo-50 to-slate-100 dark:from-slate-800 dark:via-slate-800 dark:to-indigo-950/50">
                  {step.image ? (
                    <Image
                      src={step.image}
                      alt={step.title}
                      fill
                      sizes="(max-width: 768px) 100vw, 33vw"
                      className="object-cover transition duration-300 group-hover:scale-103"
                    />
                  ) : step.id === 1 ? (
                    <div className="flex h-full items-center justify-center p-5">
                      <div className="w-full max-w-[230px] space-y-2.5 rounded-xl border border-blue-200/80 bg-white/95 p-3.5 shadow-sm transition-transform duration-500 ease-out group-hover:-translate-y-1.5 group-hover:shadow-md dark:border-slate-700 dark:bg-slate-900">
                        <div className="flex items-center justify-between text-[10px] font-bold text-slate-600 dark:text-slate-300">
                          <span>Sentiment & Clusters</span>
                          <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-emerald-700">
                            Live
                          </span>
                        </div>
                        <div className="flex h-14 items-end gap-2 pt-2">
                          <div className="h-11 flex-1 rounded-t-md bg-emerald-500" />
                          <div className="h-8 flex-1 rounded-t-md bg-blue-500" />
                          <div className="h-12 flex-1 rounded-t-md bg-indigo-500" />
                          <div className="h-6 flex-1 rounded-t-md bg-rose-400" />
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div className="flex h-full items-center justify-center p-5">
                      <div className="w-full max-w-[230px] space-y-2 rounded-xl border border-emerald-200/80 bg-white/95 p-3.5 shadow-sm transition-transform duration-500 ease-out group-hover:-translate-y-1.5 group-hover:shadow-md dark:border-slate-700 dark:bg-slate-900">
                        <div className="flex items-center justify-between text-[10px] font-bold text-slate-600 dark:text-slate-300">
                          <span>Strategy Report</span>
                          <span className="rounded-full bg-blue-100 px-2 py-0.5 text-blue-700">
                            RAGAS 94%
                          </span>
                        </div>
                        <div className="space-y-1.5 pt-1">
                          <div className="h-2 w-full rounded-full bg-emerald-500/80" />
                          <div className="h-2 w-4/5 rounded-full bg-indigo-400/70" />
                          <div className="h-2 w-3/5 rounded-full bg-slate-200 dark:bg-slate-700" />
                        </div>
                      </div>
                    </div>
                  )}
                  <span className="absolute left-3 top-3 flex h-7 w-7 items-center justify-center rounded-full bg-blue-600 text-xs font-bold text-white shadow-sm">
                    {step.id}
                  </span>
                </div>

                <div className="flex flex-1 flex-col p-4">
                  <div className="flex items-center gap-2">
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-blue-50 text-blue-600 dark:bg-blue-950/60 dark:text-blue-400">
                      <Icon className="h-3.5 w-3.5" />
                    </span>
                    <h3 className="text-sm font-bold text-slate-900 group-hover:text-blue-600 dark:text-slate-100 dark:group-hover:text-blue-400">
                      {step.title}
                    </h3>
                  </div>
                  <p className="mt-2 text-[11.5px] leading-relaxed text-slate-500 dark:text-slate-400">
                    {step.description}
                  </p>
                </div>
              </Link>
            );
          })}
        </div>
      </section>
    </div>
  );
}
