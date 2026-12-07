"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  UploadCloud,
  BarChart3,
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
import { authFetch } from "@/lib/apiClient";
import AnalysisDashboard, {
  AnalysisResultPayload,
} from "@/components/AnalysisDashboard";
import PlannerAssistantWorkspace, {
  AgentTraceStep,
  PriorityFeature,
} from "@/components/PlannerAssistantWorkspace";
import FinalStrategyReport from "@/components/FinalStrategyReport";
import { ReportRagEntry } from "@/lib/pdfReportGenerator";

const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";

type HubStep = 1 | 2 | 3;

export default function FeedbackHubPage() {
  const { user } = useAuth();
  const { settings, updateSettings, feedbackHubResetKey } = useSettings();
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

  // Step 3 state (4-agent product planning + RAG findings)
  const [planId, setPlanId] = useState<number | null>(null);
  const [plannerModel, setPlannerModel] = useState<string | null>(null);
  const [plannerRunning, setPlannerRunning] = useState(false);
  const [agentTrace, setAgentTrace] = useState<AgentTraceStep[]>([]);
  const [features, setFeatures] = useState<Array<PriorityFeature & { edited?: boolean }>>([]);
  const [ragFindings, setRagFindings] = useState<ReportRagEntry[]>([]);

  // Step 4 state (Final Report, Eval, LLM Benchmark)
  const [evalRunning, setEvalRunning] = useState(false);
  const [evalResult, setEvalResult] = useState<{
    overall_faithfulness: number | null;
    hallucinations_detected: number;
    results: Array<{
      id: string;
      title: string;
      faithfulness_score: number;
      evidence_count: number;
      status: string;
    }>;
  } | null>(null);
  const [benchRunning, setBenchRunning] = useState(false);
  const [benchResult, setBenchResult] = useState<
    Array<{
      provider: string;
      model: string;
      status: string;
      latency_ms: number | null;
      tokens_used: number | null;
      response_preview: string;
      error: string | null;
    }>
  >([]);

  const workspaceStorageKey = user?.uid
    ? `insightforge_workspace_state_v2_${user.uid}`
    : null;
  const reqDraftsStorageKey = user?.uid
    ? `insightforge_req_drafts_v2_${user.uid}`
    : null;

  // Reset and restore saved workspace state scoped strictly to the signed-in user
  useEffect(() => {
    try {
      localStorage.removeItem("insightforge_workspace_state_v1");
      localStorage.removeItem("insightforge_req_drafts_v1");
    } catch {
      // ignore
    }

    setStep(1);
    setInputMode("upload");
    setRawInput("");
    setFileName(null);
    setSelectedFile(null);
    setUploadResult(null);
    setWriteResult(null);
    setPlanId(null);
    setPlannerModel(null);
    setAgentTrace([]);
    setFeatures([]);
    setRagFindings([]);

    if (!workspaceStorageKey) return;

    if (!settings.rememberWorkspace) {
      try {
        localStorage.removeItem(workspaceStorageKey);
      } catch {
        // ignore
      }
      return;
    }
    try {
      const raw = localStorage.getItem(workspaceStorageKey);
      if (!raw) return;
      const saved = JSON.parse(raw);
      if (saved.step) setStep(saved.step);
      if (saved.inputMode) setInputMode(saved.inputMode);
      if (typeof saved.rawInput === "string") setRawInput(saved.rawInput);
      if (saved.fileName) setFileName(saved.fileName);
      if (saved.uploadResult) setUploadResult(saved.uploadResult);
      if (saved.writeResult) setWriteResult(saved.writeResult);
      if (saved.planId) setPlanId(saved.planId);
      if (saved.plannerModel) setPlannerModel(saved.plannerModel);
      if (Array.isArray(saved.agentTrace)) setAgentTrace(saved.agentTrace);
      if (Array.isArray(saved.features)) setFeatures(saved.features);
      if (Array.isArray(saved.ragFindings)) setRagFindings(saved.ragFindings);
    } catch {
      // ignore corrupted storage
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [workspaceStorageKey, settings.rememberWorkspace]);

  // Persist workspace state per user whenever Remember Workspace State is enabled
  useEffect(() => {
    if (!workspaceStorageKey) return;
    if (!settings.rememberWorkspace) {
      try {
        localStorage.removeItem(workspaceStorageKey);
      } catch {
        // ignore
      }
      return;
    }
    if (!uploadResult && !writeResult && !rawInput.trim()) return;
    try {
      localStorage.setItem(
        workspaceStorageKey,
        JSON.stringify({
          step,
          inputMode,
          rawInput,
          fileName,
          uploadResult,
          writeResult,
          planId,
          plannerModel,
          agentTrace,
          features,
          ragFindings,
        })
      );
    } catch {
      // ignore storage quota
    }
  }, [
    workspaceStorageKey,
    settings.rememberWorkspace,
    step,
    inputMode,
    rawInput,
    fileName,
    uploadResult,
    writeResult,
    planId,
    plannerModel,
    agentTrace,
    features,
    ragFindings,
  ]);

  useEffect(() => {
    if (feedbackHubResetKey === 0) return;
    try {
      if (workspaceStorageKey) {
        localStorage.removeItem(workspaceStorageKey);
      }
    } catch {
      // ignore
    }
    setStep(1);
    setInputMode("upload");
    setFileName(null);
    setSelectedFile(null);
    setUploadResult(null);
    setRawInput("");
    setWriteResult(null);
    setAnalysisError(null);
    setPlanId(null);
    setPlannerModel(null);
    setAgentTrace([]);
    setFeatures([]);
    setRagFindings([]);
    setEvalResult(null);
    setBenchResult([]);
  }, [feedbackHubResetKey]);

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
        res = await authFetch(`${API_URL}/api/feedback/upload`, {
          method: "POST",
          body: form,
        });
      } else {
        res = await authFetch(`${API_URL}/api/feedback/analyze`, {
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
      const res = await authFetch(`${API_URL}/api/planner/run`, {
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
    setEvalResult(null);
    if (settings.autoSaveDrafts) {
      if (reqDraftsStorageKey) {
        try {
          localStorage.setItem(
            reqDraftsStorageKey,
            JSON.stringify(updated)
          );
        } catch {
          // ignore
        }
      }
      if (planId) {
        authFetch(`${API_URL}/api/planner/plans/${planId}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ features: updated }),
        }).catch(() => {});
      }
    }
  };

  const handleRunEvaluation = async () => {
    const approved = features.filter((f) => f.approved);
    if (approved.length === 0) return;
    setEvalRunning(true);
    try {
      const res = await authFetch(`${API_URL}/api/evaluation/requirements`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          features: approved,
          feedback_texts: (analysisResult?.items || []).map((i) => i.text),
        }),
      });
      if (res.ok) setEvalResult(await res.json());
    } finally {
      setEvalRunning(false);
    }
  };

  const handleRunModelComparison = async () => {
    setBenchRunning(true);
    try {
      const sample = (analysisResult?.items || [])
        .slice(0, 3)
        .map((i) => i.text)
        .join(" | ");
      const res = await authFetch(`${API_URL}/api/evaluation/compare-models`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          prompt: sample
            ? `Summarize top customer pain points in 2 sentences: ${sample}`
            : "Summarize top customer pain points from feedback.",
        }),
      });
      if (res.ok) {
        const data = await res.json();
        setBenchResult(data.comparisons || []);
      }
    } finally {
      setBenchRunning(false);
    }
  };

  const handleUpdateFeatureText = (
    id: string,
    field: "title" | "userStory",
    value: string
  ) => {
    const updated = features.map((f) =>
      f.id === id ? { ...f, [field]: value, edited: true } : f
    );
    setFeatures(updated);
    if (planId) {
      authFetch(`${API_URL}/api/planner/plans/${planId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ features: updated }),
      }).catch(() => {});
    }
  };

  const hasFileUploaded = Boolean(selectedFile);
  const hasWrittenText = rawInput.trim().length > 0;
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
          {/* Clean Upload / Write Card */}
          <div className="rounded-xl border border-slate-200/80 bg-white p-6 dark:border-slate-800 dark:bg-slate-900 sm:p-7">
            <div className="mb-4 flex items-center justify-between gap-3">
              <div>
                <h1 className="text-xl font-medium tracking-tight text-slate-900 dark:text-slate-100">
                  Feedback Hub
                </h1>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 sm:text-sm">
                  Upload a CSV, JSON, TXT, or PDF file or write customer feedback
                  directly to analyze sentiment, aspects, and clusters
                </p>
              </div>

              <button
                type="button"
                onClick={() =>
                  updateSettings({ theme: isDark ? "light" : "dark" })
                }
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-500 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
                aria-label="Toggle theme"
              >
                {isDark ? (
                  <Sun className="h-4 w-4" />
                ) : (
                  <Moon className="h-4 w-4" />
                )}
              </button>
            </div>

            {/* Two Clear Options: Upload File | Write Feedback + Reset */}
            <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
              <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-1 dark:border-slate-700 dark:bg-slate-800">
                <button
                  type="button"
                  onClick={() => setInputMode("upload")}
                  className={`inline-flex items-center gap-2 rounded-md px-3.5 py-1.5 text-xs font-medium transition-colors ${
                    inputMode === "upload"
                      ? "bg-white text-slate-900 shadow-2xs dark:bg-slate-900 dark:text-white"
                      : "text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white"
                  }`}
                >
                  <UploadCloud className="h-3.5 w-3.5" />
                  Upload File
                </button>
                <button
                  type="button"
                  onClick={() => setInputMode("write")}
                  className={`inline-flex items-center gap-2 rounded-md px-3.5 py-1.5 text-xs font-medium transition-colors ${
                    inputMode === "write"
                      ? "bg-white text-slate-900 shadow-2xs dark:bg-slate-900 dark:text-white"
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
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-600 transition-colors hover:bg-slate-50 hover:text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Reset
                </button>
              )}
            </div>

            <input
              ref={fileInputRef}
              type="file"
              accept=".csv,.json,.txt,.pdf"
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
                className={`mt-4 rounded-xl border border-dashed p-9 text-center transition-colors dark:bg-slate-900/50 ${
                  isDragging
                    ? "border-blue-500 bg-blue-50/80 dark:bg-blue-950/30"
                    : "border-blue-200/90 bg-gradient-to-b from-blue-50/50 to-white hover:border-blue-400 hover:bg-blue-50/40 dark:border-slate-700 dark:from-slate-900 dark:to-slate-900"
                }`}
              >
                <div className="mx-auto flex max-w-md flex-col items-center">
                  <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-xl border border-blue-100 bg-blue-50 text-blue-600 dark:border-blue-900 dark:bg-blue-950/60 dark:text-blue-400">
                    <UploadCloud className="h-5 w-5" />
                  </div>

                  <h2 className="text-sm font-medium text-slate-900 dark:text-slate-100">
                    {fileName
                      ? `Selected: ${fileName}`
                      : "Drop your feedback file here"}
                  </h2>
                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                    Up to 10MB per dataset
                  </p>

                  <div className="mt-4 flex flex-wrap items-center justify-center gap-2.5">
                    {!hasFileUploaded ? (
                      <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-blue-700"
                      >
                        <UploadCloud className="h-3.5 w-3.5" />
                        Choose File
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled={analyzing}
                        onClick={handleAnalyze}
                        className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-emerald-700 disabled:opacity-60"
                      >
                        {analyzing ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <BarChart3 className="h-3.5 w-3.5" />
                        )}
                        {analyzing ? "Analyzing..." : "Analyze"}
                      </button>
                    )}
                  </div>

                  <div className="mt-4 flex items-center justify-center gap-2 text-[11px] font-medium text-slate-500 dark:text-slate-400">
                    <span className="inline-flex items-center gap-1.5 rounded-md border border-slate-200/80 bg-white px-2 py-0.5 dark:border-slate-700 dark:bg-slate-800">
                      <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                      CSV
                    </span>
                    <span className="inline-flex items-center gap-1.5 rounded-md border border-slate-200/80 bg-white px-2 py-0.5 dark:border-slate-700 dark:bg-slate-800">
                      <span className="h-1.5 w-1.5 rounded-full bg-blue-500" />
                      JSON
                    </span>
                    <span className="inline-flex items-center gap-1.5 rounded-md border border-slate-200/80 bg-white px-2 py-0.5 dark:border-slate-700 dark:bg-slate-800">
                      <span className="h-1.5 w-1.5 rounded-full bg-amber-500" />
                      TXT
                    </span>
                    <span className="inline-flex items-center gap-1.5 rounded-md border border-slate-200/80 bg-white px-2 py-0.5 dark:border-slate-700 dark:bg-slate-800">
                      <span className="h-1.5 w-1.5 rounded-full bg-rose-500" />
                      PDF
                    </span>
                  </div>
                </div>
              </div>
            ) : (
              <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50/50 p-4 dark:border-slate-700 dark:bg-slate-900/50">
                <label className="mb-2 block text-xs font-medium text-slate-700 dark:text-slate-200">
                  Write or paste customer feedback
                </label>
                <textarea
                  rows={5}
                  value={rawInput}
                  onChange={(e) => {
                    setRawInput(e.target.value);
                    if (writeResult) setWriteResult(null);
                  }}
                  placeholder="Enter one feedback item per line"
                  className="w-full rounded-lg border border-slate-200 bg-white p-3 text-xs leading-relaxed text-slate-800 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                />
                <div className="mt-3 flex items-center justify-between gap-3">
                  <p className="text-xs text-slate-400">
                    One item per line for sentiment, aspect, and cluster analysis
                  </p>
                  {rawInput.trim().length > 0 && (
                    <button
                      type="button"
                      disabled={analyzing}
                      onClick={handleAnalyze}
                      className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-blue-700 disabled:opacity-60"
                    >
                      {analyzing ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <BarChart3 className="h-3.5 w-3.5" />
                      )}
                      {analyzing ? "Analyzing..." : "Analyze Feedback"}
                    </button>
                  )}
                </div>
              </div>
            )}

            {/* Analysis Progress Indicator */}
            {analyzing && (
              <div className="mt-4 flex items-center gap-2.5 rounded-lg border border-slate-200 bg-slate-50 px-4 py-2.5 text-xs font-medium text-slate-700 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300">
                <Loader2 className="h-4 w-4 animate-spin shrink-0 text-blue-600" />
                <span>
                  Running sentiment analysis, aspect extraction, semantic
                  clustering, and saving to NeonDB...
                </span>
              </div>
            )}

            {/* Error Notice */}
            {analysisError && (
              <div className="mt-4 flex items-center gap-2.5 rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-xs font-medium text-red-700 dark:border-red-900 dark:bg-red-950/60 dark:text-red-300">
                <AlertTriangle className="h-4 w-4 shrink-0" />
                <span>{analysisError}</span>
              </div>
            )}
          </div>

          {/* 3-Step Workflow Strip (shown before analysis runs) */}
          {!analysisResult && (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              <div className="rounded-xl border border-slate-200/80 border-t-2 border-t-emerald-500 bg-white p-5 dark:border-slate-800 dark:border-t-emerald-500 dark:bg-slate-900">
                <div className="flex items-center gap-2 text-xs font-medium text-emerald-700 dark:text-emerald-400">
                  <span className="h-2 w-2 rounded-full bg-emerald-500" />
                  Step 1 · Sentiment &amp; Aspects
                </div>
                <p className="mt-2 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                  Scores positive, negative, and neutral feedback across
                  extracted product aspects and semantic clusters.
                </p>
              </div>

              <div className="rounded-xl border border-slate-200/80 border-t-2 border-t-blue-600 bg-white p-5 dark:border-slate-800 dark:border-t-blue-500 dark:bg-slate-900">
                <div className="flex items-center gap-2 text-xs font-medium text-blue-700 dark:text-blue-400">
                  <span className="h-2 w-2 rounded-full bg-blue-600" />
                  Step 2 · 4-Agent Planner &amp; RAG
                </div>
                <p className="mt-2 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                  Prioritizes fixes by impact and effort while letting you query
                  your uploaded feedback with source citations.
                </p>
              </div>

              <div className="rounded-xl border border-slate-200/80 border-t-2 border-t-amber-500 bg-white p-5 dark:border-slate-800 dark:border-t-amber-500 dark:bg-slate-900">
                <div className="flex items-center gap-2 text-xs font-medium text-amber-700 dark:text-amber-400">
                  <span className="h-2 w-2 rounded-full bg-amber-500" />
                  Step 3 · Strategy PDF Report
                </div>
                <p className="mt-2 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                  Runs faithfulness validation on approved requirements and
                  exports a multi-page PDF strategy report.
                </p>
              </div>
            </div>
          )}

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
          onNextToReport={() => {
            setStep(3);
            if (settings.autoRagasCheck && features.some((f) => f.approved)) {
              handleRunEvaluation();
            } else if (!features.some((f) => f.approved)) {
              setEvalResult(null);
            }
          }}
          onRagFindingsChange={setRagFindings}
        />
      )}

      {/* STEP 3: ENTERPRISE FINAL PRODUCT STRATEGY REPORT & PDF EXPORT */}
      {step === 3 && analysisResult && (
        <FinalStrategyReport
          analysis={analysisResult}
          features={features}
          agentTrace={agentTrace}
          plannerModel={plannerModel}
          ragFindings={ragFindings}
          evalResult={evalResult}
          evalRunning={evalRunning}
          benchResult={benchResult}
          benchRunning={benchRunning}
          onRunValidation={handleRunEvaluation}
          onRunModelComparison={handleRunModelComparison}
          onUpdateFeatureText={handleUpdateFeatureText}
          onBackToPlanner={() => setStep(2)}
          onStartNewAnalysis={() => {
            handleReset();
            setStep(1);
          }}
        />
      )}
    </div>
  );
}
