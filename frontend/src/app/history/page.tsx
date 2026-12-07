"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  FileText,
  Clock,
  RefreshCw,
  Search,
  ShieldCheck,
  CheckCircle2,
  AlertTriangle,
  MinusCircle,
  ChevronRight,
  UploadCloud,
  PenLine,
  X,
  Loader2,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { authFetch } from "@/lib/apiClient";
import FinalStrategyReport from "@/components/FinalStrategyReport";
import {
  AnalysisResultPayload,
  AspectAnalysis,
  FeedbackCluster,
  AnalyzedFeedbackItem,
} from "@/components/AnalysisDashboard";
import { PriorityFeature } from "@/components/PlannerAssistantWorkspace";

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

interface BatchDetail extends BatchSummary {
  items: Array<{
    id: number;
    text: string;
    sentiment: string;
    aspect: string;
    cluster: string;
    urgency_score: number;
  }>;
  plan: {
    id: number;
    features: PriorityFeature[];
    created_at: string;
  } | null;
}

type SentimentOutcome = "positive" | "mixed" | "negative";

function getBatchOutcome(b: BatchSummary): SentimentOutcome {
  if (b.positive > b.negative && b.positive >= b.neutral) return "positive";
  if (b.negative > b.positive && b.negative >= b.neutral) return "negative";
  return "mixed";
}

function isFileUpload(sourceName: string): boolean {
  const lower = sourceName.toLowerCase();
  return (
    lower.endsWith(".csv") ||
    lower.endsWith(".json") ||
    lower.endsWith(".txt")
  );
}

function formatShortDate(iso: string): string {
  try {
    return new Date(iso).toLocaleString(undefined, {
      month: "short",
      day: "numeric",
      hour: "numeric",
      minute: "2-digit",
    });
  } catch {
    return iso;
  }
}

function buildAnalysisFromBatch(detail: BatchDetail): {
  analysis: AnalysisResultPayload;
  features: PriorityFeature[];
} {
  const total = Math.max(detail.total, detail.items.length, 1);
  const posPct = Math.round((detail.positive / total) * 100);
  const negPct = Math.round((detail.negative / total) * 100);
  const neuPct = Math.max(0, 100 - posPct - negPct);

  const mappedItems: AnalyzedFeedbackItem[] = detail.items.map((it, idx) => {
    const sent =
      it.sentiment === "positive" ||
      it.sentiment === "negative" ||
      it.sentiment === "neutral"
        ? it.sentiment
        : "neutral";
    return {
      id: String(it.id),
      index: idx + 1,
      text: it.text,
      sentiment: sent,
      aspect: it.aspect || "General",
      category: sent === "negative" ? "Complaint" : "Feedback",
      confidence: 0.85,
      cluster_name: it.cluster || it.aspect || "General",
      keywords: [],
      urgency_score: it.urgency_score ?? 5,
    };
  });

  // Group by aspect
  const aspectMap = new Map<string, AnalyzedFeedbackItem[]>();
  mappedItems.forEach((it) => {
    const list = aspectMap.get(it.aspect) || [];
    list.push(it);
    aspectMap.set(it.aspect, list);
  });

  const aspects: AspectAnalysis[] = Array.from(aspectMap.entries()).map(
    ([aspect, list]) => {
      const pos = list.filter((x) => x.sentiment === "positive").length;
      const neg = list.filter((x) => x.sentiment === "negative").length;
      const neu = list.filter((x) => x.sentiment === "neutral").length;
      const score = Math.round(((pos + neu * 0.5) / Math.max(list.length, 1)) * 100);
      const sentiment =
        pos >= neg && pos >= neu
          ? "positive"
          : neg >= pos && neg >= neu
          ? "negative"
          : "neutral";
      const summary = `${list.length} feedback records referencing ${aspect} (${pos} positive, ${neg} negative, ${neu} neutral).`;
      return {
        aspect,
        total: list.length,
        positive: pos,
        negative: neg,
        neutral: neu,
        sentiment_score: score,
        sentiment,
        explanation: summary,
        summary,
        examples: list.slice(0, 3).map((x) => x.text),
      };
    }
  );

  // Group by cluster
  const clusterMap = new Map<string, AnalyzedFeedbackItem[]>();
  mappedItems.forEach((it) => {
    const list = clusterMap.get(it.cluster_name) || [];
    list.push(it);
    clusterMap.set(it.cluster_name, list);
  });

  const clusters: FeedbackCluster[] = Array.from(clusterMap.entries())
    .map(([cluster_name, list]) => {
      const pos = list.filter((x) => x.sentiment === "positive").length;
      const neg = list.filter((x) => x.sentiment === "negative").length;
      const neu = list.filter((x) => x.sentiment === "neutral").length;
      const dominant_sentiment: "positive" | "negative" | "neutral" =
        neg >= pos && neg >= neu
          ? "negative"
          : pos >= neg && pos >= neu
          ? "positive"
          : "neutral";
      const priority: "High" | "Medium" | "Low" =
        neg >= 3 || (neg / Math.max(list.length, 1) >= 0.5 && list.length >= 2)
          ? "High"
          : list.length >= 2
          ? "Medium"
          : "Low";
      return {
        cluster_name,
        count: list.length,
        percentage: Math.round((list.length / total) * 100),
        dominant_sentiment,
        priority,
        keywords: [cluster_name],
        summary: `${list.length} records grouped under ${cluster_name} (${dominant_sentiment} dominant sentiment).`,
        items: list.slice(0, 5),
      };
    })
    .sort((a, b) => b.count - a.count);

  const insights = clusters.slice(0, 4).map((cl) => ({
    title: `${cl.cluster_name} Feedback Pattern`,
    explanation: `${cl.count} customer records grouped under ${cl.cluster_name} with ${cl.dominant_sentiment} dominant sentiment.`,
    supporting_count: cl.count,
    aspect: cl.cluster_name,
    sentiment: cl.dominant_sentiment,
    severity: cl.priority,
    evidence: cl.items.slice(0, 2).map((i) => i.text),
  }));

  const recommendations = clusters.slice(0, 4).map((cl) => ({
    title: `Improve ${cl.cluster_name}`,
    explanation: `Address recurring customer feedback in ${cl.cluster_name} (${cl.count} supporting records).`,
    supporting_count: cl.count,
    aspect_or_cluster: cl.cluster_name,
    priority: cl.priority,
  }));

  const features: PriorityFeature[] =
    detail.plan && detail.plan.features.length > 0
      ? detail.plan.features
      : clusters.slice(0, 5).map((cl, idx) => ({
          id: `FEAT-${101 + idx}`,
          title: `Address ${cl.cluster_name}`,
          cluster: cl.cluster_name,
          score:
            cl.priority === "High"
              ? 92 - idx * 3
              : cl.priority === "Medium"
              ? 78 - idx * 3
              : 62,
          impact: cl.priority,
          effort: cl.count > 3 ? "Medium" : "Low",
          userStory: `As a customer experiencing ${cl.cluster_name}, I want this resolved so that ${
            cl.items[0]?.aspect || "the product"
          } works reliably.`,
          acceptanceCriteria: cl.items
            .slice(0, 2)
            .map((it) => `Resolve reported feedback: "${it.text}"`),
          approved: cl.priority === "High",
        }));

  const analysis: AnalysisResultPayload = {
    batch_id: detail.id,
    source_name: detail.source_name,
    model_used: detail.model_used,
    summary: {
      total: detail.total,
      positive: detail.positive,
      negative: detail.negative,
      neutral: detail.neutral,
      positive_pct: posPct,
      negative_pct: negPct,
      neutral_pct: neuPct,
    },
    aspects,
    clusters,
    insights,
    recommendations,
    trends: {
      has_timestamps: false,
      series: [],
    },
    items: mappedItems,
    data_quality: {
      total_uploaded: detail.total,
      processed: detail.total,
      duplicates: 0,
      invalid_or_empty: 0,
      processing_time_ms: 0,
      model_used: detail.model_used,
    },
  };

  return { analysis, features };
}

export default function HistoryPage() {
  const router = useRouter();
  const { user } = useAuth();
  const [batches, setBatches] = useState<BatchSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const [searchQuery, setSearchQuery] = useState("");
  const [sourceFilter, setSourceFilter] = useState<"all" | "file" | "text">(
    "all"
  );
  const [outcomeFilter, setOutcomeFilter] = useState<
    "all" | SentimentOutcome
  >("all");
  const [sortBy, setSortBy] = useState<"newest" | "oldest" | "records">(
    "newest"
  );

  const [selectedDetail, setSelectedDetail] = useState<BatchDetail | null>(
    null
  );
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState<string | null>(null);

  const fetchBatches = useCallback(
    async (isRefresh = false) => {
      if (!user?.email) {
        setBatches([]);
        setSelectedDetail(null);
        setLoading(false);
        setRefreshing(false);
        return;
      }
      if (isRefresh) setRefreshing(true);
      else setLoading(true);
      try {
        const emailParam = user?.email
          ? `?user_email=${encodeURIComponent(user.email)}`
          : "";
        const res = await authFetch(`${API_URL}/api/feedback/batches${emailParam}`);
        if (res.ok) {
          const data = await res.json();
          setBatches(Array.isArray(data) ? data : []);
        }
      } catch {
        // backend may not be running yet
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [user?.email]
  );

  useEffect(() => {
    fetchBatches();
  }, [fetchBatches]);

  const handleViewFullReport = useCallback(async (batchId: number) => {
    setDetailLoading(true);
    setDetailError(null);
    try {
      const res = await authFetch(`${API_URL}/api/feedback/batches/${batchId}`);
      if (res.ok) {
        const data: BatchDetail = await res.json();
        setSelectedDetail(data);
      } else {
        setDetailError(
          `Could not load report #${batchId} (HTTP ${res.status}). Make sure the backend server is running.`
        );
      }
    } catch {
      setDetailError(
        "Unable to reach the backend server to load the full report."
      );
    } finally {
      setDetailLoading(false);
    }
  }, []);

  useEffect(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      const batchParam = params.get("batchId");
      if (batchParam && !Number.isNaN(Number(batchParam))) {
        handleViewFullReport(Number(batchParam));
      }
    } catch {
      // ignore
    }
  }, [handleViewFullReport]);

  const summaryStats = useMemo(() => {
    let fileCount = 0;
    let textCount = 0;
    let posDom = 0;
    let mixedDom = 0;
    let negDom = 0;

    batches.forEach((b) => {
      if (isFileUpload(b.source_name)) fileCount += 1;
      else textCount += 1;
      const out = getBatchOutcome(b);
      if (out === "positive") posDom += 1;
      else if (out === "negative") negDom += 1;
      else mixedDom += 1;
    });

    return {
      total: batches.length,
      fileCount,
      textCount,
      posDom,
      mixedDom,
      negDom,
    };
  }, [batches]);

  const filteredBatches = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = batches.filter((b) => {
      const matchesSearch =
        !q ||
        b.source_name.toLowerCase().includes(q) ||
        String(b.id).includes(q);
      if (!matchesSearch) return false;

      if (sourceFilter === "file" && !isFileUpload(b.source_name)) return false;
      if (sourceFilter === "text" && isFileUpload(b.source_name)) return false;

      const out = getBatchOutcome(b);
      if (outcomeFilter !== "all" && out !== outcomeFilter) return false;

      return true;
    });

    return list.sort((a, b) => {
      if (sortBy === "oldest") {
        return (
          new Date(a.created_at).getTime() - new Date(b.created_at).getTime()
        );
      }
      if (sortBy === "records") {
        return b.total - a.total;
      }
      return (
        new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
      );
    });
  }, [batches, searchQuery, sourceFilter, outcomeFilter, sortBy]);

  const reconstructedReport = useMemo(() => {
    if (!selectedDetail) return null;
    return buildAnalysisFromBatch(selectedDetail);
  }, [selectedDetail]);

  if (reconstructedReport) {
    return (
      <FinalStrategyReport
        analysis={reconstructedReport.analysis}
        features={reconstructedReport.features}
        agentTrace={[]}
        plannerModel={selectedDetail?.model_used || null}
        ragFindings={[]}
        evalResult={null}
        evalRunning={false}
        benchResult={[]}
        benchRunning={false}
        onRunValidation={() => {}}
        onRunModelComparison={() => {}}
        onUpdateFeatureText={() => {}}
        onBackToPlanner={() => {
          setSelectedDetail(null);
          router.replace("/history");
        }}
        backButtonLabel="Back to History & Reports"
        onStartNewAnalysis={() => router.push("/feedback-hub")}
      />
    );
  }

  return (
    <div className="w-full max-w-6xl space-y-6">
      {/* Top Header */}
      <div className="flex flex-col gap-4 border-b border-slate-200/80 pb-4 dark:border-slate-800 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-medium tracking-tight text-slate-900 dark:text-slate-100">
            History &amp; Reports
          </h1>
          <p className="mt-1 max-w-2xl text-xs text-slate-500 dark:text-slate-400 sm:text-sm">
            Archived feedback analyses, sentiment distributions, and saved
            strategy reports
          </p>
        </div>

        <button
          type="button"
          onClick={() => fetchBatches(true)}
          disabled={refreshing}
          className="inline-flex items-center gap-1.5 self-start rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
        >
          <RefreshCw
            className={`h-3.5 w-3.5 ${refreshing ? "animate-spin" : ""}`}
          />
          Refresh
        </button>
      </div>

      {/* 4 Summary KPI Cards */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200/80 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <p className="text-xs font-normal text-slate-500">All completed</p>
          <p className="mt-2 text-2xl font-medium tabular-nums text-slate-900 dark:text-slate-100">
            {summaryStats.total}
          </p>
          <p className="mt-1 text-xs text-slate-400">
            {summaryStats.fileCount} files · {summaryStats.textCount} text
          </p>
        </div>

        <div className="rounded-xl border border-slate-200/80 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <p className="text-xs font-normal text-slate-500">Positive dominant</p>
          <p className="mt-2 text-2xl font-medium tabular-nums text-emerald-600">
            {summaryStats.posDom}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200/80 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <p className="text-xs font-normal text-slate-500">Mixed / neutral</p>
          <p className="mt-2 text-2xl font-medium tabular-nums text-amber-600">
            {summaryStats.mixedDom}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200/80 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <p className="text-xs font-normal text-slate-500">Negative dominant</p>
          <p className="mt-2 text-2xl font-medium tabular-nums text-rose-600">
            {summaryStats.negDom}
          </p>
        </div>
      </div>

      {/* Filter & Search Bar */}
      <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-slate-200/80 bg-white p-3.5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <div className="relative min-w-[220px] flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search"
            className="w-full rounded-xl border border-slate-200 bg-slate-50/70 py-2 pl-9 pr-3 text-xs text-slate-800 placeholder:text-slate-400 focus:border-blue-400 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2.5 text-xs">
          <label className="flex items-center gap-1.5 text-slate-500">
            <span>Source:</span>
            <select
              value={sourceFilter}
              onChange={(e) =>
                setSourceFilter(e.target.value as "all" | "file" | "text")
              }
              className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 font-semibold text-slate-700 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            >
              <option value="all">All Sources</option>
              <option value="file">File Upload</option>
              <option value="text">Direct Text</option>
            </select>
          </label>

          <label className="flex items-center gap-1.5 text-slate-500">
            <span>Outcome:</span>
            <select
              value={outcomeFilter}
              onChange={(e) =>
                setOutcomeFilter(e.target.value as "all" | SentimentOutcome)
              }
              className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 font-semibold text-slate-700 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            >
              <option value="all">All Completed</option>
              <option value="positive">Positive Dominant</option>
              <option value="mixed">Mixed / Neutral</option>
              <option value="negative">Negative Dominant</option>
            </select>
          </label>

          <label className="flex items-center gap-1.5 text-slate-500">
            <span>Sort:</span>
            <select
              value={sortBy}
              onChange={(e) =>
                setSortBy(e.target.value as "newest" | "oldest" | "records")
              }
              className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 font-semibold text-slate-700 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            >
              <option value="newest">Newest First</option>
              <option value="oldest">Oldest First</option>
              <option value="records">Most Records</option>
            </select>
          </label>
        </div>
      </div>

      {/* Detail Error Notice */}
      {detailError && (
        <div className="flex items-center justify-between gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-semibold text-rose-700 dark:border-rose-900 dark:bg-rose-950/50 dark:text-rose-300">
          <span>{detailError}</span>
          <button
            type="button"
            onClick={() => setDetailError(null)}
            className="text-rose-500 hover:text-rose-700"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Cards Grid */}
      {loading ? (
        <div className="rounded-2xl border border-slate-200/80 bg-white p-12 text-center text-xs text-slate-500 dark:border-slate-800 dark:bg-slate-900">
          Loading saved analyses from NeonDB...
        </div>
      ) : filteredBatches.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-slate-200/80 bg-white px-6 py-16 text-center shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400">
            <FileText className="h-6 w-6" />
          </div>
          <h2 className="text-base font-semibold text-slate-800 dark:text-slate-200">
            No matching reports found
          </h2>
          <p className="mt-1 max-w-sm text-sm text-slate-500 dark:text-slate-400">
            {batches.length === 0
              ? "Complete a feedback analysis in Feedback Hub to save and view your reports here."
              : "Try adjusting your search query or filters."}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {filteredBatches.map((b) => {
            const fileMode = isFileUpload(b.source_name);
            const outcome = getBatchOutcome(b);
            const posPct = b.total > 0 ? Math.round((b.positive / b.total) * 100) : 0;

            return (
              <div
                key={b.id}
                className="flex flex-col justify-between rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs transition hover:border-blue-200 hover:shadow-md dark:border-slate-800 dark:bg-slate-900"
              >
                <div className="space-y-3">
                  <div className="space-y-2">
                    <span
                      className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide ${
                        fileMode
                          ? "bg-blue-50 text-blue-600 dark:bg-blue-950/60 dark:text-blue-300"
                          : "bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300"
                      }`}
                    >
                      {fileMode ? (
                        <UploadCloud className="h-3 w-3" />
                      ) : (
                        <PenLine className="h-3 w-3" />
                      )}
                      {fileMode ? "File Upload (Dataset)" : "Direct Text (Write)"}
                    </span>

                    <div>
                      {outcome === "positive" ? (
                        <span className="inline-flex items-center gap-1 rounded-md bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300">
                          <CheckCircle2 className="h-3 w-3" />
                          Positive Dominant
                        </span>
                      ) : outcome === "negative" ? (
                        <span className="inline-flex items-center gap-1 rounded-md bg-rose-50 px-2.5 py-1 text-[11px] font-semibold text-rose-700 dark:bg-rose-950/50 dark:text-rose-300">
                          <AlertTriangle className="h-3 w-3" />
                          Negative Dominant
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded-md bg-amber-50 px-2.5 py-1 text-[11px] font-semibold text-amber-700 dark:bg-amber-950/50 dark:text-amber-300">
                          <MinusCircle className="h-3 w-3" />
                          Mixed Sentiment
                        </span>
                      )}
                    </div>
                  </div>

                  <h2 className="truncate text-base font-bold text-slate-900 dark:text-slate-100">
                    {b.source_name}
                  </h2>

                  <div className="space-y-1.5 rounded-xl bg-slate-50/90 p-2.5 dark:bg-slate-800/50">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="inline-flex items-center gap-1.5">
                        <span className="rounded bg-blue-100 px-1.5 py-0.5 text-[10px] font-bold uppercase text-blue-700 dark:bg-blue-950 dark:text-blue-300">
                          Positive
                        </span>
                        <span className="font-semibold text-slate-800 dark:text-slate-200">
                          {b.positive} feedback items
                        </span>
                      </span>
                      <span className="rounded bg-white px-2 py-0.5 text-[10px] font-semibold text-slate-500 shadow-2xs dark:bg-slate-900 dark:text-slate-300">
                        {posPct}%
                      </span>
                    </div>

                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="inline-flex items-center gap-1.5">
                        <span className="rounded bg-emerald-100 px-1.5 py-0.5 text-[10px] font-bold uppercase text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300">
                          Negative
                        </span>
                        <span className="font-semibold text-slate-800 dark:text-slate-200">
                          {b.negative} complaints
                        </span>
                      </span>
                      <span className="rounded bg-white px-2 py-0.5 text-[10px] font-semibold text-slate-500 shadow-2xs dark:bg-slate-900 dark:text-slate-300">
                        #{b.id}
                      </span>
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-2 border-t border-slate-100 pt-3 text-left dark:border-slate-800">
                    <div>
                      <p className="text-[10px] font-bold uppercase tracking-wide text-slate-400">
                        Records
                      </p>
                      <p className="mt-0.5 text-xs font-bold text-slate-900 dark:text-slate-100">
                        {b.total} items
                      </p>
                    </div>
                    <div>
                      <p className="text-[10px] font-bold uppercase tracking-wide text-slate-400">
                        Neutral
                      </p>
                      <p className="mt-0.5 text-xs font-bold text-slate-900 dark:text-slate-100">
                        {b.neutral} items
                      </p>
                    </div>
                    <div>
                      <p className="text-[10px] font-bold uppercase tracking-wide text-slate-400">
                        Positivity
                      </p>
                      <p className="mt-0.5 text-xs font-bold text-emerald-600">
                        {posPct}%
                      </p>
                    </div>
                  </div>
                </div>

                <div className="mt-4 flex items-center justify-between gap-2 border-t border-slate-100 pt-3 dark:border-slate-800">
                  <span className="inline-flex items-center gap-1 text-[11px] text-slate-400">
                    <Clock className="h-3 w-3" />
                    {formatShortDate(b.created_at)}
                  </span>

                  <button
                    type="button"
                    onClick={() => handleViewFullReport(b.id)}
                    className="inline-flex items-center gap-1 rounded-lg bg-blue-600 px-3 py-1.5 text-[11px] font-bold text-white transition hover:bg-blue-700"
                  >
                    View Full Report
                    <ChevronRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Loading Indicator for Full Report */}
      {detailLoading && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40">
          <div className="flex items-center gap-2 rounded-xl bg-white px-5 py-3 text-xs font-semibold text-slate-700 shadow-lg">
            <Loader2 className="h-4 w-4 animate-spin text-blue-600" />
            Loading full report...
          </div>
        </div>
      )}
    </div>
  );
}
