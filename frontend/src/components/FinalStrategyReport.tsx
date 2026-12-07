"use client";

import React, { useMemo, useState } from "react";
import Image from "next/image";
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
  FileDown,
  ArrowLeft,
  RotateCcw,
  ShieldCheck,
  CheckCircle2,
  Bot,
  FileText,
  TrendingUp,
  Layers,
  BookOpen,
  Map,
  Loader2,
  AlertCircle,
} from "lucide-react";
import { AnalysisResultPayload } from "@/components/AnalysisDashboard";
import { useSettings } from "@/context/SettingsContext";
import {
  AgentTraceStep,
  PriorityFeature,
} from "@/components/PlannerAssistantWorkspace";
import {
  buildExecutiveSummaryDetails,
  generateStrategyReportPdf,
  ReportBenchmarkEntry,
  ReportEvalResult,
  ReportRagEntry,
} from "@/lib/pdfReportGenerator";

export default function FinalStrategyReport({
  analysis,
  features,
  agentTrace,
  plannerModel,
  ragFindings,
  evalResult,
  evalRunning,
  benchResult,
  benchRunning,
  onRunValidation,
  onRunModelComparison,
  onUpdateFeatureText,
  onBackToPlanner,
  backButtonLabel = "Go Back to Product Planner",
  onStartNewAnalysis,
}: {
  analysis: AnalysisResultPayload;
  features: Array<PriorityFeature & { edited?: boolean }>;
  agentTrace: AgentTraceStep[];
  plannerModel: string | null;
  ragFindings: ReportRagEntry[];
  evalResult: ReportEvalResult | null;
  evalRunning: boolean;
  benchResult: ReportBenchmarkEntry[];
  benchRunning: boolean;
  onRunValidation: () => void;
  onRunModelComparison: () => void;
  onUpdateFeatureText: (
    id: string,
    field: "title" | "userStory",
    value: string
  ) => void;
  onBackToPlanner: () => void;
  backButtonLabel?: string;
  onStartNewAnalysis: () => void;
}) {
  const { settings } = useSettings();
  const [downloadingPdf, setDownloadingPdf] = useState(false);

  const reportId = useMemo(
    () => `RPT-${analysis.batch_id ?? "LOCAL"}`,
    [analysis.batch_id]
  );
  const generatedAt = useMemo(() => new Date().toLocaleString(), []);

  const approvedFeatures = features.filter((f) => f.approved);
  const notApprovedFeatures = features.filter((f) => !f.approved);
  const issueCount = analysis.items.filter(
    (i) => i.sentiment === "negative"
  ).length;
  const featureReqCount = analysis.items.filter((i) =>
    i.category.toLowerCase().includes("feature")
  ).length;

  const executiveSummary = useMemo(
    () =>
      buildExecutiveSummaryDetails({
        reportId,
        generatedAt,
        analysis,
        features,
        agentTrace,
        plannerModel,
        ragFindings,
        evalResult,
        benchResult,
      }),
    [
      reportId,
      generatedAt,
      analysis,
      features,
      agentTrace,
      plannerModel,
      ragFindings,
      evalResult,
      benchResult,
    ]
  );

  const donutData = [
    { name: "Positive", value: analysis.summary.positive, color: "#10b981" },
    { name: "Negative", value: analysis.summary.negative, color: "#ef4444" },
    { name: "Neutral", value: analysis.summary.neutral, color: "#64748b" },
  ];

  const handleDownloadPdf = async () => {
    setDownloadingPdf(true);
    try {
      await generateStrategyReportPdf({
        reportId,
        generatedAt,
        analysis,
        features,
        agentTrace,
        plannerModel,
        ragFindings,
        evalResult,
        benchResult,
      });
    } finally {
      setDownloadingPdf(false);
    }
  };

  const phase1 = approvedFeatures.filter((f) => f.score >= 85);
  const phase2 = approvedFeatures.filter((f) => f.score >= 70 && f.score < 85);
  const phase3 = approvedFeatures.filter((f) => f.score >= 55 && f.score < 70);
  const phase4 = features.filter((f) => !f.approved || f.score < 55);

  return (
    <div className="w-full space-y-6">
      {/* Top Bar with Go Back to Product Planner */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBackToPlanner}
          className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 shadow-2xs transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
        >
          <ArrowLeft className="h-4 w-4" />
          {backButtonLabel}
        </button>

        <button
          type="button"
          onClick={onStartNewAnalysis}
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-600 shadow-2xs transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          New Analysis
        </button>
      </div>

      {/* 2. REPORT HEADER */}
      <header className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3.5">
            <div className="relative h-11 w-11 shrink-0 overflow-hidden rounded-xl shadow-xs">
              <Image
                src="/logo.png"
                alt="InsightForge AI Logo"
                fill
                sizes="44px"
                className="object-contain"
              />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-xl font-medium tracking-tight text-slate-900 dark:text-slate-100">
                  Final Product Strategy Report
                </h1>
                <span className="inline-flex items-center gap-1 rounded-md bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
                  <CheckCircle2 className="h-3 w-3" />
                  Analysis Complete
                </span>
              </div>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                AI-Driven Customer Feedback & Product Intelligence
              </p>
              <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-slate-500 dark:text-slate-400">
                <span>
                  <strong>Report ID:</strong> {reportId}
                </span>
                <span>
                  <strong>Dataset:</strong> {analysis.source_name}
                </span>
                <span>
                  <strong>Generated:</strong> {generatedAt}
                </span>
              </div>
            </div>
          </div>

          <button
            type="button"
            disabled={downloadingPdf}
            onClick={handleDownloadPdf}
            className="inline-flex shrink-0 items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-xs font-medium text-white transition-colors hover:bg-blue-700 disabled:opacity-60"
          >
            {downloadingPdf ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <FileDown className="h-4 w-4" />
            )}
            {downloadingPdf ? "Generating PDF..." : "Download Final Report (PDF)"}
          </button>
        </div>
      </header>

      {/* 3. EXECUTIVE PRODUCT INTELLIGENCE SUMMARY */}
      <section className="rounded-xl border border-slate-200/80 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
        <div className="mb-2 flex items-center gap-2">
          <FileText className="h-4 w-4 text-slate-500" />
          <h2 className="text-sm font-medium text-slate-900 dark:text-slate-100">
            Executive Product Intelligence Summary
          </h2>
        </div>
        <p className="text-xs leading-relaxed text-slate-700 dark:text-slate-300 sm:text-sm">
          {executiveSummary.narrative}
        </p>

        <div className="mt-4 grid grid-cols-1 gap-4 border-t border-slate-100 pt-4 dark:border-slate-800 md:grid-cols-3">
          <div className="rounded-lg border border-emerald-200/70 bg-emerald-50/40 p-3.5 dark:border-emerald-900/50 dark:bg-emerald-950/20">
            <h3 className="text-xs font-semibold text-emerald-800 dark:text-emerald-300">
              Key Product Strengths
            </h3>
            <ul className="mt-2 space-y-1.5 text-xs text-slate-700 dark:text-slate-300">
              {executiveSummary.strengths.map((item, idx) => (
                <li key={idx} className="leading-relaxed">
                  • {item}
                </li>
              ))}
            </ul>
          </div>

          <div className="rounded-lg border border-rose-200/70 bg-rose-50/40 p-3.5 dark:border-rose-900/50 dark:bg-rose-950/20">
            <h3 className="text-xs font-semibold text-rose-800 dark:text-rose-300">
              Areas of Improvement
            </h3>
            <ul className="mt-2 space-y-1.5 text-xs text-slate-700 dark:text-slate-300">
              {executiveSummary.areasOfImprovement.map((item, idx) => (
                <li key={idx} className="leading-relaxed">
                  • {item}
                </li>
              ))}
            </ul>
          </div>

          <div className="rounded-lg border border-blue-200/70 bg-blue-50/40 p-3.5 dark:border-blue-900/50 dark:bg-blue-950/20">
            <h3 className="text-xs font-semibold text-blue-800 dark:text-blue-300">
              Recommended Next Steps
            </h3>
            <ul className="mt-2 space-y-1.5 text-xs text-slate-700 dark:text-slate-300">
              {executiveSummary.nextSteps.map((item, idx) => (
                <li key={idx} className="leading-relaxed">
                  • {item}
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      {/* 4. EXECUTIVE KPI CARDS (8 CARDS) */}
      <section className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <KpiCard label="Total Feedback Analyzed" value={analysis.summary.total} />
        <KpiCard
          label="Positive Sentiment"
          value={`${analysis.summary.positive_pct}%`}
          sub={`${analysis.summary.positive} records`}
          accent="text-emerald-600"
        />
        <KpiCard
          label="Negative Sentiment"
          value={`${analysis.summary.negative_pct}%`}
          sub={`${analysis.summary.negative} records`}
          accent="text-red-600"
        />
        <KpiCard
          label="Neutral Sentiment"
          value={`${analysis.summary.neutral_pct}%`}
          sub={`${analysis.summary.neutral} records`}
        />
        <KpiCard label="Identified Product Issues" value={issueCount} accent="text-red-600" />
        <KpiCard label="Extracted Feature Requests" value={featureReqCount} accent="text-blue-600" />
        <KpiCard label="Generated Requirements" value={features.length} />
        <KpiCard
          label="Approved Requirements"
          value={approvedFeatures.length}
          accent="text-emerald-600"
        />
      </section>

      {/* 5. CUSTOMER FEEDBACK ANALYTICS */}
      <section className="space-y-5 rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
          Customer Feedback Analytics
        </h2>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* A. Sentiment Distribution */}
          <div className="rounded-xl border border-slate-100 bg-slate-50/60 p-4 dark:border-slate-800 dark:bg-slate-800/40 lg:col-span-5">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Sentiment Distribution
            </h3>
            <div className="h-44 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={donutData}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    innerRadius={44}
                    outerRadius={68}
                    paddingAngle={3}
                  >
                    {donutData.map((d) => (
                      <Cell key={d.name} fill={d.color} />
                    ))}
                  </Pie>
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
            </div>
            <div className="grid grid-cols-3 gap-2 text-center text-xs">
              <div>
                <p className="font-bold text-emerald-600">{analysis.summary.positive}</p>
                <p className="text-[10px] text-slate-400">Positive ({analysis.summary.positive_pct}%)</p>
              </div>
              <div>
                <p className="font-bold text-red-600">{analysis.summary.negative}</p>
                <p className="text-[10px] text-slate-400">Negative ({analysis.summary.negative_pct}%)</p>
              </div>
              <div>
                <p className="font-bold text-slate-600 dark:text-slate-300">{analysis.summary.neutral}</p>
                <p className="text-[10px] text-slate-400">Neutral ({analysis.summary.neutral_pct}%)</p>
              </div>
            </div>
          </div>

          {/* B. Aspect-Based Sentiment */}
          <div className="space-y-2.5 lg:col-span-7">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Aspect-Based Sentiment Analysis
            </h3>
            {analysis.aspects.map((a) => (
              <div
                key={a.aspect}
                className="rounded-xl border border-slate-100 bg-slate-50/60 p-3 text-xs dark:border-slate-800 dark:bg-slate-800/40"
              >
                <div className="flex items-center justify-between font-bold">
                  <span className="text-slate-900 dark:text-slate-100">{a.aspect}</span>
                  <span className="text-blue-600 dark:text-blue-400">
                    +{a.positive} / -{a.negative} · Score {a.sentiment_score}/100
                  </span>
                </div>
                <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                  {a.explanation}
                </p>
              </div>
            ))}
          </div>
        </div>

        {/* C. Semantic Clusters & D. Insights & E. Trends & F. Recommendations */}
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <div className="space-y-2.5">
            <div className="flex items-center gap-1.5">
              <Layers className="h-4 w-4 text-blue-600" />
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Semantic Feedback Clusters ({analysis.clusters.length})
              </h3>
            </div>
            {analysis.clusters.map((c) => (
              <div
                key={c.cluster_name}
                className="rounded-xl border border-slate-100 bg-slate-50/60 p-3 text-xs dark:border-slate-800 dark:bg-slate-800/40"
              >
                <div className="flex items-center justify-between font-bold">
                  <span>{c.cluster_name}</span>
                  <span className="text-[11px] text-blue-600">
                    {c.count} ({c.percentage}%) · {c.priority}
                  </span>
                </div>
                <p className="mt-1 text-[11px] text-slate-500">
                  Keywords: {c.keywords.join(", ") || "N/A"} · Dominant: {c.dominant_sentiment}
                </p>
              </div>
            ))}
          </div>

          <div className="space-y-2.5">
            <div className="flex items-center gap-1.5">
              <TrendingUp className="h-4 w-4 text-blue-600" />
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Emerging Trends
              </h3>
            </div>
            {analysis.trends.has_timestamps ? (
              <div className="h-48 w-full rounded-xl border border-slate-100 p-2 dark:border-slate-800">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={analysis.trends.series}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis dataKey="date" tick={{ fontSize: 10 }} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 10 }} />
                    <Tooltip />
                    <Line type="monotone" dataKey="positive" stroke="#10b981" strokeWidth={2} />
                    <Line type="monotone" dataKey="negative" stroke="#ef4444" strokeWidth={2} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <div className="flex h-36 flex-col items-center justify-center rounded-xl border border-dashed border-slate-200 bg-slate-50/60 p-4 text-center text-xs text-slate-500 dark:border-slate-700 dark:bg-slate-800/40">
                <AlertCircle className="mb-1.5 h-5 w-5 text-slate-400" />
                Historical trend data not available (uploaded dataset has no timestamps).
              </div>
            )}
          </div>
        </div>
      </section>

      {/* 6. KNOWLEDGE ASSISTANT & RAG FINDINGS */}
      <section className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <div className="mb-3 flex items-center gap-2">
          <BookOpen className="h-4 w-4 text-blue-600" />
          <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
            Knowledge Assistant & RAG Findings
          </h2>
        </div>
        {ragFindings.length === 0 ? (
          <p className="text-xs text-slate-500 dark:text-slate-400">
            No Knowledge Assistant queries were run in this session.
          </p>
        ) : (
          <div className="space-y-3">
            {ragFindings.map((rf, idx) => (
              <div
                key={idx}
                className="rounded-xl border border-slate-100 bg-slate-50/60 p-4 text-xs dark:border-slate-800 dark:bg-slate-800/40"
              >
                <p className="font-bold text-blue-600 dark:text-blue-400">
                  Q: {rf.question}
                </p>
                <p className="mt-1 whitespace-pre-line text-slate-700 dark:text-slate-300">
                  {rf.answer}
                </p>
                {rf.citations.length > 0 && (
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {rf.citations.map((c) => (
                      <span
                        key={c.id}
                        className="rounded-md bg-white px-2 py-0.5 text-[10px] font-semibold text-slate-600 shadow-2xs dark:bg-slate-900 dark:text-slate-300"
                      >
                        [{c.id}] {Math.round(c.score * 100)}%
                      </span>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </section>

      {/* 7. AGENTIC PRODUCT PLANNING & EXECUTION SUMMARY */}
      <section className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <div className="mb-3 flex items-center gap-2">
          <Bot className="h-4 w-4 text-blue-600" />
          <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
            Agentic Product Planning & Execution Summary
          </h2>
        </div>
        {agentTrace.length === 0 ? (
          <p className="text-xs text-slate-500">Agent execution trace unavailable.</p>
        ) : (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {agentTrace.map((t) => (
              <div
                key={t.agent}
                className="rounded-xl border border-emerald-200/80 bg-emerald-50/40 p-3.5 dark:border-emerald-900 dark:bg-emerald-950/20"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-emerald-800 dark:text-emerald-300">
                    ✓ {t.agent}
                  </span>
                  <span className="text-[10px] text-slate-500">
                    {t.duration_ms < 1 ? "< 1 ms" : `${Math.round(t.duration_ms)} ms`}
                  </span>
                </div>
                <p className="mt-1.5 text-[11px] text-slate-600 dark:text-slate-300">
                  {t.summary}
                </p>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* 8. FEATURE PRIORITIZATION & 9. USER STORIES & ACCEPTANCE CRITERIA */}
      <section className="space-y-4 rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
          Feature Prioritization & User Stories ({features.length})
        </h2>

        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-[11px] font-semibold uppercase text-slate-400 dark:border-slate-800">
                <th className="py-2 pr-3">ID</th>
                <th className="py-2 pr-3">Feature</th>
                <th className="py-2 pr-3">Impact</th>
                <th className="py-2 pr-3">Effort</th>
                <th className="py-2 pr-3">Score</th>
                <th className="py-2">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {features.map((f) => (
                <tr key={f.id}>
                  <td className="py-2 pr-3 font-bold text-blue-600">{f.id}</td>
                  <td className="py-2 pr-3 font-semibold">{f.title}</td>
                  <td className="py-2 pr-3">{f.impact}</td>
                  <td className="py-2 pr-3">{f.effort}</td>
                  <td className="py-2 pr-3 font-bold">{f.score}</td>
                  <td className="py-2">
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                        f.approved
                          ? "bg-emerald-100 text-emerald-700"
                          : "bg-slate-100 text-slate-600"
                      }`}
                    >
                      {f.approved ? "Approved" : "Not Approved"}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="space-y-3 pt-2">
          {features.map((feat) => (
            <div
              key={feat.id}
              className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-800/50"
            >
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                  {feat.id}: {feat.title}
                </h3>

                <span
                  className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                    feat.approved
                      ? "bg-emerald-100 text-emerald-700"
                      : "bg-slate-200 text-slate-600"
                  }`}
                >
                  {feat.approved ? "Approved" : "Not Approved"}
                </span>
              </div>

              <p className="mt-1.5 text-xs text-slate-700 dark:text-slate-300">
                <strong>User Story:</strong> {feat.userStory}
              </p>

              <ol className="mt-2 list-decimal space-y-0.5 pl-5 text-[11px] text-slate-600 dark:text-slate-400">
                {feat.acceptanceCriteria.map((ac, i) => (
                  <li key={i}>{ac}</li>
                ))}
              </ol>
            </div>
          ))}
        </div>
      </section>

      {/* 10. FAITHFULNESS VALIDATION */}
      <section className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center gap-2">
          <ShieldCheck className="h-4 w-4 text-emerald-600" />
          <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
            Requirements Faithfulness & AI Validation
          </h2>
        </div>

        {approvedFeatures.length === 0 ? (
          <p className="mt-3 text-xs text-amber-700 dark:text-amber-300">
            Please approve at least one requirement in the Product Planner to
            generate the validation report.
          </p>
        ) : evalRunning ? (
          <div className="mt-3 flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300">
            <Loader2 className="h-3.5 w-3.5 animate-spin text-emerald-600" />
            <span>
              Automatically validating approved requirements against feedback
              evidence...
            </span>
          </div>
        ) : !evalResult ? (
          <p className="mt-3 text-xs text-slate-500">
            {settings.autoRagasCheck
              ? "Preparing validation report for your approved requirements..."
              : "Automatic faithfulness validation is disabled in Settings → Preferences."}
          </p>
        ) : (
          <div className="mt-3 space-y-2">
            <div className="flex gap-4 text-xs font-semibold">
              <span className="text-emerald-700">
                Overall Faithfulness: {evalResult.overall_faithfulness ?? "N/A"}%
              </span>
              <span className="text-slate-500">
                Flagged Claims: {evalResult.hallucinations_detected}
              </span>
            </div>
            {evalResult.results.map((r) => (
              <div
                key={r.id}
                className="flex items-center justify-between rounded-lg bg-slate-50 px-3 py-1.5 text-[11px] dark:bg-slate-800"
              >
                <span>
                  {r.id}: {r.faithfulness_score}%
                </span>
                <span
                  className={
                    r.status === "Supported"
                      ? "font-bold text-emerald-600"
                      : "font-bold text-amber-600"
                  }
                >
                  {r.status}
                </span>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* 11. APPROVAL SUMMARY & 12. AI-SUGGESTED ROADMAP */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <section className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <h2 className="mb-3 text-sm font-bold text-slate-900 dark:text-slate-100">
            Requirements Review & Approval Summary
          </h2>
          <div className="grid grid-cols-3 gap-2.5 text-center text-xs">
            <div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-800">
              <p className="text-base font-extrabold">{features.length}</p>
              <p className="text-[10px] text-slate-400">Total</p>
            </div>
            <div className="rounded-xl bg-emerald-50 p-3 dark:bg-emerald-950/40">
              <p className="text-base font-extrabold text-emerald-600">
                {approvedFeatures.length}
              </p>
              <p className="text-[10px] text-emerald-700">Approved</p>
            </div>
            <div className="rounded-xl bg-amber-50 p-3 dark:bg-amber-950/40">
              <p className="text-base font-extrabold text-amber-600">
                {notApprovedFeatures.length}
              </p>
              <p className="text-[10px] text-amber-700">Not Approved</p>
            </div>
          </div>
        </section>

        <section className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <div className="mb-2 flex items-center gap-2">
            <Map className="h-4 w-4 text-blue-600" />
            <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
              Final Product Roadmap (AI-Suggested)
            </h2>
          </div>
          <p className="mb-3 text-[11px] text-slate-500 dark:text-slate-400">
            Requirements are grouped into 4 delivery phases based on priority
            score and approval status:
          </p>
          <div className="space-y-2 text-xs text-slate-600 dark:text-slate-300">
            <div>
              <p>
                <strong>Phase 1 (Critical — Score 85+, Approved):</strong>{" "}
                {phase1.map((f) => f.id).join(", ") || "None"}
              </p>
              <p className="text-[11px] text-slate-400">
                Immediate fixes for severe customer pain points and blockers.
              </p>
            </div>
            <div>
              <p>
                <strong>Phase 2 (High-Priority — Score 70–84, Approved):</strong>{" "}
                {phase2.map((f) => f.id).join(", ") || "None"}
              </p>
              <p className="text-[11px] text-slate-400">
                Key product improvements targeted for the upcoming sprint.
              </p>
            </div>
            <div>
              <p>
                <strong>Phase 3 (Medium-Priority — Score 55–69, Approved):</strong>{" "}
                {phase3.map((f) => f.id).join(", ") || "None"}
              </p>
              <p className="text-[11px] text-slate-400">
                Moderate enhancements planned for later release cycles.
              </p>
            </div>
            <div>
              <p>
                <strong>Phase 4 (Future / Backlog — Score &lt; 55 or Not Approved):</strong>{" "}
                {phase4.map((f) => f.id).join(", ") || "None"}
              </p>
              <p className="text-[11px] text-slate-400">
                Lower-priority or not-yet-approved items kept in backlog for
                future consideration.
              </p>
            </div>
          </div>
        </section>
      </div>

      {/* Bottom Navigation */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBackToPlanner}
          className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Planner & Assistant
        </button>

        <button
          type="button"
          onClick={onStartNewAnalysis}
          className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
        >
          <RotateCcw className="h-4 w-4" />
          Start New Analysis
        </button>
      </div>
    </div>
  );
}

function KpiCard({
  label,
  value,
  sub,
  accent = "text-slate-900 dark:text-slate-100",
}: {
  label: string;
  value: string | number;
  sub?: string;
  accent?: string;
}) {
  return (
    <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
      <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
        {label}
      </p>
      <p className={`mt-1 text-xl font-extrabold ${accent}`}>{value}</p>
      {sub && <p className="text-[10.5px] text-slate-400">{sub}</p>}
    </div>
  );
}
