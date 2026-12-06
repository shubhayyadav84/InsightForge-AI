"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Sparkles,
  Send,
  Loader2,
  ChevronDown,
  ChevronUp,
  UploadCloud,
  Plus,
  History,
  ShieldCheck,
  ArrowRight,
  ArrowLeft,
  BookOpen,
  AlertCircle,
  Bot,
} from "lucide-react";
import { AnalysisResultPayload } from "@/components/AnalysisDashboard";

const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";

export interface PriorityFeature {
  id: string;
  title: string;
  cluster: string;
  aspect?: string;
  score: number;
  impact: string;
  effort: string;
  description?: string;
  userStory: string;
  acceptanceCriteria: string[];
  evidence?: string[];
  approved: boolean;
}

export interface AgentTraceStep {
  agent: string;
  status: string;
  duration_ms: number;
  summary: string;
}

interface OverviewData {
  total_feedback_records: number;
  indexed_knowledge_records: number;
  knowledge_sources: number;
  extracted_topics: number;
  kb_status: string;
}

interface RetrievedChunk {
  id: string;
  source_type: string;
  source_name: string;
  aspect: string;
  sentiment: string;
  text: string;
  score: number;
}

interface EvalMetrics {
  retrieval_relevance: number | null;
  answer_faithfulness: number | null;
  source_coverage: number | null;
  unsupported_claims: number | null;
  latency_ms: number;
  model_used: string;
  tokens_used: number | null;
}

interface RagMessage {
  role: "user" | "assistant";
  content: string;
  citations?: RetrievedChunk[];
  evaluation?: EvalMetrics;
}

interface SavedConversation {
  id: number;
  batch_id: number | null;
  title: string;
  messages: RagMessage[];
  updated_at: string;
}

export default function PlannerAssistantWorkspace({
  analysisResult,
  userEmail,
  features,
  agentTrace,
  plannerModel,
  plannerRunning,
  onToggleApproveFeature,
  onBackToAnalysis,
  onNextToReport,
}: {
  analysisResult: AnalysisResultPayload | null;
  userEmail: string;
  features: PriorityFeature[];
  agentTrace: AgentTraceStep[];
  plannerModel: string | null;
  plannerRunning: boolean;
  onToggleApproveFeature: (id: string) => void;
  onBackToAnalysis: () => void;
  onNextToReport: () => void;
}) {
  const docInputRef = useRef<HTMLInputElement | null>(null);

  // Overview state scoped to current batch
  const [overview, setOverview] = useState<OverviewData | null>(null);
  const [overviewLoading, setOverviewLoading] = useState(true);
  const [overviewError, setOverviewError] = useState<string | null>(null);
  const [docStatus, setDocStatus] = useState<string | null>(null);

  // RAG Chat & Retrieved Knowledge state
  const [chatInput, setChatInput] = useState("");
  const [chatLoading, setChatLoading] = useState(false);
  const [messages, setMessages] = useState<RagMessage[]>([]);
  const [expandedEvidenceIdx, setExpandedEvidenceIdx] = useState<Record<number, boolean>>({});
  const [retrievedChunks, setRetrievedChunks] = useState<RetrievedChunk[]>([]);
  const [expandedChunkIds, setExpandedChunkIds] = useState<Record<string, boolean>>({});
  const [latestEval, setLatestEval] = useState<EvalMetrics | null>(null);

  // Conversation History state
  const [conversations, setConversations] = useState<SavedConversation[]>([]);
  const [activeConvId, setActiveConvId] = useState<number | null>(null);
  const [showHistoryDrawer, setShowHistoryDrawer] = useState(false);

  const loadOverviewAndHistory = useCallback(async () => {
    setOverviewLoading(true);
    setOverviewError(null);
    try {
      const batchQuery =
        analysisResult?.batch_id != null ? `?batch_id=${analysisResult.batch_id}` : "";
      const [ovRes, convRes] = await Promise.all([
        fetch(`${API_URL}/api/rag/overview${batchQuery}`),
        fetch(`${API_URL}/api/rag/conversations?user_email=${encodeURIComponent(userEmail)}`),
      ]);
      if (ovRes.ok) setOverview(await ovRes.json());
      else setOverviewError("Failed to load Product Intelligence Overview.");
      if (convRes.ok) setConversations(await convRes.json());
    } catch {
      setOverviewError("Could not connect to backend RAG service.");
    } finally {
      setOverviewLoading(false);
    }
  }, [analysisResult?.batch_id, userEmail]);

  useEffect(() => {
    loadOverviewAndHistory();
  }, [loadOverviewAndHistory]);

  const suggestedQuestions = useMemo(() => {
    const qs: string[] = [];
    if (analysisResult?.clusters?.length) {
      qs.push(`What are customers saying about ${analysisResult.clusters[0].cluster_name}?`);
    }
    if (analysisResult?.aspects?.length) {
      const negAspect =
        analysisResult.aspects.find((a) => a.sentiment === "negative") ||
        analysisResult.aspects[0];
      qs.push(`Why are customers unhappy with ${negAspect.aspect}?`);
    }
    qs.push("What are the top recurring complaints across all feedback?");
    qs.push("What improvements or features are most frequently requested?");
    return qs.slice(0, 4);
  }, [analysisResult]);

  const persistConversation = async (updatedMessages: RagMessage[], firstQuery: string) => {
    try {
      if (activeConvId === null) {
        const res = await fetch(`${API_URL}/api/rag/conversations`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            user_email: userEmail,
            batch_id: analysisResult?.batch_id ?? null,
            title: firstQuery.slice(0, 60),
            messages: updatedMessages,
          }),
        });
        if (res.ok) {
          const created = await res.json();
          setActiveConvId(created.id);
          loadOverviewAndHistory();
        }
      } else {
        await fetch(`${API_URL}/api/rag/conversations/${activeConvId}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ messages: updatedMessages }),
        });
      }
    } catch {
      // non-blocking
    }
  };

  const submitQuery = async (questionText: string) => {
    const q = questionText.trim();
    if (!q || chatLoading) return;

    const userMsg: RagMessage = { role: "user", content: q };
    const nextWithUser = [...messages, userMsg];
    setMessages(nextWithUser);
    setChatInput("");
    setChatLoading(true);

    try {
      const res = await fetch(`${API_URL}/api/rag/query`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          query: q,
          batch_id: analysisResult?.batch_id ?? null,
          top_k: 5,
        }),
      });

      if (!res.ok) throw new Error(`RAG query failed (${res.status})`);
      const data = await res.json();
      const citations: RetrievedChunk[] = data.citations || [];
      const evaluation: EvalMetrics | undefined = data.evaluation;

      const assistantMsg: RagMessage = {
        role: "assistant",
        content: data.answer,
        citations,
        evaluation,
      };
      const finalMsgs = [...nextWithUser, assistantMsg];
      setMessages(finalMsgs);
      setRetrievedChunks(citations);
      if (evaluation) setLatestEval(evaluation);
      await persistConversation(finalMsgs, q);
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          content:
            "Unable to query the RAG backend right now. Please ensure the FastAPI server is running on port 8000.",
        },
      ]);
    } finally {
      setChatLoading(false);
    }
  };

  const handleUploadDocument = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setDocStatus(`Indexing ${file.name}...`);
    try {
      const form = new FormData();
      form.append("file", file);
      form.append("user_email", userEmail);
      const res = await fetch(`${API_URL}/api/rag/documents`, {
        method: "POST",
        body: form,
      });
      if (!res.ok) throw new Error("Upload failed");
      const data = await res.json();
      setDocStatus(`Indexed ${file.name} (${data.chunks_indexed} chunks)`);
      await loadOverviewAndHistory();
    } catch {
      setDocStatus("Could not index document.");
    }
    e.target.value = "";
  };

  const handleNewConversation = () => {
    setActiveConvId(null);
    setMessages([]);
    setRetrievedChunks([]);
    setLatestEval(null);
  };

  const handleLoadConversation = (conv: SavedConversation) => {
    setActiveConvId(conv.id);
    setMessages(conv.messages || []);
    const lastAssistant = [...(conv.messages || [])]
      .reverse()
      .find((m) => m.role === "assistant");
    setRetrievedChunks(lastAssistant?.citations || []);
    setLatestEval(lastAssistant?.evaluation || null);
    setShowHistoryDrawer(false);
  };

  const approvedCount = features.filter((f) => f.approved).length;

  return (
    <div className="w-full space-y-6">
      {/* Page Heading */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 dark:text-slate-100">
            Product Planner & Knowledge Assistant
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 sm:text-sm">
            Explore customer feedback with source-grounded RAG and review
            AI-prioritized product requirements on one page.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={onBackToAnalysis}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to Analysis
          </button>
          <button
            type="button"
            onClick={onNextToReport}
            className="inline-flex items-center gap-2 rounded-full bg-indigo-600 px-5 py-2.5 text-xs font-bold text-white shadow-sm transition hover:bg-indigo-700"
          >
            Next: Final Report
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* 1. PRODUCT INTELLIGENCE OVERVIEW (Scoped to Current Dataset) */}
      {overviewError ? (
        <div className="flex items-center gap-2 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-semibold text-red-700 dark:border-red-900 dark:bg-red-950/50 dark:text-red-300">
          <AlertCircle className="h-4 w-4" />
          {overviewError}
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
          <OverviewCard
            label="Uploaded Feedback"
            value={
              overviewLoading
                ? "..."
                : overview?.total_feedback_records ?? analysisResult?.summary.total ?? 0
            }
          />
          <OverviewCard
            label="Indexed Knowledge"
            value={overviewLoading ? "..." : overview?.indexed_knowledge_records ?? 0}
          />
          <OverviewCard
            label="Active Sources"
            value={overviewLoading ? "..." : overview?.knowledge_sources ?? 1}
          />
          <OverviewCard
            label="Extracted Topics"
            value={
              overviewLoading
                ? "..."
                : overview?.extracted_topics ?? analysisResult?.clusters.length ?? 0
            }
          />
          <OverviewCard
            label="Knowledge Base Status"
            value={overviewLoading ? "Loading..." : overview?.kb_status ?? "Unavailable"}
            accent="text-emerald-600 dark:text-emerald-400"
          />
        </div>
      )}

      {/* COMBINED PRODUCT PLANNER + RAG KNOWLEDGE ASSISTANT */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* LEFT: 4-AGENT PRODUCT PLANNER */}
        <section className="space-y-4 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900 lg:col-span-6">
          <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-3 dark:border-slate-800">
            <div className="flex items-center gap-2">
              <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 dark:bg-indigo-950 dark:text-indigo-300">
                <Bot className="h-4 w-4" />
              </span>
              <div>
                <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                  Product Planner (4-Agent Workflow)
                </h2>
                <p className="text-[11px] text-slate-400">
                  Click Approve to include a requirement in your Final Report
                  {plannerModel ? ` · ${plannerModel}` : ""}
                </p>
              </div>
            </div>
            <span className="rounded-full bg-emerald-50 px-3 py-1 text-[11px] font-semibold text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
              {approvedCount}/{features.length} Approved
            </span>
          </div>

          {plannerRunning && (
            <div className="flex items-center gap-2.5 rounded-xl border border-indigo-200 bg-indigo-50/70 px-4 py-3 text-xs font-semibold text-indigo-700 dark:border-indigo-800 dark:bg-indigo-950/50 dark:text-indigo-300">
              <Loader2 className="h-4 w-4 animate-spin shrink-0" />
              Running Feedback Analyst → Product Researcher → Prioritizer →
              Requirements Writer...
            </div>
          )}

          {agentTrace.length > 0 && (
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {agentTrace.map((t) => (
                <div
                  key={t.agent}
                  className="rounded-xl border border-emerald-200/80 bg-emerald-50/50 p-2 dark:border-emerald-900 dark:bg-emerald-950/30"
                >
                  <p className="truncate text-[10px] font-bold text-emerald-800 dark:text-emerald-300">
                    ✓ {t.agent}
                  </p>
                  <p className="text-[10px] text-slate-500">
                    {t.duration_ms < 1 ? "< 1 ms" : `${Math.round(t.duration_ms)} ms`}
                  </p>
                </div>
              ))}
            </div>
          )}

          <div className="max-h-[540px] space-y-3 overflow-y-auto pr-1">
            {features.map((feat) => (
              <div
                key={feat.id}
                className={`rounded-2xl border p-4 transition ${
                  feat.approved
                    ? "border-emerald-200 bg-emerald-50/30 dark:border-emerald-800/70 dark:bg-emerald-950/20"
                    : "border-slate-200 bg-slate-50/50 dark:border-slate-800 dark:bg-slate-800/40"
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="rounded-md bg-indigo-100 px-2 py-0.5 text-[10px] font-bold text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300">
                        Score {feat.score}
                      </span>
                      <span className="text-[11px] font-medium text-slate-400">
                        {feat.cluster} · Impact: {feat.impact}
                      </span>
                    </div>
                    <h3 className="mt-1.5 text-sm font-bold text-slate-900 dark:text-slate-100">
                      {feat.title}
                    </h3>
                  </div>

                  <button
                    type="button"
                    onClick={() => onToggleApproveFeature(feat.id)}
                    className={`shrink-0 rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
                      feat.approved
                        ? "bg-emerald-600 text-white"
                        : "border border-slate-200 bg-white text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                    }`}
                  >
                    {feat.approved ? "Approved ✓" : "Approve"}
                  </button>
                </div>

                <p className="mt-2 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                  {feat.userStory}
                </p>
                {feat.acceptanceCriteria.length > 0 && (
                  <ul className="mt-2 list-disc space-y-0.5 pl-4 text-[11px] text-slate-500 dark:text-slate-400">
                    {feat.acceptanceCriteria.map((ac, i) => (
                      <li key={i}>{ac}</li>
                    ))}
                  </ul>
                )}
              </div>
            ))}
          </div>
        </section>

        {/* RIGHT: RAG KNOWLEDGE ASSISTANT + RETRIEVED KNOWLEDGE */}
        <div className="space-y-5 lg:col-span-6">
          <section className="flex h-[520px] flex-col rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3 dark:border-slate-800">
              <div className="flex items-center gap-2">
                <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 dark:bg-indigo-950 dark:text-indigo-300">
                  <Sparkles className="h-4 w-4" />
                </span>
                <div>
                  <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                    RAG Product Knowledge Assistant
                  </h2>
                  <p className="text-[11px] text-slate-400">
                    {docStatus || "Grounded in your uploaded feedback & product docs"}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1.5">
                <input
                  ref={docInputRef}
                  type="file"
                  accept=".pdf,.md,.txt"
                  onChange={handleUploadDocument}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => docInputRef.current?.click()}
                  className="inline-flex items-center gap-1 rounded-lg border border-indigo-200 bg-indigo-50 px-2.5 py-1.5 text-[11px] font-semibold text-indigo-700 hover:bg-indigo-100 dark:border-indigo-800 dark:bg-indigo-950/60 dark:text-indigo-300"
                >
                  <UploadCloud className="h-3.5 w-3.5" />
                  + Doc
                </button>
                <button
                  type="button"
                  onClick={() => setShowHistoryDrawer(!showHistoryDrawer)}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                >
                  <History className="h-3.5 w-3.5" />
                  ({conversations.length})
                </button>
                <button
                  type="button"
                  onClick={handleNewConversation}
                  className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-200"
                >
                  <Plus className="h-3.5 w-3.5" />
                  New
                </button>
              </div>
            </div>

            {showHistoryDrawer && (
              <div className="mt-2 max-h-32 space-y-1.5 overflow-y-auto rounded-xl border border-slate-200 bg-slate-50/80 p-2 dark:border-slate-700 dark:bg-slate-800/60">
                {conversations.length === 0 ? (
                  <p className="text-center text-[11px] text-slate-400">
                    No saved conversations yet.
                  </p>
                ) : (
                  conversations.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => handleLoadConversation(c)}
                      className={`flex w-full items-center justify-between rounded-lg px-3 py-1.5 text-left text-xs transition ${
                        activeConvId === c.id
                          ? "bg-indigo-600 text-white"
                          : "bg-white text-slate-700 hover:bg-indigo-50 dark:bg-slate-900 dark:text-slate-200"
                      }`}
                    >
                      <span className="truncate font-medium">{c.title}</span>
                      <span className="ml-2 shrink-0 text-[10px] opacity-75">
                        {new Date(c.updated_at).toLocaleDateString()}
                      </span>
                    </button>
                  ))
                )}
              </div>
            )}

            <div className="flex-1 space-y-3 overflow-y-auto py-3 pr-1">
              {messages.length === 0 ? (
                <div className="flex h-full flex-col items-center justify-center text-center">
                  <BookOpen className="mb-2 h-7 w-7 text-indigo-400" />
                  <p className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                    Ask anything about your uploaded feedback
                  </p>
                  <p className="mt-1 max-w-xs text-[11px] text-slate-500 dark:text-slate-400">
                    Click a suggested question below or type your own to retrieve
                    evidence and generate a grounded answer.
                  </p>
                </div>
              ) : (
                messages.map((msg, idx) => {
                  const evOpen = !!expandedEvidenceIdx[idx];
                  return (
                    <div
                      key={idx}
                      className={`rounded-2xl p-3 text-xs leading-relaxed ${
                        msg.role === "user"
                          ? "ml-8 bg-indigo-600 text-white"
                          : "mr-2 border border-slate-200/80 bg-slate-50/80 text-slate-800 dark:border-slate-700 dark:bg-slate-800/60 dark:text-slate-200"
                      }`}
                    >
                      <p className="whitespace-pre-line">{msg.content}</p>
                      {msg.role === "assistant" &&
                        msg.citations &&
                        msg.citations.length > 0 && (
                          <div className="mt-2 border-t border-slate-200/80 pt-2 dark:border-slate-700">
                            <button
                              type="button"
                              onClick={() =>
                                setExpandedEvidenceIdx((prev) => ({
                                  ...prev,
                                  [idx]: !prev[idx],
                                }))
                              }
                              className="inline-flex items-center gap-1 text-[11px] font-bold text-indigo-600 hover:underline dark:text-indigo-400"
                            >
                              Sources & Evidence ({msg.citations.length})
                              {evOpen ? (
                                <ChevronUp className="h-3.5 w-3.5" />
                              ) : (
                                <ChevronDown className="h-3.5 w-3.5" />
                              )}
                            </button>

                            {evOpen && (
                              <div className="mt-2 space-y-1.5">
                                {msg.citations.map((cit) => (
                                  <div
                                    key={cit.id}
                                    className="rounded-xl border border-slate-200/80 bg-white p-2 text-[11px] dark:border-slate-700 dark:bg-slate-900"
                                  >
                                    <div className="flex flex-wrap justify-between gap-1 font-semibold">
                                      <span className="text-indigo-600 dark:text-indigo-400">
                                        {cit.id} · {cit.source_name}
                                      </span>
                                      <span className="text-slate-400">
                                        {Math.round(cit.score * 100)}% · {cit.aspect}
                                      </span>
                                    </div>
                                    <p className="mt-1 text-slate-700 dark:text-slate-300">
                                      “{cit.text}”
                                    </p>
                                  </div>
                                ))}
                              </div>
                            )}
                          </div>
                        )}
                    </div>
                  );
                })
              )}
            </div>

            <div className="flex flex-wrap gap-1.5 border-t border-slate-100 py-2 dark:border-slate-800">
              {suggestedQuestions.map((sq) => (
                <button
                  key={sq}
                  type="button"
                  disabled={chatLoading}
                  onClick={() => submitQuery(sq)}
                  className="rounded-full border border-indigo-200/80 bg-indigo-50/70 px-2.5 py-1 text-[10.5px] font-medium text-indigo-700 transition hover:bg-indigo-100 disabled:opacity-50 dark:border-indigo-800 dark:bg-indigo-950/50 dark:text-indigo-300"
                >
                  {sq}
                </button>
              ))}
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                submitQuery(chatInput);
              }}
              className="flex items-center gap-2 pt-1"
            >
              <input
                type="text"
                value={chatInput}
                onChange={(e) => setChatInput(e.target.value)}
                placeholder="Ask a question about your feedback..."
                className="flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs text-slate-800 focus:border-indigo-400 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              />
              <button
                type="submit"
                disabled={chatLoading || !chatInput.trim()}
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-indigo-600 text-white transition hover:bg-indigo-700 disabled:opacity-50"
                aria-label="Send question"
              >
                {chatLoading ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Send className="h-4 w-4" />
                )}
              </button>
            </form>
          </section>

          {/* Retrieved Knowledge + AI Response Quality */}
          {retrievedChunks.length > 0 && (
            <section className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
              <h3 className="mb-2.5 text-xs font-bold uppercase tracking-wider text-slate-500">
                Retrieved Knowledge ({retrievedChunks.length})
              </h3>
              <div className="max-h-48 space-y-2 overflow-y-auto pr-1">
                {retrievedChunks.map((chunk) => {
                  const expanded = !!expandedChunkIds[chunk.id];
                  return (
                    <div
                      key={chunk.id}
                      className="rounded-xl border border-indigo-100/80 bg-slate-50/70 p-2.5 text-xs dark:border-slate-800 dark:bg-slate-800/50"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold text-indigo-600 dark:text-indigo-400">
                          {chunk.id} · {chunk.aspect}
                        </span>
                        <span className="rounded-full bg-indigo-100 px-2 py-0.5 text-[10px] font-bold text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300">
                          {Math.round(chunk.score * 100)}% match
                        </span>
                      </div>
                      <p
                        className={`mt-1 text-[11px] text-slate-700 dark:text-slate-300 ${
                          expanded ? "" : "line-clamp-2"
                        }`}
                      >
                        {chunk.text}
                      </p>
                      <button
                        type="button"
                        onClick={() =>
                          setExpandedChunkIds((prev) => ({
                            ...prev,
                            [chunk.id]: !prev[chunk.id],
                          }))
                        }
                        className="mt-1 text-[10px] font-semibold text-indigo-600 hover:underline"
                      >
                        {expanded ? "Show less" : "Expand"}
                      </button>
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          {latestEval && (
            <section className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
              <div className="mb-2.5 flex items-center gap-1.5">
                <ShieldCheck className="h-4 w-4 text-emerald-600" />
                <h3 className="text-xs font-bold text-slate-900 dark:text-slate-100">
                  AI Response Quality
                </h3>
              </div>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                <EvalMetric
                  label="Relevance"
                  value={
                    latestEval.retrieval_relevance !== null
                      ? `${latestEval.retrieval_relevance}%`
                      : "Unavailable"
                  }
                />
                <EvalMetric
                  label="Faithfulness"
                  value={
                    latestEval.answer_faithfulness !== null
                      ? `${latestEval.answer_faithfulness}%`
                      : "Unavailable"
                  }
                />
                <EvalMetric label="Latency" value={`${latestEval.latency_ms} ms`} />
                <EvalMetric label="Model" value={latestEval.model_used} />
              </div>
            </section>
          )}
        </div>
      </div>
    </div>
  );
}

function OverviewCard({
  label,
  value,
  accent = "text-slate-900 dark:text-slate-100",
}: {
  label: string;
  value: string | number;
  accent?: string;
}) {
  return (
    <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
      <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
        {label}
      </p>
      <p className={`mt-1.5 truncate text-lg font-extrabold ${accent}`}>
        {value}
      </p>
    </div>
  );
}

function EvalMetric({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="rounded-xl border border-slate-100 bg-slate-50/70 p-2 dark:border-slate-800 dark:bg-slate-800/50">
      <p className="text-[10px] font-semibold text-slate-400">{label}</p>
      <p className="mt-0.5 truncate text-[11px] font-bold text-slate-800 dark:text-slate-100">
        {value}
      </p>
    </div>
  );
}
