"use client";

import React, { useMemo, useState } from "react";
import {
  PieChart,
  Pie,
  Cell,
  Tooltip,
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
} from "recharts";
import {
  MessageSquareText,
  ThumbsUp,
  ThumbsDown,
  MinusCircle,
  Layers,
  ChevronDown,
  ChevronUp,
  Search,
  ArrowUpDown,
  TrendingUp,
  Lightbulb,
  Database,
  RefreshCw,
  ArrowRight,
  AlertCircle,
  FileDown,
} from "lucide-react";
import { generateAnalysisPdf } from "@/lib/pdfReportGenerator";

export interface AnalyzedFeedbackItem {
  id: string;
  index: number;
  text: string;
  sentiment: "positive" | "negative" | "neutral";
  aspect: string;
  category: string;
  confidence: number;
  cluster_name: string;
  keywords: string[];
  urgency_score: number;
  timestamp?: string | null;
}

export interface AspectAnalysis {
  aspect: string;
  positive: number;
  negative: number;
  neutral: number;
  total: number;
  sentiment_score: number;
  sentiment: "positive" | "negative" | "neutral";
  explanation: string;
}

export interface FeedbackCluster {
  cluster_name: string;
  count: number;
  percentage: number;
  dominant_sentiment: "positive" | "negative" | "neutral";
  keywords: string[];
  summary: string;
  priority: "High" | "Medium" | "Low";
  items: AnalyzedFeedbackItem[];
}

export interface AiInsight {
  title: string;
  explanation: string;
  supporting_count: number;
  aspect: string;
  sentiment: string;
  severity: "High" | "Medium" | "Low";
  evidence: string[];
}

export interface AiRecommendation {
  title: string;
  explanation: string;
  supporting_count: number;
  aspect_or_cluster: string;
  priority: "High" | "Medium" | "Low";
}

export interface AnalysisResultPayload {
  batch_id?: number;
  source_name: string;
  model_used: string;
  summary: {
    total: number;
    positive: number;
    negative: number;
    neutral: number;
    positive_pct: number;
    negative_pct: number;
    neutral_pct: number;
  };
  aspects: AspectAnalysis[];
  clusters: FeedbackCluster[];
  insights: AiInsight[];
  recommendations: AiRecommendation[];
  trends: {
    has_timestamps: boolean;
    series: Array<{
      date: string;
      positive: number;
      negative: number;
      neutral: number;
      total: number;
    }>;
  };
  items: AnalyzedFeedbackItem[];
  data_quality: {
    total_uploaded: number;
    processed: number;
    duplicates: number;
    invalid_or_empty: number;
    processing_time_ms: number;
    model_used: string;
  };
}

const SENTIMENT_COLORS = {
  positive: "#10b981",
  negative: "#ef4444",
  neutral: "#64748b",
};

export default function AnalysisDashboard({
  result,
  onReanalyze,
  onContinueToPlanner,
  reanalyzing,
}: {
  result: AnalysisResultPayload;
  onReanalyze: () => void;
  onContinueToPlanner: () => void;
  reanalyzing: boolean;
}) {
  // Section 2: Sentiment filter
  const [sentimentQuickFilter, setSentimentQuickFilter] = useState<
    "all" | "positive" | "negative" | "neutral"
  >("all");

  // Section 4: Expanded clusters
  const [expandedClusters, setExpandedClusters] = useState<Record<string, boolean>>({});

  // Section 6: Explorer state
  const [searchQuery, setSearchQuery] = useState("");
  const [tableSentiment, setTableSentiment] = useState<string>("all");
  const [tableAspect, setTableAspect] = useState<string>("all");
  const [sortAsc, setSortAsc] = useState(false);
  const [page, setPage] = useState(1);
  const [expandedRowId, setExpandedRowId] = useState<string | null>(null);
  const pageSize = 6;

  const donutData = [
    { name: "Positive", key: "positive", value: result.summary.positive, color: SENTIMENT_COLORS.positive },
    { name: "Negative", key: "negative", value: result.summary.negative, color: SENTIMENT_COLORS.negative },
    { name: "Neutral", key: "neutral", value: result.summary.neutral, color: SENTIMENT_COLORS.neutral },
  ];

  const sentimentFilteredItems = useMemo(() => {
    if (sentimentQuickFilter === "all") return result.items;
    return result.items.filter((i) => i.sentiment === sentimentQuickFilter);
  }, [result.items, sentimentQuickFilter]);

  const uniqueAspects = useMemo(
    () => Array.from(new Set(result.items.map((i) => i.aspect))),
    [result.items]
  );

  const explorerItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const filtered = result.items.filter((item) => {
      if (tableSentiment !== "all" && item.sentiment !== tableSentiment) return false;
      if (tableAspect !== "all" && item.aspect !== tableAspect) return false;
      if (q && !item.text.toLowerCase().includes(q) && !item.aspect.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
    return [...filtered].sort((a, b) =>
      sortAsc ? a.confidence - b.confidence : b.confidence - a.confidence
    );
  }, [result.items, searchQuery, tableSentiment, tableAspect, sortAsc]);

  const totalPages = Math.max(1, Math.ceil(explorerItems.length / pageSize));
  const pagedItems = explorerItems.slice((page - 1) * pageSize, page * pageSize);

  const toggleCluster = (name: string) => {
    setExpandedClusters((prev) => ({ ...prev, [name]: !prev[name] }));
  };

  return (
    <div className="space-y-6">
      {/* 1. ANALYSIS SUMMARY — KPI CARDS */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <KpiSummaryCard
          icon={MessageSquareText}
          iconBg="bg-blue-50 text-blue-600 dark:bg-blue-950/60 dark:text-blue-400"
          value={result.summary.total}
          label="Total Feedback Analyzed"
          sub={`Source: ${result.source_name}`}
        />
        <KpiSummaryCard
          icon={ThumbsUp}
          iconBg="bg-emerald-50 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-400"
          value={`${result.summary.positive_pct}%`}
          label="Positive Feedback"
          sub={`${result.summary.positive} of ${result.summary.total} records`}
          valueColor="text-emerald-600 dark:text-emerald-400"
        />
        <KpiSummaryCard
          icon={ThumbsDown}
          iconBg="bg-red-50 text-red-600 dark:bg-red-950/60 dark:text-red-400"
          value={`${result.summary.negative_pct}%`}
          label="Negative Feedback"
          sub={`${result.summary.negative} of ${result.summary.total} records`}
          valueColor="text-red-600 dark:text-red-400"
        />
        <KpiSummaryCard
          icon={MinusCircle}
          iconBg="bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300"
          value={`${result.summary.neutral_pct}%`}
          label="Neutral Feedback"
          sub={`${result.summary.neutral} of ${result.summary.total} records`}
        />
      </div>

      {/* 2. SENTIMENT DISTRIBUTION & 3. ASPECT-BASED SENTIMENT */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Sentiment Distribution Donut + Filter */}
        <section className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900 lg:col-span-5">
          <div className="mb-3">
            <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
              Sentiment Distribution
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Click a sentiment filter to inspect matching original feedback.
            </p>
          </div>

          <div className="h-52 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={donutData}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  innerRadius={52}
                  outerRadius={80}
                  paddingAngle={3}
                >
                  {donutData.map((entry) => (
                    <Cell key={entry.key} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
          </div>

          {/* Clickable Sentiment Filter Pills */}
          <div className="mt-2 flex flex-wrap gap-2">
            {(["all", "positive", "negative", "neutral"] as const).map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setSentimentQuickFilter(s)}
                className={`rounded-full px-3 py-1 text-[11px] font-semibold capitalize transition ${
                  sentimentQuickFilter === s
                    ? "bg-blue-600 text-white"
                    : "bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300"
                }`}
              >
                {s === "all"
                  ? `All (${result.summary.total})`
                  : `${s} (${result.summary[s]})`}
              </button>
            ))}
          </div>

          <div className="mt-3 max-h-40 space-y-2 overflow-y-auto pr-1">
            {sentimentFilteredItems.slice(0, 8).map((item) => (
              <div
                key={item.id}
                className="rounded-xl border border-slate-100 bg-slate-50/70 px-3 py-2 text-xs text-slate-700 dark:border-slate-800 dark:bg-slate-800/50 dark:text-slate-200"
              >
                {item.text}
              </div>
            ))}
          </div>
        </section>

        {/* Aspect-Based Sentiment Analysis */}
        <section className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900 lg:col-span-7">
          <div className="mb-4">
            <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
              Aspect-Based Sentiment Analysis
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Product areas dynamically extracted from your feedback with
              sentiment scores.
            </p>
          </div>

          <div className="space-y-4">
            {result.aspects.map((asp) => (
              <div
                key={asp.aspect}
                className="rounded-xl border border-slate-100 bg-slate-50/60 p-3.5 dark:border-slate-800 dark:bg-slate-800/40"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-bold text-slate-900 dark:text-slate-100">
                      {asp.aspect}
                    </span>
                    <SentimentBadge sentiment={asp.sentiment} />
                  </div>
                  <div className="flex items-center gap-3 text-[11px] font-semibold">
                    <span className="text-emerald-600">+{asp.positive} Pos</span>
                    <span className="text-red-600">-{asp.negative} Neg</span>
                    <span className="rounded-md bg-blue-50 px-2 py-0.5 text-blue-700 dark:bg-blue-950 dark:text-blue-300">
                      Score {asp.sentiment_score}/100
                    </span>
                  </div>
                </div>

                <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-200/80 dark:bg-slate-700">
                  <div
                    className={`h-full rounded-full ${
                      asp.sentiment_score >= 65
                        ? "bg-emerald-500"
                        : asp.sentiment_score >= 40
                        ? "bg-amber-500"
                        : "bg-red-500"
                    }`}
                    style={{ width: `${asp.sentiment_score}%` }}
                  />
                </div>

                <p className="mt-2 text-xs text-slate-600 dark:text-slate-400">
                  {asp.explanation}
                </p>
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* 4. SEMANTIC FEEDBACK CLUSTERING */}
      <section className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <div className="mb-4 flex items-center gap-2">
          <Layers className="h-5 w-5 text-blue-600" />
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
              Top Recurring Issues & Feedback Clusters
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Semantically grouped themes—expand any cluster to inspect original
              customer comments.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {result.clusters.map((cl) => {
            const isOpen = !!expandedClusters[cl.cluster_name];
            return (
              <div
                key={cl.cluster_name}
                className="rounded-2xl border border-slate-200/80 bg-slate-50/50 p-4 dark:border-slate-800 dark:bg-slate-800/40"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                        {cl.cluster_name}
                      </h3>
                      <PriorityBadge priority={cl.priority} />
                    </div>
                    <p className="mt-0.5 text-[11px] text-slate-500">
                      {cl.count} records ({cl.percentage}%) · Dominant:{" "}
                      <span className="font-semibold capitalize">
                        {cl.dominant_sentiment}
                      </span>
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => toggleCluster(cl.cluster_name)}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                  >
                    {isOpen ? "Hide" : "Comments"}
                    {isOpen ? (
                      <ChevronUp className="h-3.5 w-3.5" />
                    ) : (
                      <ChevronDown className="h-3.5 w-3.5" />
                    )}
                  </button>
                </div>

                <p className="mt-2 text-xs text-slate-600 dark:text-slate-300">
                  {cl.summary}
                </p>

                {cl.keywords.length > 0 && (
                  <div className="mt-2.5 flex flex-wrap gap-1.5">
                    {cl.keywords.map((kw) => (
                      <span
                        key={kw}
                        className="rounded-md bg-blue-50 px-2 py-0.5 text-[10px] font-semibold text-blue-600 dark:bg-blue-950/60 dark:text-blue-300"
                      >
                        #{kw}
                      </span>
                    ))}
                  </div>
                )}

                {isOpen && (
                  <div className="mt-3 space-y-1.5 border-t border-slate-200/70 pt-3 dark:border-slate-700">
                    {cl.items.map((it) => (
                      <div
                        key={it.id}
                        className="rounded-lg bg-white px-3 py-2 text-xs text-slate-700 shadow-2xs dark:bg-slate-900 dark:text-slate-200"
                      >
                        “{it.text}”
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* 5. AI-GENERATED KEY INSIGHTS ("What AI Discovered") */}
      <section className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <div className="mb-4 flex items-center gap-2">
          <Lightbulb className="h-5 w-5 text-blue-600" />
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
              What AI Discovered
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Key complaints, feature requests, strengths, and usability
              patterns grounded in customer evidence.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {result.insights.map((ins, i) => (
            <div
              key={i}
              className="flex flex-col justify-between rounded-xl border border-slate-200/80 bg-slate-50/60 p-4 dark:border-slate-800 dark:bg-slate-900"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="rounded-md bg-blue-50 px-2 py-0.5 text-[10px] font-bold text-blue-700 dark:bg-blue-950 dark:text-blue-300">
                    {ins.aspect}
                  </span>
                  <PriorityBadge priority={ins.severity} />
                </div>
                <h3 className="mt-2 text-sm font-bold text-slate-900 dark:text-slate-100">
                  {ins.title}
                </h3>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                  {ins.explanation}
                </p>
              </div>

              <div className="mt-3 border-t border-slate-200/70 pt-2.5 dark:border-slate-800">
                <p className="mb-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                  Evidence ({ins.supporting_count} mention
                  {ins.supporting_count === 1 ? "" : "s"})
                </p>
                {ins.evidence.slice(0, 2).map((quote, qIdx) => (
                  <p
                    key={qIdx}
                    className="truncate text-[11px] italic text-slate-500 dark:text-slate-400"
                    title={quote}
                  >
                    “{quote}”
                  </p>
                ))}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* 6. CUSTOMER FEEDBACK EXPLORER */}
      <section className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
              Explore Customer Feedback
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Search, filter, sort by confidence, and click any row to inspect
              full metadata.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setPage(1);
                }}
                placeholder="Search feedback..."
                className="rounded-xl border border-slate-200 bg-slate-50 py-1.5 pl-8 pr-3 text-xs text-slate-700 focus:border-blue-400 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
              />
            </div>

            <select
              value={tableSentiment}
              onChange={(e) => {
                setTableSentiment(e.target.value);
                setPage(1);
              }}
              className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            >
              <option value="all">All Sentiments</option>
              <option value="positive">Positive</option>
              <option value="negative">Negative</option>
              <option value="neutral">Neutral</option>
            </select>

            <select
              value={tableAspect}
              onChange={(e) => {
                setTableAspect(e.target.value);
                setPage(1);
              }}
              className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            >
              <option value="all">All Aspects</option>
              {uniqueAspects.map((asp) => (
                <option key={asp} value={asp}>
                  {asp}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-[11px] font-semibold uppercase tracking-wider text-slate-400 dark:border-slate-800">
                <th className="py-2.5 pr-4">Customer Feedback</th>
                <th className="py-2.5 pr-4">Sentiment</th>
                <th className="py-2.5 pr-4">Detected Aspect</th>
                <th className="py-2.5 pr-4">Category</th>
                <th className="py-2.5">
                  <button
                    type="button"
                    onClick={() => setSortAsc(!sortAsc)}
                    className="inline-flex items-center gap-1 hover:text-slate-700 dark:hover:text-slate-200"
                  >
                    Confidence
                    <ArrowUpDown className="h-3 w-3" />
                  </button>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {pagedItems.map((item) => {
                const isExpanded = expandedRowId === item.id;
                return (
                  <React.Fragment key={item.id}>
                    <tr
                      onClick={() =>
                        setExpandedRowId(isExpanded ? null : item.id)
                      }
                      className="cursor-pointer transition hover:bg-slate-50/80 dark:hover:bg-slate-800/40"
                    >
                      <td className="max-w-md py-3 pr-4 font-medium text-slate-800 dark:text-slate-200">
                        <p className={isExpanded ? "" : "line-clamp-1"}>
                          {item.text}
                        </p>
                      </td>
                      <td className="py-3 pr-4">
                        <SentimentBadge sentiment={item.sentiment} />
                      </td>
                      <td className="py-3 pr-4 text-slate-600 dark:text-slate-300">
                        {item.aspect}
                      </td>
                      <td className="py-3 pr-4 text-slate-500 dark:text-slate-400">
                        {item.category}
                      </td>
                      <td className="py-3 font-semibold text-blue-600 dark:text-blue-400">
                        {Math.round(item.confidence * 100)}%
                      </td>
                    </tr>
                    {isExpanded && (
                      <tr className="bg-slate-50/70 dark:bg-slate-800/30">
                        <td colSpan={5} className="px-4 py-3 text-xs">
                          <div className="flex flex-wrap gap-4 text-slate-600 dark:text-slate-300">
                            <span>
                              <strong>ID:</strong> {item.id}
                            </span>
                            <span>
                              <strong>Cluster:</strong> {item.cluster_name}
                            </span>
                            <span>
                              <strong>Urgency:</strong> {item.urgency_score}/10
                            </span>
                            {item.timestamp && (
                              <span>
                                <strong>Timestamp:</strong> {item.timestamp}
                              </span>
                            )}
                          </div>
                        </td>
                      </tr>
                    )}
                  </React.Fragment>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        <div className="mt-4 flex items-center justify-between text-xs text-slate-500">
          <span>
            Showing {pagedItems.length} of {explorerItems.length} records
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage((p) => p - 1)}
              className="rounded-lg border border-slate-200 px-3 py-1 font-semibold disabled:opacity-40 dark:border-slate-700"
            >
              Prev
            </button>
            <span>
              Page {page} / {totalPages}
            </span>
            <button
              type="button"
              disabled={page >= totalPages}
              onClick={() => setPage((p) => p + 1)}
              className="rounded-lg border border-slate-200 px-3 py-1 font-semibold disabled:opacity-40 dark:border-slate-700"
            >
              Next
            </button>
          </div>
        </div>
      </section>

      {/* 7. EMERGING TRENDS & 8. AI RECOMMENDATIONS */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Customer Feedback Trends (Only shown with real timestamps) */}
        <section className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900 lg:col-span-6">
          <div className="mb-3 flex items-center gap-2">
            <TrendingUp className="h-5 w-5 text-blue-600" />
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                Customer Feedback Trends
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Historical sentiment and volume over time.
              </p>
            </div>
          </div>

          {result.trends.has_timestamps ? (
            <div className="h-56 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={result.trends.series}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Line
                    type="monotone"
                    dataKey="positive"
                    stroke="#10b981"
                    strokeWidth={2}
                    name="Positive"
                  />
                  <Line
                    type="monotone"
                    dataKey="negative"
                    stroke="#ef4444"
                    strokeWidth={2}
                    name="Negative"
                  />
                  <Line
                    type="monotone"
                    dataKey="neutral"
                    stroke="#64748b"
                    strokeWidth={2}
                    name="Neutral"
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="flex h-48 flex-col items-center justify-center rounded-xl border border-dashed border-slate-200 bg-slate-50/70 p-6 text-center dark:border-slate-700 dark:bg-slate-800/40">
              <AlertCircle className="mb-2 h-6 w-6 text-slate-400" />
              <p className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                No timestamps found in this dataset
              </p>
              <p className="mt-1 max-w-xs text-[11px] text-slate-500 dark:text-slate-400">
                Upload a CSV or JSON file with a <code>date</code> or{" "}
                <code>timestamp</code> column across multiple dates to view
                historical trends.
              </p>
            </div>
          )}
        </section>

        {/* AI Recommendations */}
        <section className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900 lg:col-span-6">
          <div className="mb-3 flex items-center gap-2">
            <Lightbulb className="h-5 w-5 text-amber-500" />
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                Recommended Areas of Attention
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Preliminary business-level focus areas grounded in feedback.
              </p>
            </div>
          </div>

          <div className="space-y-3">
            {result.recommendations.map((rec, idx) => (
              <div
                key={idx}
                className="rounded-xl border border-slate-200/70 bg-slate-50/60 p-3.5 dark:border-slate-800 dark:bg-slate-800/40"
              >
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-xs font-bold text-slate-900 dark:text-slate-100">
                    {rec.title}
                  </h3>
                  <PriorityBadge priority={rec.priority} />
                </div>
                <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">
                  {rec.explanation}
                </p>
                <p className="mt-1.5 text-[11px] text-slate-400">
                  Area: <strong className="text-slate-600 dark:text-slate-300">{rec.aspect_or_cluster}</strong> ·{" "}
                  {rec.supporting_count} supporting record(s)
                </p>
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* 9. DATA QUALITY & PROCESSING SUMMARY */}
      <section className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <div className="mb-3 flex items-center gap-2">
          <Database className="h-4 w-4 text-blue-600" />
          <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
            Data Quality & Processing Summary
          </h2>
        </div>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          <MetricMini label="Uploaded Records" value={result.data_quality.total_uploaded} />
          <MetricMini label="Processed" value={result.data_quality.processed} />
          <MetricMini label="Duplicates Skipped" value={result.data_quality.duplicates} />
          <MetricMini label="Invalid / Empty" value={result.data_quality.invalid_or_empty} />
          <MetricMini label="Processing Time" value={`${result.data_quality.processing_time_ms} ms`} />
          <MetricMini label="AI Model Used" value={result.data_quality.model_used} />
        </div>
      </section>

      {/* 10. BOTTOM ACTION SECTION */}
      <section className="flex flex-col items-center justify-between gap-3 rounded-xl border border-slate-200/80 bg-white p-5 dark:border-slate-800 dark:bg-slate-900 sm:flex-row">
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            disabled={reanalyzing}
            onClick={onReanalyze}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${reanalyzing ? "animate-spin" : ""}`} />
            Re-analyze
          </button>

          <button
            type="button"
            onClick={() => generateAnalysisPdf(result)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
          >
            <FileDown className="h-3.5 w-3.5 text-slate-500" />
            Export PDF
          </button>
        </div>

        <button
          type="button"
          onClick={onContinueToPlanner}
          className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-5 py-2 text-xs font-medium text-white transition-colors hover:bg-blue-700"
        >
          Continue to Product Planner & Assistant
          <ArrowRight className="h-4 w-4" />
        </button>
      </section>
    </div>
  );
}

function KpiSummaryCard({
  icon: Icon,
  iconBg,
  value,
  label,
  sub,
  valueColor = "text-slate-900 dark:text-slate-100",
}: {
  icon: React.ComponentType<{ className?: string }>;
  iconBg: string;
  value: string | number;
  label: string;
  sub: string;
  valueColor?: string;
}) {
  return (
    <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs transition hover:-translate-y-0.5 hover:shadow-md dark:border-slate-800 dark:bg-slate-900">
      <div className="flex items-center justify-between">
        <span className={`flex h-9 w-9 items-center justify-center rounded-xl ${iconBg}`}>
          <Icon className="h-4 w-4" />
        </span>
      </div>
      <p className={`mt-3 text-2xl font-extrabold tracking-tight ${valueColor}`}>
        {value}
      </p>
      <p className="mt-0.5 text-xs font-semibold text-slate-700 dark:text-slate-200">
        {label}
      </p>
      <p className="mt-0.5 truncate text-[11px] text-slate-400">{sub}</p>
    </div>
  );
}

function SentimentBadge({
  sentiment,
}: {
  sentiment: "positive" | "negative" | "neutral";
}) {
  if (sentiment === "positive") {
    return (
      <span className="inline-flex shrink-0 items-center rounded-full bg-emerald-100 px-2.5 py-0.5 text-[10px] font-bold text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300">
        Positive
      </span>
    );
  }
  if (sentiment === "negative") {
    return (
      <span className="inline-flex shrink-0 items-center rounded-full bg-red-100 px-2.5 py-0.5 text-[10px] font-bold text-red-700 dark:bg-red-950 dark:text-red-300">
        Negative
      </span>
    );
  }
  return (
    <span className="inline-flex shrink-0 items-center rounded-full bg-slate-200 px-2.5 py-0.5 text-[10px] font-bold text-slate-700 dark:bg-slate-700 dark:text-slate-300">
      Neutral
    </span>
  );
}

function PriorityBadge({ priority }: { priority: "High" | "Medium" | "Low" }) {
  const cls =
    priority === "High"
      ? "bg-red-100 text-red-700 dark:bg-red-950 dark:text-red-300"
      : priority === "Medium"
      ? "bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300"
      : "bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300";
  return (
    <span className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${cls}`}>
      {priority} Priority
    </span>
  );
}

function MetricMini({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="rounded-xl border border-slate-100 bg-slate-50/70 p-3 dark:border-slate-800 dark:bg-slate-800/50">
      <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
        {label}
      </p>
      <p className="mt-1 truncate text-xs font-bold text-slate-800 dark:text-slate-100">
        {value}
      </p>
    </div>
  );
}
