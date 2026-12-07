"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { authFetch } from "@/lib/apiClient";
import {
  PieChart,
  Pie,
  Cell,
  Tooltip,
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  LineChart,
  Line,
  Legend,
} from "recharts";
import {
  UploadCloud,
  BookOpen,
  FileText,
  ArrowRight,
  BarChart3,
  TrendingUp,
  PieChart as PieChartIcon,
  AlertTriangle,
  Clock,
  RefreshCw,
  FolderOpen,
  Plus,
  Sun,
  Moon,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { useSettings } from "@/context/SettingsContext";

const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";

interface BatchSummary {
  id: number;
  source_name: string;
  user_email: string;
  total: number;
  positive: number;
  negative: number;
  neutral: number;
  model_used: string;
  created_at: string;
}

interface RagDocSource {
  source_name: string;
  chunk_count?: number;
}

const PIE_COLORS = {
  Positive: "#10b981",
  Neutral: "#64748b",
  Negative: "#ef4444",
};

function isFileSource(name: string): boolean {
  const lower = name.toLowerCase();
  return (
    lower.endsWith(".csv") ||
    lower.endsWith(".json") ||
    lower.endsWith(".txt")
  );
}

export default function DashboardPage() {
  const { user } = useAuth();
  const { settings, updateSettings } = useSettings();
  const isDark = settings.theme === "dark";

  const [batches, setBatches] = useState<BatchSummary[]>([]);
  const [docsCount, setDocsCount] = useState<number>(0);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const fullName =
    `${settings.firstName} ${settings.lastName}`.trim() ||
    user?.displayName ||
    "User";

  const loadWorkspaceData = useCallback(
    async (isRefresh = false) => {
      if (!user?.email) {
        setBatches([]);
        setDocsCount(0);
        setLoading(false);
        setRefreshing(false);
        return;
      }
      if (isRefresh) setRefreshing(true);
      else setLoading(true);

      const emailParam = user?.email
        ? `?user_email=${encodeURIComponent(user.email)}`
        : "";

      try {
        const [batchRes, docsRes] = await Promise.allSettled([
          authFetch(`${API_URL}/api/feedback/batches${emailParam}`),
          authFetch(`${API_URL}/api/rag/sources${emailParam}`),
        ]);

        if (batchRes.status === "fulfilled" && batchRes.value.ok) {
          const data = await batchRes.value.json();
          setBatches(Array.isArray(data) ? data : []);
        }

        if (docsRes.status === "fulfilled" && docsRes.value.ok) {
          const d = await docsRes.value.json();
          const list: RagDocSource[] = Array.isArray(d?.sources)
            ? d.sources
            : Array.isArray(d)
            ? d
            : [];
          setDocsCount(list.length);
        }
      } catch {
        // backend may be offline
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [user?.email]
  );

  useEffect(() => {
    loadWorkspaceData();
  }, [loadWorkspaceData]);

  const metrics = useMemo(() => {
    let totalRecords = 0;
    let totalPos = 0;
    let totalNeg = 0;
    let totalNeu = 0;
    let fileUploads = 0;
    let textInputs = 0;
    let highestNegBatch: BatchSummary | null = null;
    let highestNegRate = -1;

    batches.forEach((b) => {
      totalRecords += b.total || 0;
      totalPos += b.positive || 0;
      totalNeg += b.negative || 0;
      totalNeu += b.neutral || 0;

      if (isFileSource(b.source_name)) fileUploads += 1;
      else textInputs += 1;

      const negRate = b.total > 0 ? b.negative / b.total : 0;
      if (negRate > highestNegRate) {
        highestNegRate = negRate;
        highestNegBatch = b;
      }
    });

    const posPct =
      totalRecords > 0 ? Math.round((totalPos / totalRecords) * 100) : 0;
    const negPct =
      totalRecords > 0 ? Math.round((totalNeg / totalRecords) * 100) : 0;
    const neuPct =
      totalRecords > 0 ? Math.max(0, 100 - posPct - negPct) : 0;
    const netSentiment = posPct - negPct;
    const avgRecords =
      batches.length > 0 ? Math.round(totalRecords / batches.length) : 0;

    return {
      totalBatches: batches.length,
      totalRecords,
      totalPos,
      totalNeg,
      totalNeu,
      posPct,
      negPct,
      neuPct,
      netSentiment,
      avgRecords,
      fileUploads,
      textInputs,
      highestNegBatch: highestNegBatch as BatchSummary | null,
      highestNegPct:
        highestNegRate > 0 ? Math.round(highestNegRate * 100) : 0,
    };
  }, [batches]);

  const pieData = useMemo(
    () => [
      { name: "Positive", value: metrics.totalPos },
      { name: "Neutral", value: metrics.totalNeu },
      { name: "Negative", value: metrics.totalNeg },
    ],
    [metrics.totalPos, metrics.totalNeu, metrics.totalNeg]
  );

  // Chronological trend across runs (oldest -> newest, up to last 10)
  const lineTrendData = useMemo(() => {
    return [...batches]
      .slice(0, 10)
      .reverse()
      .map((b) => ({
        run: new Date(b.created_at).toLocaleDateString(undefined, {
          month: "short",
          day: "numeric",
        }),
        Positive: b.positive,
        Neutral: b.neutral,
        Negative: b.negative,
      }));
  }, [batches]);

  // Top 6 recent datasets for Bar Chart
  const barChartData = useMemo(() => {
    return batches.slice(0, 6).map((b) => ({
      name:
        b.source_name.length > 14
          ? `${b.source_name.slice(0, 12)}…`
          : b.source_name,
      Positive: b.positive,
      Neutral: b.neutral,
      Negative: b.negative,
    }));
  }, [batches]);

  const recentBatches = batches.slice(0, 5);

  return (
    <div className="w-full space-y-6">
      {/* Header + Quick Actions */}
      <div className="flex flex-col gap-4 border-b border-slate-200/80 pb-4 dark:border-slate-800 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-medium tracking-tight text-slate-900 dark:text-slate-100">
            Workspace Overview
          </h1>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Feedback analyses, sentiment trends, and saved reports for {fullName}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => updateSettings({ theme: isDark ? "light" : "dark" })}
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-500 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
            aria-label="Toggle theme"
          >
            {isDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>

          <button
            type="button"
            onClick={() => loadWorkspaceData(true)}
            disabled={refreshing}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${refreshing ? "animate-spin" : ""}`}
            />
            Refresh
          </button>

          <Link
            href="/feedback-hub"
            className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-blue-700"
          >
            <Plus className="h-3.5 w-3.5" />
            New Analysis
          </Link>
        </div>
      </div>

      {/* 4 Clean KPI Cards (tabular-nums, sentence-case labels) */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200/80 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <p className="text-xs font-normal text-slate-500 dark:text-slate-400">
            Total analyses
          </p>
          <p className="mt-2 text-2xl font-medium tabular-nums text-slate-900 dark:text-slate-100">
            {loading ? "—" : metrics.totalBatches}
          </p>
          <p className="mt-1 text-xs text-slate-400">
            {metrics.fileUploads} files · {metrics.textInputs} text
          </p>
        </div>

        <div className="rounded-xl border border-slate-200/80 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <p className="text-xs font-normal text-slate-500 dark:text-slate-400">
            Records processed
          </p>
          <p className="mt-2 text-2xl font-medium tabular-nums text-slate-900 dark:text-slate-100">
            {loading ? "—" : metrics.totalRecords}
          </p>
          <p className="mt-1 text-xs text-slate-400">
            Avg {metrics.avgRecords} per dataset
          </p>
        </div>

        <div className="rounded-xl border border-slate-200/80 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <p className="text-xs font-normal text-slate-500 dark:text-slate-400">
            Net sentiment
          </p>
          <p
            className={`mt-2 text-2xl font-medium tabular-nums ${
              metrics.netSentiment >= 0 ? "text-emerald-600" : "text-rose-600"
            }`}
          >
            {loading
              ? "—"
              : `${metrics.netSentiment >= 0 ? "+" : ""}${metrics.netSentiment}%`}
          </p>
          <p className="mt-1 text-xs text-slate-400">
            {metrics.posPct}% positive · {metrics.negPct}% negative
          </p>
        </div>

        <div className="rounded-xl border border-slate-200/80 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <p className="text-xs font-normal text-slate-500 dark:text-slate-400">
            Knowledge base docs
          </p>
          <p className="mt-2 text-2xl font-medium tabular-nums text-slate-900 dark:text-slate-100">
            {loading ? "—" : docsCount}
          </p>
          <p className="mt-1 text-xs text-slate-400">
            Indexed for RAG search
          </p>
        </div>
      </div>

      {/* Charts Row 1: Pie Chart + Line Graph */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Donut / Pie Chart */}
        <section className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900 lg:col-span-5">
          <div className="mb-3 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <PieChartIcon className="h-4 w-4 text-blue-600" />
              <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                Overall Sentiment Split
              </h2>
            </div>
            <span className="text-xs text-slate-400">
              {metrics.totalRecords} total
            </span>
          </div>

          {metrics.totalRecords === 0 ? (
            <div className="flex h-56 items-center justify-center text-xs text-slate-400">
              No feedback data yet
            </div>
          ) : (
            <div className="grid grid-cols-1 items-center gap-3 sm:grid-cols-2">
              <div className="h-52 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={pieData}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={48}
                      outerRadius={76}
                      paddingAngle={3}
                    >
                      {pieData.map((entry) => (
                        <Cell
                          key={entry.name}
                          fill={
                            PIE_COLORS[
                              entry.name as keyof typeof PIE_COLORS
                            ]
                          }
                        />
                      ))}
                    </Pie>
                    <Tooltip />
                  </PieChart>
                </ResponsiveContainer>
              </div>

              <div className="space-y-2.5 text-xs">
                <div className="flex items-center justify-between rounded-xl bg-emerald-50/70 px-3 py-2 dark:bg-emerald-950/30">
                  <span className="flex items-center gap-2 font-medium text-emerald-700 dark:text-emerald-300">
                    <span className="h-2.5 w-2.5 rounded-full bg-emerald-500" />
                    Positive
                  </span>
                  <span className="font-bold text-emerald-700 dark:text-emerald-300">
                    {metrics.posPct}% ({metrics.totalPos})
                  </span>
                </div>
                <div className="flex items-center justify-between rounded-xl bg-slate-50 px-3 py-2 dark:bg-slate-800">
                  <span className="flex items-center gap-2 font-medium text-slate-700 dark:text-slate-200">
                    <span className="h-2.5 w-2.5 rounded-full bg-slate-500" />
                    Neutral
                  </span>
                  <span className="font-bold text-slate-700 dark:text-slate-200">
                    {metrics.neuPct}% ({metrics.totalNeu})
                  </span>
                </div>
                <div className="flex items-center justify-between rounded-xl bg-rose-50/70 px-3 py-2 dark:bg-rose-950/30">
                  <span className="flex items-center gap-2 font-medium text-rose-700 dark:text-rose-300">
                    <span className="h-2.5 w-2.5 rounded-full bg-rose-500" />
                    Negative
                  </span>
                  <span className="font-bold text-rose-700 dark:text-rose-300">
                    {metrics.negPct}% ({metrics.totalNeg})
                  </span>
                </div>
              </div>
            </div>
          )}
        </section>

        {/* Line Graph: Sentiment Trend Across Runs */}
        <section className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900 lg:col-span-7">
          <div className="mb-3 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <TrendingUp className="h-4 w-4 text-blue-600" />
              <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                Sentiment Trend Across Runs
              </h2>
            </div>
            <span className="text-xs text-slate-400">
              Last {lineTrendData.length} analyses
            </span>
          </div>

          {lineTrendData.length === 0 ? (
            <div className="flex h-56 items-center justify-center text-xs text-slate-400">
              Run at least one analysis to view trend lines
            </div>
          ) : (
            <div className="h-56 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={lineTrendData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="run" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Legend wrapperStyle={{ fontSize: "11px" }} />
                  <Line
                    type="monotone"
                    dataKey="Positive"
                    stroke="#10b981"
                    strokeWidth={2}
                    dot={{ r: 3 }}
                  />
                  <Line
                    type="monotone"
                    dataKey="Neutral"
                    stroke="#64748b"
                    strokeWidth={2}
                    dot={{ r: 3 }}
                  />
                  <Line
                    type="monotone"
                    dataKey="Negative"
                    stroke="#ef4444"
                    strokeWidth={2}
                    dot={{ r: 3 }}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          )}
        </section>
      </div>

      {/* Charts Row 2: Bar Graph + Distinct Priority & Quick Action Cards */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Bar Graph: Volume & Sentiment per Recent Dataset */}
        <section className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900 lg:col-span-7">
          <div className="mb-3 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <BarChart3 className="h-4 w-4 text-blue-600" />
              <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                Feedback Breakdown by Dataset
              </h2>
            </div>
            <span className="text-xs text-slate-400">Top 6 recent</span>
          </div>

          {barChartData.length === 0 ? (
            <div className="flex h-60 items-center justify-center text-xs text-slate-400">
              No datasets available
            </div>
          ) : (
            <div className="h-60 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={barChartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="name" tick={{ fontSize: 10.5 }} />
                  <YAxis tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Legend wrapperStyle={{ fontSize: "11px" }} />
                  <Bar
                    dataKey="Positive"
                    fill="#10b981"
                    radius={[4, 4, 0, 0]}
                  />
                  <Bar dataKey="Neutral" fill="#64748b" radius={[4, 4, 0, 0]} />
                  <Bar
                    dataKey="Negative"
                    fill="#ef4444"
                    radius={[4, 4, 0, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </section>

        {/* Right Column: Highest-Risk Attention Card + Quick Launchers */}
        <div className="space-y-5 lg:col-span-5">
          {/* Highest Negative Attention Card */}
          <section className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 text-rose-600" />
              <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                Dataset Needing Attention
              </h2>
            </div>

            {metrics.highestNegBatch ? (
              <div className="mt-3 rounded-xl border border-rose-100 bg-rose-50/50 p-3.5 dark:border-rose-900/50 dark:bg-rose-950/20">
                <div className="flex items-center justify-between gap-2">
                  <p className="truncate text-xs font-bold text-slate-900 dark:text-slate-100">
                    {metrics.highestNegBatch.source_name}
                  </p>
                  <span className="shrink-0 rounded-full bg-rose-100 px-2 py-0.5 text-[10px] font-bold text-rose-700">
                    {metrics.highestNegPct}% Negative
                  </span>
                </div>
                <p className="mt-1 text-[11px] text-slate-600 dark:text-slate-400">
                  {metrics.highestNegBatch.negative} negative complaints out of{" "}
                  {metrics.highestNegBatch.total} records.
                </p>
                <Link
                  href={`/history?batchId=${metrics.highestNegBatch.id}`}
                  className="mt-2.5 inline-flex items-center gap-1 text-xs font-semibold text-blue-600 hover:underline"
                >
                  Inspect Full Report
                  <ArrowRight className="h-3 w-3" />
                </Link>
              </div>
            ) : (
              <p className="mt-2 text-xs text-slate-500">
                No negative spikes detected yet.
              </p>
            )}
          </section>

          {/* Quick Actions */}
          <section className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
            <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
              Quick Actions
            </h2>
            <div className="mt-3 space-y-2">
              <Link
                href="/feedback-hub"
                className="flex items-center justify-between rounded-xl border border-slate-200/80 bg-slate-50/70 px-3.5 py-2.5 text-xs font-semibold text-slate-800 transition hover:border-blue-300 hover:bg-blue-50/40 dark:border-slate-800 dark:bg-slate-800/50 dark:text-slate-200"
              >
                <span className="flex items-center gap-2.5">
                  <UploadCloud className="h-4 w-4 text-blue-600" />
                  Analyze New Feedback
                </span>
                <ArrowRight className="h-3.5 w-3.5 text-slate-400" />
              </Link>

              <Link
                href="/knowledge-assistant"
                className="flex items-center justify-between rounded-xl border border-slate-200/80 bg-slate-50/70 px-3.5 py-2.5 text-xs font-semibold text-slate-800 transition hover:border-blue-300 hover:bg-blue-50/40 dark:border-slate-800 dark:bg-slate-800/50 dark:text-slate-200"
              >
                <span className="flex items-center gap-2.5">
                  <BookOpen className="h-4 w-4 text-blue-600" />
                  Ask Knowledge Assistant
                </span>
                <ArrowRight className="h-3.5 w-3.5 text-slate-400" />
              </Link>

              <Link
                href="/history"
                className="flex items-center justify-between rounded-xl border border-slate-200/80 bg-slate-50/70 px-3.5 py-2.5 text-xs font-semibold text-slate-800 transition hover:border-blue-300 hover:bg-blue-50/40 dark:border-slate-800 dark:bg-slate-800/50 dark:text-slate-200"
              >
                <span className="flex items-center gap-2.5">
                  <FileText className="h-4 w-4 text-emerald-600" />
                  View History &amp; Reports
                </span>
                <ArrowRight className="h-3.5 w-3.5 text-slate-400" />
              </Link>
            </div>
          </section>
        </div>
      </div>

      {/* Recent Feedback Analyses */}
      <section className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <div className="mb-4 flex items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
              Recent Feedback Analyses
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Latest 5 analyzed feedback batches in your workspace
            </p>
          </div>
          {batches.length > 0 && (
            <Link
              href="/history"
              className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 hover:underline"
            >
              View All
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          )}
        </div>

        {loading ? (
          <div className="py-8 text-center text-xs text-slate-500">
            Loading recent analyses...
          </div>
        ) : recentBatches.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-200 py-10 text-center dark:border-slate-800">
            <FolderOpen className="mb-2 h-8 w-8 text-slate-300" />
            <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">
              No analyses run yet
            </p>
            <p className="mt-1 max-w-sm text-xs text-slate-500 dark:text-slate-400">
              Upload your first customer feedback dataset in Feedback Hub to
              see live charts and reports here.
            </p>
            <Link
              href="/feedback-hub"
              className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 text-xs font-bold text-white hover:bg-blue-700"
            >
              <UploadCloud className="h-3.5 w-3.5" />
              Go to Feedback Hub
            </Link>
          </div>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {recentBatches.map((b) => {
              const posPct =
                b.total > 0 ? Math.round((b.positive / b.total) * 100) : 0;
              const negPct =
                b.total > 0 ? Math.round((b.negative / b.total) * 100) : 0;
              const outcome =
                b.positive > b.negative && b.positive >= b.neutral
                  ? "Positive Dominant"
                  : b.negative > b.positive && b.negative >= b.neutral
                  ? "Negative Dominant"
                  : "Mixed";

              return (
                <div
                  key={b.id}
                  className="flex flex-col gap-3 py-3.5 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="truncate text-sm font-bold text-slate-900 dark:text-slate-100">
                        {b.source_name}
                      </span>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                          outcome === "Positive Dominant"
                            ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300"
                            : outcome === "Negative Dominant"
                            ? "bg-rose-50 text-rose-700 dark:bg-rose-950/50 dark:text-rose-300"
                            : "bg-amber-50 text-amber-700 dark:bg-amber-950/50 dark:text-amber-300"
                        }`}
                      >
                        {outcome}
                      </span>
                    </div>
                    <p className="flex items-center gap-2 text-[11px] text-slate-400">
                      <span className="inline-flex items-center gap-1">
                        <Clock className="h-3 w-3" />
                        {new Date(b.created_at).toLocaleString()}
                      </span>
                      <span>·</span>
                      <span>{b.total} records</span>
                    </p>
                  </div>

                  <div className="flex items-center gap-4">
                    <div className="text-right text-[11px]">
                      <span className="font-semibold text-emerald-600">
                        {posPct}% Pos
                      </span>
                      <span className="mx-1.5 text-slate-300">/</span>
                      <span className="font-semibold text-rose-600">
                        {negPct}% Neg
                      </span>
                    </div>

                    <Link
                      href={`/history?batchId=${b.id}`}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                    >
                      Report
                      <ArrowRight className="h-3 w-3" />
                    </Link>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
