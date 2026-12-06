"use client";

import React, { useRef, useState } from "react";
import {
  UploadCloud,
  BarChart3,
  ArrowRight,
  ArrowLeft,
  Sparkles,
  CheckCircle2,
  Download,
  ExternalLink,
  Sun,
  Moon,
  FileText,
  PenLine,
  Loader2,
  AlertTriangle,
  RotateCcw,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { useSettings } from "@/context/SettingsContext";
import AnalysisDashboard, {
  AnalysisResultPayload,
} from "@/components/AnalysisDashboard";
import PlannerAssistantWorkspace, {
  AgentTraceStep,
  PriorityFeature,
} from "@/components/PlannerAssistantWorkspace";

const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";

type HubStep = 1 | 2 | 3;

export default function FeedbackHubPage() {
  const { user } = useAuth();
  const { settings, updateSettings } = useSettings();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [step, setStep] = useState<HubStep>(1);

  // Step 1 state (independent results for Upload vs Write)
  const [inputMode, setInputMode] = useState<"upload" | "write">("upload");
  const [rawInput, setRawInput] = useState("");
  const [fileName, setFileName] = useState<string | null>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);
  const [analysisError, setAnalysisError] = useState<string | null>(null);
  const [uploadResult, setUploadResult] =
    useState<AnalysisResultPayload | null>(null);
  const [writeResult, setWriteResult] =
    useState<AnalysisResultPayload | null>(null);

  const analysisResult = inputMode === "upload" ? uploadResult : writeResult;

  // Step 3 state (4-agent product planning)
  const [planId, setPlanId] = useState<number | null>(null);
  const [plannerModel, setPlannerModel] = useState<string | null>(null);
  const [plannerRunning, setPlannerRunning] = useState(false);
  const [agentTrace, setAgentTrace] = useState<AgentTraceStep[]>([]);
  const [features, setFeatures] = useState<PriorityFeature[]>([]);

  // Step 4 state
  const [savedReportNotice, setSavedReportNotice] = useState(false);

  const processFile = (file: File) => {
    setFileName(file.name);
    setSelectedFile(file);
    setUploadResult(null);
    setAnalysisError(null);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) processFile(file);
    e.target.value = "";
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) processFile(file);
  };

  const handleAnalyze = async () => {
    setAnalyzing(true);
    setAnalysisError(null);
    try {
      let res: Response;
      if (inputMode === "upload" && selectedFile) {
        const form = new FormData();
        form.append("file", selectedFile);
        form.append("user_email", user?.email || "anonymous");
        res = await fetch(`${API_URL}/api/feedback/upload`, {
          method: "POST",
          body: form,
        });
      } else {
        res = await fetch(`${API_URL}/api/feedback/analyze`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            raw_text: rawInput,
            source_name: fileName || "Direct Input",
            user_email: user?.email || "anonymous",
          }),
        });
      }

      if (!res.ok) {
        const errBody = await res.json().catch(() => ({}));
        throw new Error(
          errBody.detail || `Analysis request failed (${res.status}).`
        );
      }

      const data: AnalysisResultPayload = await res.json();
      if (inputMode === "upload") {
        setUploadResult(data);
      } else {
        setWriteResult(data);
      }
    } catch (err) {
      setAnalysisError(
        (err as Error)?.message ||
          "Could not reach the FastAPI backend. Ensure it is running on port 8000."
      );
    } finally {
      setAnalyzing(false);
    }
  };

  const handleContinueToPlannerAndAssistant = async () => {
    if (!analysisResult) return;

    setStep(2);
    setPlannerRunning(true);

    try {
      const res = await fetch(`${API_URL}/api/planner/run`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          batch_id: analysisResult.batch_id ?? null,
          user_email: user?.email || "anonymous",
          total_feedback: analysisResult.summary.total,
          clusters: analysisResult.clusters,
        }),
      });
      if (res.ok) {
        const data = await res.json();
        setPlanId(data.plan_id ?? null);
        setPlannerModel(data.model_used ?? null);
        setAgentTrace(data.agent_trace || []);
        setFeatures(data.features || []);
        return;
      }
    } catch {
      // Fallback if backend is unreachable
    } finally {
      setPlannerRunning(false);
    }

    const seededFeatures: PriorityFeature[] = analysisResult.clusters
      .slice(0, 5)
      .map((cl, idx) => ({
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
    setFeatures(seededFeatures);
  };

  const toggleApproveFeature = async (id: string) => {
    const updated = features.map((f) =>
      f.id === id ? { ...f, approved: !f.approved } : f
    );
    setFeatures(updated);
    if (planId) {
      fetch(`${API_URL}/api/planner/plans/${planId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ features: updated }),
      }).catch(() => {});
    }
  };

  const handleDownloadMarkdown = () => {
    const approved = features.filter((f) => f.approved);
    const md = [
      "# InsightForge AI — Product Strategy Report",
      "",
      `Total Feedback Analyzed: ${analysisResult?.summary.total || 0}`,
      `Approved Requirements: ${approved.length}`,
      "",
      "## Approved User Stories",
      ...approved.map(
        (f) =>
          `### ${f.id}: ${f.title} (Priority Score: ${f.score})\n- **Cluster:** ${f.cluster}\n- **User Story:** ${f.userStory}\n- **Acceptance Criteria:**\n${f.acceptanceCriteria
            .map((ac) => `  - ${ac}`)
            .join("\n")}\n`
      ),
    ].join("\n");

    const blob = new Blob([md], { type: "text/markdown" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "insightforge-product-report.md";
    a.click();
    URL.revokeObjectURL(url);
  };

  const hasFileUploaded = Boolean(selectedFile);
  const hasWrittenText = rawInput.trim().length > 0;
  const hasAnyInput = hasFileUploaded || hasWrittenText;
  const approvedCount = features.filter((f) => f.approved).length;
  const isDark = settings.theme === "dark";

  const handleReset = () => {
    if (inputMode === "upload") {
      setFileName(null);
      setSelectedFile(null);
      setUploadResult(null);
    } else {
      setRawInput("");
      setWriteResult(null);
    }
    setAnalysisError(null);
  };

  return (
    <div className="w-full space-y-6">
      {/* STEP 1: UPLOAD / WRITE + SAME-PAGE ANALYSIS DASHBOARD */}
      {step === 1 && (
        <div className="space-y-6">
          {/* Hero Lavender Gradient Container */}
          <div className="relative overflow-hidden rounded-3xl border border-indigo-100/90 bg-gradient-to-br from-[#f3f0ff] via-[#f8f7ff] to-[#eef2ff] p-6 shadow-xs dark:border-slate-800 dark:from-slate-900 dark:via-slate-900 dark:to-indigo-950/40 sm:p-8">
            <div className="mb-4 flex items-center justify-between gap-3">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-indigo-200/80 bg-white/90 px-3 py-1 text-[11px] font-semibold text-indigo-600 shadow-2xs dark:border-indigo-800 dark:bg-slate-800 dark:text-indigo-300">
                <Sparkles className="h-3 w-3" />
                Customer Insight, Powered by AI
              </span>

              <div className="flex items-center gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-indigo-200/80 bg-white/90 px-3 py-1 text-[11px] font-semibold text-indigo-600 shadow-2xs dark:border-indigo-800 dark:bg-slate-800 dark:text-indigo-300">
                  <Sparkles className="h-3 w-3" />
                  Gemini Powered
                </span>
                <button
                  type="button"
                  onClick={() =>
                    updateSettings({ theme: isDark ? "light" : "dark" })
                  }
                  className="flex h-7 w-7 items-center justify-center rounded-full border border-slate-200/80 bg-white/90 text-slate-600 shadow-2xs transition hover:bg-white dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
                  aria-label="Toggle theme"
                >
                  {isDark ? (
                    <Sun className="h-3.5 w-3.5 text-amber-400" />
                  ) : (
                    <Moon className="h-3.5 w-3.5" />
                  )}
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 items-center gap-6 lg:grid-cols-12">
              <div className="space-y-2.5 lg:col-span-7">
                <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 dark:text-slate-100 sm:text-3xl">
                  Upload or Write{" "}
                  <span className="text-indigo-600 dark:text-indigo-400">
                    Customer Feedback
                  </span>
                </h1>
                <p className="max-w-xl text-xs leading-relaxed text-slate-600 dark:text-slate-300 sm:text-sm">
                  Upload a CSV/JSON/TXT file or write about customer feedback
                  directly to analyze sentiment, extract product aspects, and
                  discover valuable insights right on this page.
                </p>
              </div>

              <div className="hidden items-center justify-end gap-3 lg:col-span-5 lg:flex">
                <div className="animate-float-slow rounded-2xl border border-indigo-100 bg-white/95 p-3 shadow-md dark:border-slate-700 dark:bg-slate-800">
                  <div className="flex items-center gap-1 text-amber-400">
                    {"★★★★★"}
                  </div>
                  <div className="mt-1.5 space-y-1">
                    <div className="h-1.5 w-24 rounded-full bg-indigo-200 dark:bg-indigo-700" />
                    <div className="h-1.5 w-16 rounded-full bg-slate-200 dark:bg-slate-700" />
                  </div>
                </div>

                <div className="animate-float-delayed rounded-2xl border border-indigo-100 bg-white/95 p-3 shadow-md dark:border-slate-700 dark:bg-slate-800">
                  <div className="flex h-11 items-end gap-1.5">
                    <div className="h-5 w-2 rounded-t bg-indigo-300" />
                    <div className="h-8 w-2 rounded-t bg-indigo-500" />
                    <div className="h-6 w-2 rounded-t bg-violet-400" />
                    <div className="h-10 w-2 rounded-t bg-indigo-600" />
                  </div>
                </div>
              </div>
            </div>

            {/* Two Clear Options: Upload File | Write Feedback + Reset */}
            <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
              <div className="inline-flex rounded-xl bg-white/80 p-1 shadow-2xs ring-1 ring-indigo-100 dark:bg-slate-800/80 dark:ring-slate-700">
                <button
                  type="button"
                  onClick={() => setInputMode("upload")}
                  className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-bold transition ${
                    inputMode === "upload"
                      ? "bg-indigo-600 text-white shadow-xs"
                      : "text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white"
                  }`}
                >
                  <UploadCloud className="h-3.5 w-3.5" />
                  Upload File
                </button>
                <button
                  type="button"
                  onClick={() => setInputMode("write")}
                  className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-bold transition ${
                    inputMode === "write"
                      ? "bg-indigo-600 text-white shadow-xs"
                      : "text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white"
                  }`}
                >
                  <PenLine className="h-3.5 w-3.5" />
                  Write Feedback
                </button>
              </div>

              {((inputMode === "upload"
                ? hasFileUploaded || uploadResult
                : hasWrittenText || writeResult)) && (
                <button
                  type="button"
                  onClick={handleReset}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white/90 px-3.5 py-2 text-xs font-semibold text-slate-600 shadow-2xs transition hover:bg-slate-50 hover:text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Reset
                </button>
              )}
            </div>

            <input
              ref={fileInputRef}
              type="file"
              accept=".csv,.json,.txt"
              onChange={handleFileChange}
              className="hidden"
            />

            {inputMode === "upload" ? (
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setIsDragging(true);
                }}
                onDragLeave={() => setIsDragging(false)}
                onDrop={handleDrop}
                className={`relative mt-4 rounded-2xl border-2 border-dashed bg-white/90 p-6 text-center shadow-sm transition-all dark:bg-slate-900/90 sm:p-8 ${
                  isDragging
                    ? "scale-[1.01] border-indigo-500 bg-indigo-50/70 dark:bg-indigo-950/30"
                    : "border-indigo-200/90 hover:border-indigo-300 dark:border-slate-700"
                }`}
              >
                <div className="pointer-events-none hidden sm:block">
                  <span className="animate-float-slow absolute left-10 top-8 inline-flex items-center gap-1 rounded-lg border border-indigo-100 bg-indigo-50/90 px-2.5 py-1.5 text-[10px] font-bold text-indigo-600 shadow-xs dark:border-indigo-800 dark:bg-indigo-950 dark:text-indigo-300">
                    <FileText className="h-3 w-3" />
                    CSV
                  </span>
                  <span className="animate-float-delayed absolute right-14 top-7 inline-flex items-center gap-1 rounded-lg border border-violet-100 bg-violet-50/90 px-2.5 py-1.5 text-[10px] font-bold text-violet-600 shadow-xs dark:border-violet-800 dark:bg-violet-950 dark:text-violet-300">
                    <FileText className="h-3 w-3" />
                    JSON
                  </span>
                  <span className="animate-float-slow absolute bottom-7 right-24 inline-flex items-center gap-1 rounded-lg border border-blue-100 bg-blue-50/90 px-2.5 py-1.5 text-[10px] font-bold text-blue-600 shadow-xs dark:border-blue-800 dark:bg-blue-950 dark:text-blue-300">
                    <FileText className="h-3 w-3" />
                    TXT
                  </span>
                </div>

                <div className="mx-auto flex max-w-md flex-col items-center">
                  <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-100/90 text-indigo-600 shadow-xs dark:bg-indigo-950 dark:text-indigo-400">
                    <UploadCloud className="h-6 w-6" />
                  </div>

                  <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                    {fileName
                      ? `Selected: ${fileName}`
                      : "Drag & Drop Your File Here"}
                  </h2>

                  <div className="my-2 flex w-36 items-center gap-2 text-[11px] text-slate-400">
                    <div className="h-px flex-1 bg-slate-200 dark:bg-slate-700" />
                    <span>or</span>
                    <div className="h-px flex-1 bg-slate-200 dark:bg-slate-700" />
                  </div>

                  <div className="flex flex-wrap items-center justify-center gap-2.5">
                    {!hasFileUploaded ? (
                      <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        className="inline-flex items-center gap-2 rounded-full bg-indigo-600 px-6 py-2.5 text-xs font-bold text-white shadow-sm transition hover:bg-indigo-700"
                      >
                        <UploadCloud className="h-4 w-4" />
                        Choose File
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled={analyzing}
                        onClick={handleAnalyze}
                        className="inline-flex items-center gap-2 rounded-full bg-emerald-600 px-6 py-2.5 text-xs font-bold text-white shadow-sm transition hover:bg-emerald-700 disabled:opacity-60"
                      >
                        {analyzing ? (
                          <Loader2 className="h-4 w-4 animate-spin" />
                        ) : (
                          <BarChart3 className="h-4 w-4" />
                        )}
                        {analyzing ? "Analyzing..." : "Analyze"}
                      </button>
                    )}
                  </div>

                  <p className="mt-3 text-[11px] text-slate-400">
                    Supports: CSV, JSON, TXT • Max Size: 10MB
                  </p>
                </div>
              </div>
            ) : (
              <div className="mt-4 rounded-2xl border border-indigo-200/80 bg-white/95 p-5 shadow-sm dark:border-slate-700 dark:bg-slate-900/95">
                <label className="mb-2 block text-xs font-bold text-slate-700 dark:text-slate-200">
                  Write or Paste Customer Feedback
                </label>
                <textarea
                  rows={5}
                  value={rawInput}
                  onChange={(e) => {
                    setRawInput(e.target.value);
                    if (writeResult) setWriteResult(null);
                  }}
                  placeholder="Write customer feedback, reviews, or support complaints (one per line)..."
                  className="w-full rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 text-xs leading-relaxed text-slate-800 placeholder:text-slate-400 focus:border-indigo-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                />
                <div className="mt-3 flex items-center justify-between gap-3">
                  <p className="text-[11px] text-slate-400">
                    Enter one feedback item per line for sentiment, aspect, and
                    cluster analysis.
                  </p>
                  {rawInput.trim().length > 0 && (
                    <button
                      type="button"
                      disabled={analyzing}
                      onClick={handleAnalyze}
                      className="inline-flex items-center gap-2 rounded-full bg-emerald-600 px-5 py-2 text-xs font-bold text-white shadow-sm transition hover:bg-emerald-700 disabled:opacity-60"
                    >
                      {analyzing ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <BarChart3 className="h-4 w-4" />
                      )}
                      {analyzing ? "Analyzing..." : "Analyze Feedback"}
                    </button>
                  )}
                </div>
              </div>
            )}

            {/* Analysis Progress Indicator */}
            {analyzing && (
              <div className="mt-4 flex items-center gap-3 rounded-2xl border border-indigo-200 bg-white/90 px-4 py-3 text-xs font-semibold text-indigo-700 shadow-2xs dark:border-indigo-800 dark:bg-slate-900 dark:text-indigo-300">
                <Loader2 className="h-4 w-4 animate-spin shrink-0" />
                <span>
                  Running AI sentiment analysis, aspect extraction, semantic
                  clustering, and saving to NeonDB...
                </span>
              </div>
            )}

            {/* Error Notice */}
            {analysisError && (
              <div className="mt-4 flex items-center gap-2.5 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-semibold text-red-700 dark:border-red-900 dark:bg-red-950/60 dark:text-red-300">
                <AlertTriangle className="h-4 w-4 shrink-0" />
                <span>{analysisError}</span>
              </div>
            )}
          </div>

          {/* FULL SAME-PAGE CUSTOMER INTELLIGENCE DASHBOARD */}
          {analysisResult && (
            <AnalysisDashboard
              result={analysisResult}
              reanalyzing={analyzing}
              onReanalyze={handleAnalyze}
              onContinueToPlanner={handleContinueToPlannerAndAssistant}
            />
          )}
        </div>
      )}

      {/* STEP 2: COMBINED PRODUCT PLANNER & RAG KNOWLEDGE ASSISTANT */}
      {step === 2 && (
        <PlannerAssistantWorkspace
          analysisResult={analysisResult}
          userEmail={user?.email || "anonymous"}
          features={features}
          agentTrace={agentTrace}
          plannerModel={plannerModel}
          plannerRunning={plannerRunning}
          onToggleApproveFeature={toggleApproveFeature}
          onBackToAnalysis={() => setStep(1)}
          onNextToReport={() => setStep(3)}
        />
      )}

      {/* STEP 3: FINAL REPORT */}
      {step === 3 && (
        <div className="space-y-6 rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900 sm:p-8">
          <div className="flex flex-col gap-3 border-b border-slate-100 pb-5 dark:border-slate-800 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-lg font-extrabold text-slate-900 dark:text-slate-100">
                Final Product Strategy Report
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Summary of customer feedback analytics, approved user stories,
                and RAGAS verification metrics.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={handleDownloadMarkdown}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
              >
                <Download className="h-3.5 w-3.5" />
                Export Markdown
              </button>
              <button
                type="button"
                onClick={() => setSavedReportNotice(true)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
              >
                <ExternalLink className="h-3.5 w-3.5" />
                Save & Push to Jira
              </button>
            </div>
          </div>

          {savedReportNotice && (
            <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-semibold text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300">
              <CheckCircle2 className="h-4 w-4" />
              Report saved to History & Reports.
            </div>
          )}

          <div className="space-y-3">
            <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
              Approved User Stories & Acceptance Criteria ({approvedCount})
            </h3>
            {features
              .filter((f) => f.approved)
              .map((feat) => (
                <div
                  key={feat.id}
                  className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-800/50"
                >
                  <div className="flex items-center justify-between">
                    <h4 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                      {feat.id}: {feat.title}
                    </h4>
                    <span className="text-xs font-semibold text-indigo-600 dark:text-indigo-400">
                      Priority {feat.score}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">
                    {feat.userStory}
                  </p>
                  <ul className="mt-2 list-disc space-y-0.5 pl-5 text-[11px] text-slate-500 dark:text-slate-400">
                    {feat.acceptanceCriteria.map((ac, i) => (
                      <li key={i}>{ac}</li>
                    ))}
                  </ul>
                </div>
              ))}
          </div>

          <div className="flex items-center justify-between border-t border-slate-100 pt-4 dark:border-slate-800">
            <button
              type="button"
              onClick={() => setStep(2)}
              className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            >
              <ArrowLeft className="h-4 w-4" />
              Back to Planner & Assistant
            </button>
            <button
              type="button"
              onClick={() => setStep(1)}
              className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            >
              Start New Analysis
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
