"use client";

import React, { useEffect, useState } from "react";
import { FileText, Sparkles, Clock } from "lucide-react";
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

export default function HistoryPage() {
  const { user } = useAuth();
  const { t } = useSettings();
  const [batches, setBatches] = useState<BatchSummary[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchBatches = async () => {
      try {
        const emailParam = user?.email
          ? `?user_email=${encodeURIComponent(user.email)}`
          : "";
        const res = await fetch(`${API_URL}/api/feedback/batches${emailParam}`);
        if (res.ok) {
          const data = await res.json();
          setBatches(data);
        }
      } catch {
        // backend may not be running yet
      } finally {
        setLoading(false);
      }
    };
    fetchBatches();
  }, [user?.email]);

  return (
    <div className="w-full space-y-6">
      <div>
        <h1 className="text-xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
          {t.historyTitle}
        </h1>
        <p className="text-xs text-slate-500 dark:text-slate-400 sm:text-sm">
          {t.historySubtitle}
        </p>
      </div>

      {loading ? (
        <div className="rounded-2xl border border-slate-200/80 bg-white p-10 text-center text-xs text-slate-500 dark:border-slate-800 dark:bg-slate-900">
          Loading saved analyses from NeonDB...
        </div>
      ) : batches.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-slate-200/80 bg-white px-6 py-16 text-center shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400">
            <FileText className="h-6 w-6" />
          </div>
          <h2 className="text-base font-semibold text-slate-800 dark:text-slate-200">
            No reports generated yet
          </h2>
          <p className="mt-1 max-w-sm text-sm text-slate-500 dark:text-slate-400">
            Complete a feedback analysis in Feedback Hub to save and view your
            analyses here.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {batches.map((b) => (
            <div
              key={b.id}
              className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                    {b.source_name}
                  </h2>
                  <p className="mt-0.5 flex items-center gap-1 text-[11px] text-slate-400">
                    <Clock className="h-3 w-3" />
                    {new Date(b.created_at).toLocaleString()}
                  </p>
                </div>
                <span className="inline-flex items-center gap-1 rounded-full bg-indigo-50 px-2.5 py-0.5 text-[10px] font-semibold text-indigo-600 dark:bg-indigo-950/60 dark:text-indigo-300">
                  <Sparkles className="h-3 w-3" />
                  {b.model_used}
                </span>
              </div>

              <div className="mt-4 grid grid-cols-4 gap-2 text-center">
                <div className="rounded-xl bg-slate-50 p-2 dark:bg-slate-800/60">
                  <p className="text-[10px] text-slate-400">Total</p>
                  <p className="text-sm font-bold text-slate-800 dark:text-slate-100">
                    {b.total}
                  </p>
                </div>
                <div className="rounded-xl bg-emerald-50 p-2 dark:bg-emerald-950/40">
                  <p className="text-[10px] text-emerald-600">Positive</p>
                  <p className="text-sm font-bold text-emerald-700 dark:text-emerald-300">
                    {b.positive}
                  </p>
                </div>
                <div className="rounded-xl bg-red-50 p-2 dark:bg-red-950/40">
                  <p className="text-[10px] text-red-600">Negative</p>
                  <p className="text-sm font-bold text-red-700 dark:text-red-300">
                    {b.negative}
                  </p>
                </div>
                <div className="rounded-xl bg-slate-50 p-2 dark:bg-slate-800/60">
                  <p className="text-[10px] text-slate-400">Neutral</p>
                  <p className="text-sm font-bold text-slate-700 dark:text-slate-300">
                    {b.neutral}
                  </p>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
