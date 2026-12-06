"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  BookOpen,
  Sparkles,
  Send,
  Loader2,
  UploadCloud,
  ChevronDown,
  ChevronUp,
  FileText,
  Trash2,
  ShieldCheck,
  Plus,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";

const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";

interface ProductDoc {
  source_name: string;
  chunks: number;
  last_updated: string;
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

const SUGGESTED_PRODUCT_QUESTIONS = [
  "What are the main capabilities of this product?",
  "How does authentication or checkout work?",
  "What are the technical requirements or SLAs?",
  "Summarize the key product specifications.",
];

export default function KnowledgeAssistantPage() {
  const { user } = useAuth();
  const docInputRef = useRef<HTMLInputElement | null>(null);

  const [docs, setDocs] = useState<ProductDoc[]>([]);
  const [docsLoading, setDocsLoading] = useState(true);
  const [uploadStatus, setUploadStatus] = useState<string | null>(null);
  const [confirmDeleteDoc, setConfirmDeleteDoc] = useState<string | null>(null);

  const [chatInput, setChatInput] = useState("");
  const [chatLoading, setChatLoading] = useState(false);
  const [messages, setMessages] = useState<RagMessage[]>([]);
  const [expandedEvidenceIdx, setExpandedEvidenceIdx] = useState<Record<number, boolean>>({});
  const [retrievedChunks, setRetrievedChunks] = useState<RetrievedChunk[]>([]);
  const [latestEval, setLatestEval] = useState<EvalMetrics | null>(null);

  const loadProductDocs = useCallback(async () => {
    setDocsLoading(true);
    try {
      const res = await fetch(`${API_URL}/api/rag/docs-only`);
      if (res.ok) setDocs(await res.json());
    } catch {
      // backend may be starting
    } finally {
      setDocsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadProductDocs();
  }, [loadProductDocs]);

  const handleUploadDoc = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadStatus(`Indexing ${file.name}...`);
    try {
      const form = new FormData();
      form.append("file", file);
      form.append("user_email", user?.email || "anonymous");
      const res = await fetch(`${API_URL}/api/rag/documents`, {
        method: "POST",
        body: form,
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.detail || "Upload failed");
      }
      const data = await res.json();
      setUploadStatus(`Indexed ${file.name} (${data.chunks_indexed} chunks)`);
      await loadProductDocs();
    } catch (err) {
      setUploadStatus((err as Error)?.message || "Could not index document.");
    }
    e.target.value = "";
  };

  const handleRemoveDoc = async (sourceName: string) => {
    setConfirmDeleteDoc(null);
    try {
      const res = await fetch(
        `${API_URL}/api/rag/sources?source_key=${encodeURIComponent(`doc:${sourceName}`)}`,
        { method: "DELETE" }
      );
      if (res.ok) {
        setUploadStatus(`Removed ${sourceName}`);
        await loadProductDocs();
      }
    } catch {
      setUploadStatus("Failed to remove document.");
    }
  };

  const submitQuery = async (questionText: string) => {
    const q = questionText.trim();
    if (!q || chatLoading) return;

    const userMsg: RagMessage = { role: "user", content: q };
    setMessages((prev) => [...prev, userMsg]);
    setChatInput("");
    setChatLoading(true);

    try {
      // Strictly query ONLY product_doc chunks — isolated from Feedback Hub data
      const res = await fetch(`${API_URL}/api/rag/query`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          query: q,
          top_k: 5,
          source_types: ["product_doc"],
        }),
      });
      if (!res.ok) throw new Error("RAG query failed");
      const data = await res.json();
      const citations: RetrievedChunk[] = data.citations || [];
      const evaluation: EvalMetrics | undefined = data.evaluation;

      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          content: data.answer,
          citations,
          evaluation,
        },
      ]);
      setRetrievedChunks(citations);
      if (evaluation) setLatestEval(evaluation);
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          content:
            "Could not reach the RAG backend. Make sure FastAPI is running on port 8000.",
        },
      ]);
    } finally {
      setChatLoading(false);
    }
  };

  const totalDocChunks = docs.reduce((sum, d) => sum + d.chunks, 0);

  return (
    <div className="w-full space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 dark:text-slate-100">
            Product Knowledge Assistant
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 sm:text-sm">
            Ask questions directly about your product documentation and specs
            — completely isolated from customer feedback analysis.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <input
            ref={docInputRef}
            type="file"
            accept=".pdf,.md,.txt,.csv"
            onChange={handleUploadDoc}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => docInputRef.current?.click()}
            className="inline-flex items-center gap-2 rounded-full bg-indigo-600 px-5 py-2.5 text-xs font-bold text-white shadow-sm transition hover:bg-indigo-700"
          >
            <UploadCloud className="h-4 w-4" />
            Upload Product Doc (PDF/MD/TXT/CSV)
          </button>
        </div>
      </div>

      {uploadStatus && (
        <div className="rounded-xl border border-indigo-200 bg-indigo-50 px-4 py-2.5 text-xs font-semibold text-indigo-700 dark:border-indigo-800 dark:bg-indigo-950/60 dark:text-indigo-300">
          {uploadStatus}
        </div>
      )}

      {/* Main Split Layout */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left: RAG Chat */}
        <div className="space-y-5 lg:col-span-7">
          <section className="flex h-[540px] flex-col rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3 dark:border-slate-800">
              <div className="flex items-center gap-2">
                <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 dark:bg-indigo-950 dark:text-indigo-300">
                  <Sparkles className="h-4 w-4" />
                </span>
                <div>
                  <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                    Ask About Your Product
                  </h2>
                  <p className="text-[11px] text-slate-400">
                    {docs.length} product doc(s) · {totalDocChunks} indexed chunks
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  setMessages([]);
                  setRetrievedChunks([]);
                  setLatestEval(null);
                }}
                className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-200"
              >
                <Plus className="h-3.5 w-3.5" />
                New Chat
              </button>
            </div>

            <div className="flex-1 space-y-3 overflow-y-auto py-4 pr-1">
              {messages.length === 0 ? (
                <div className="flex h-full flex-col items-center justify-center text-center">
                  <BookOpen className="mb-2 h-8 w-8 text-indigo-400" />
                  <p className="text-sm font-semibold text-slate-800 dark:text-slate-200">
                    Direct Product Q&A
                  </p>
                  <p className="mt-1 max-w-sm text-xs text-slate-500 dark:text-slate-400">
                    Upload product docs above and ask any question to get
                    source-grounded answers without running feedback analysis.
                  </p>
                </div>
              ) : (
                messages.map((msg, idx) => {
                  const evOpen = !!expandedEvidenceIdx[idx];
                  return (
                    <div
                      key={idx}
                      className={`rounded-2xl p-3.5 text-xs leading-relaxed ${
                        msg.role === "user"
                          ? "ml-10 bg-indigo-600 text-white"
                          : "mr-4 border border-slate-200/80 bg-slate-50/80 text-slate-800 dark:border-slate-700 dark:bg-slate-800/60 dark:text-slate-200"
                      }`}
                    >
                      <p className="whitespace-pre-line">{msg.content}</p>
                      {msg.role === "assistant" &&
                        msg.citations &&
                        msg.citations.length > 0 && (
                          <div className="mt-2.5 border-t border-slate-200/80 pt-2 dark:border-slate-700">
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
                              Sources & Excerpts ({msg.citations.length})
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
                                    className="rounded-xl border border-slate-200/80 bg-white p-2.5 text-[11px] dark:border-slate-700 dark:bg-slate-900"
                                  >
                                    <div className="flex justify-between font-semibold">
                                      <span className="text-indigo-600 dark:text-indigo-400">
                                        {cit.id} · {cit.source_name}
                                      </span>
                                      <span className="text-slate-400">
                                        {Math.round(cit.score * 100)}% match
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

            <div className="flex flex-wrap gap-1.5 border-t border-slate-100 py-2.5 dark:border-slate-800">
              {SUGGESTED_PRODUCT_QUESTIONS.map((sq) => (
                <button
                  key={sq}
                  type="button"
                  disabled={chatLoading}
                  onClick={() => submitQuery(sq)}
                  className="rounded-full border border-indigo-200/80 bg-indigo-50/70 px-3 py-1 text-[11px] font-medium text-indigo-700 transition hover:bg-indigo-100 disabled:opacity-50 dark:border-indigo-800 dark:bg-indigo-950/50 dark:text-indigo-300"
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
                placeholder="Ask a question about your product docs..."
                className="flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs text-slate-800 focus:border-indigo-400 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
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

          {latestEval && (
            <section className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
              <div className="mb-2.5 flex items-center gap-1.5">
                <ShieldCheck className="h-4 w-4 text-emerald-600" />
                <h3 className="text-xs font-bold text-slate-900 dark:text-slate-100">
                  AI Response Quality
                </h3>
              </div>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                <MiniStat
                  label="Relevance"
                  value={
                    latestEval.retrieval_relevance !== null
                      ? `${latestEval.retrieval_relevance}%`
                      : "Unavailable"
                  }
                />
                <MiniStat
                  label="Faithfulness"
                  value={
                    latestEval.answer_faithfulness !== null
                      ? `${latestEval.answer_faithfulness}%`
                      : "Unavailable"
                  }
                />
                <MiniStat label="Latency" value={`${latestEval.latency_ms} ms`} />
                <MiniStat label="Model" value={latestEval.model_used} />
              </div>
            </section>
          )}
        </div>

        {/* Right: Product Docs + Retrieved Excerpts */}
        <aside className="space-y-5 lg:col-span-5">
          {/* Indexed Product Docs */}
          <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
            <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
              Product Documents ({docs.length})
            </h2>
            <p className="mb-3 text-[11px] text-slate-500 dark:text-slate-400">
              Only these documents are searched in this assistant.
            </p>

            {docsLoading ? (
              <p className="text-xs text-slate-400">Loading documents...</p>
            ) : docs.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50/70 p-4 text-center text-xs text-slate-400 dark:border-slate-700 dark:bg-slate-800/40">
                No product documents uploaded yet.
              </div>
            ) : (
              <div className="space-y-2">
                {docs.map((doc) => (
                  <div
                    key={doc.source_name}
                    className="flex items-center justify-between gap-2 rounded-xl border border-slate-100 bg-slate-50/70 p-3 dark:border-slate-800 dark:bg-slate-800/40"
                  >
                    <div className="flex min-w-0 items-center gap-2">
                      <FileText className="h-4 w-4 shrink-0 text-indigo-600" />
                      <div className="min-w-0">
                        <p className="truncate text-xs font-bold text-slate-800 dark:text-slate-200">
                          {doc.source_name}
                        </p>
                        <p className="text-[10px] text-slate-400">
                          {doc.chunks} chunk(s)
                        </p>
                      </div>
                    </div>

                    {confirmDeleteDoc === doc.source_name ? (
                      <button
                        type="button"
                        onClick={() => handleRemoveDoc(doc.source_name)}
                        className="rounded-lg bg-red-600 px-2.5 py-1 text-[10px] font-bold text-white"
                      >
                        Confirm
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteDoc(doc.source_name)}
                        className="rounded-lg p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600"
                        aria-label={`Remove ${doc.source_name}`}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Retrieved Excerpts */}
          <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
            <h2 className="mb-2.5 text-sm font-bold text-slate-900 dark:text-slate-100">
              Retrieved Document Excerpts
            </h2>
            {retrievedChunks.length === 0 ? (
              <p className="text-xs text-slate-400">
                Ask a question to inspect matching product documentation
                excerpts here.
              </p>
            ) : (
              <div className="max-h-72 space-y-2.5 overflow-y-auto pr-1">
                {retrievedChunks.map((chunk) => (
                  <div
                    key={chunk.id}
                    className="rounded-xl border border-indigo-100/80 bg-slate-50/70 p-3 text-xs dark:border-slate-800 dark:bg-slate-800/50"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-indigo-600 dark:text-indigo-400">
                        {chunk.id} · {chunk.source_name}
                      </span>
                      <span className="rounded-full bg-indigo-100 px-2 py-0.5 text-[10px] font-bold text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300">
                        {Math.round(chunk.score * 100)}%
                      </span>
                    </div>
                    <p className="mt-1.5 text-[11px] leading-relaxed text-slate-700 dark:text-slate-300">
                      {chunk.text}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}

function MiniStat({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="rounded-xl border border-slate-100 bg-slate-50/70 p-2 dark:border-slate-800 dark:bg-slate-800/50">
      <p className="text-[10px] font-semibold text-slate-400">{label}</p>
      <p className="mt-0.5 truncate text-[11px] font-bold text-slate-800 dark:text-slate-100">
        {value}
      </p>
    </div>
  );
}
