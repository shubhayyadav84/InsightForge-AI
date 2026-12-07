"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import {
  ArrowUpRight,
  BarChart3,
  Bot,
  BookOpen,
  FileCheck2,
  ShieldCheck,
  Layers,
  Search,
  Clock,
  Cpu,
  Database,
  FileDown,
  Zap,
  ChevronDown,
  UploadCloud,
  Play,
  Pause,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";

const HERO_WORDS = [
  "effortlessly.",
  "with evidence.",
  "in seconds.",
  "intelligently.",
];

type DemoStepId = "upload" | "analytics" | "planner" | "report";

const DEMO_STEPS: Array<{
  id: DemoStepId;
  label: string;
  stepNum: string;
  caption: string;
}> = [
  {
    id: "upload",
    label: "1. Upload File",
    stepNum: "Step 1",
    caption: "Upload CSV, JSON, or TXT customer feedback to begin analysis.",
  },
  {
    id: "analytics",
    label: "2. Analytics",
    stepNum: "Step 2",
    caption: "View sentiment distribution, aspect scores, and semantic clusters.",
  },
  {
    id: "planner",
    label: "3. Planner & RAG",
    stepNum: "Step 3",
    caption: "4-agent prioritization & grounded RAG Q&A with evidence citations.",
  },
  {
    id: "report",
    label: "4. Final Report",
    stepNum: "Step 4",
    caption: "Auto-validated requirements, 4-phase roadmap & PDF export.",
  },
];

const DARK_TABS = [
  {
    id: "sentiment",
    label: "Sentiment & Aspect Engine",
    endpoint: "api.insightforge.ai/v1/feedback/analyze",
    summary: "Processed 75 customer feedback records across 6 product aspects",
    logs: [
      "[09:41:02] Ingesting dataset: customer_reviews_q4.csv (75 valid rows)",
      "[09:41:03] Aspect Extraction -> Checkout (24), Performance (19), UI/UX (16)",
      "[09:41:04] Semantic Clustering -> 5 priority clusters persisted to NeonDB",
      "[09:41:05] Analysis complete. Overall Positivity: 64% | High-Urgency Issues: 2",
    ],
  },
  {
    id: "planner",
    label: "4-Agent Product Planner",
    endpoint: "api.insightforge.ai/v1/planner/generate",
    summary: "Executed 4-agent workflow (Analyst → Researcher → Prioritizer → Writer)",
    logs: [
      "[09:41:08] [Feedback Analyst] Identified top friction: Checkout latency spikes",
      "[09:41:10] [Product Researcher] Linked 18 supporting customer excerpts",
      "[09:41:12] [Prioritizer] Scored FEAT-101 (Score: 92, High Impact, Low Effort)",
      "[09:41:14] [Requirements Writer] Drafted user stories & acceptance criteria",
    ],
  },
  {
    id: "rag",
    label: "RAG Knowledge Assistant",
    endpoint: "api.insightforge.ai/v1/rag/query",
    summary: "Retrieved top-k semantic chunks from Qdrant & NeonDB vector index",
    logs: [
      "[09:41:18] Query: 'What are customers saying about mobile checkout speed?'",
      "[09:41:19] Vector search -> 4 matching feedback chunks (relevance 0.89–0.94)",
      "[09:41:20] Synthesized grounded answer with exact record ID citations",
      "[09:41:21] Zero unsupported claims detected. Ready for strategy report.",
    ],
  },
  {
    id: "report",
    label: "Faithfulness & PDF Export",
    endpoint: "api.insightforge.ai/v1/evaluation/requirements",
    summary: "Validated approved requirements and compiled multi-page PDF report",
    logs: [
      "[09:41:25] Faithfulness Check -> FEAT-101: 96% Supported | FEAT-102: 92% Supported",
      "[09:41:26] Roadmap Sequenced -> Phase 1 (Critical), Phase 2 (High), Phase 3 (Medium)",
      "[09:41:27] Rendering Executive Strategy PDF with charts, tables & citations",
      "[09:41:28] Report RPT-24 ready for download.",
    ],
  },
];

const FOUR_CARDS = [
  {
    step: "01",
    title: "Upload or write feedback",
    desc: "Drop any CSV, JSON, or TXT file — or paste customer reviews directly into Feedback Hub.",
    bg: "from-emerald-700 via-emerald-600 to-teal-700",
    seed: 1,
  },
  {
    step: "02",
    title: "Explore sentiment & clusters",
    desc: "Inspect aspect scores, positive vs. negative trends, and semantic issue clusters instantly.",
    bg: "from-indigo-700 via-indigo-600 to-violet-700",
    seed: 2,
  },
  {
    step: "03",
    title: "Run 4-agent planning & RAG",
    desc: "Query evidence with RAG while AI agents score priorities and draft user stories.",
    bg: "from-blue-700 via-blue-600 to-indigo-700",
    seed: 3,
  },
  {
    step: "04",
    title: "Export final strategy PDF",
    desc: "Review faithfulness validation, 4-phase roadmap, and download an executive-ready PDF.",
    bg: "from-sky-700 via-blue-700 to-indigo-800",
    seed: 4,
  },
];

function ParticleConstellationCanvas({ seed }: { seed: number }) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let animId = 0;
    const count = 34;
    const maxDist = 92;

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      const dpr = window.devicePixelRatio || 1;
      canvas.width = Math.max(1, Math.floor(rect.width * dpr));
      canvas.height = Math.max(1, Math.floor(rect.height * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);

    const rect0 = canvas.getBoundingClientRect();
    const w0 = rect0.width || 280;
    const h0 = rect0.height || 360;

    // Deterministic-ish initial spread with gentle drift
    const particles = Array.from({ length: count }, (_, i) => {
      const angle = ((i * 137.5 + seed * 47) % 360) * (Math.PI / 180);
      const speed = 0.28 + ((i + seed) % 4) * 0.08;
      return {
        x: (((i * 73 + seed * 31) % 97) / 97) * w0,
        y: (((i * 53 + seed * 19) % 89) / 89) * h0,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        r: i % 3 === 0 ? 2 : 1.4,
      };
    });

    const tick = () => {
      const rect = canvas.getBoundingClientRect();
      const w = rect.width || w0;
      const h = rect.height || h0;
      ctx.clearRect(0, 0, w, h);

      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        p.x += p.vx;
        p.y += p.vy;
        if (p.x <= 0 || p.x >= w) p.vx *= -1;
        if (p.y <= 0 || p.y >= h) p.vy *= -1;
        p.x = Math.max(0, Math.min(w, p.x));
        p.y = Math.max(0, Math.min(h, p.y));
      }

      // Draw proximity mesh lines across whole box
      for (let i = 0; i < particles.length; i++) {
        for (let j = i + 1; j < particles.length; j++) {
          const dx = particles[i].x - particles[j].x;
          const dy = particles[i].y - particles[j].y;
          const dist = Math.hypot(dx, dy);
          if (dist < maxDist) {
            const alpha = (1 - dist / maxDist) * 0.42;
            ctx.strokeStyle = `rgba(255, 255, 255, ${alpha.toFixed(3)})`;
            ctx.lineWidth = 0.75;
            ctx.beginPath();
            ctx.moveTo(particles[i].x, particles[i].y);
            ctx.lineTo(particles[j].x, particles[j].y);
            ctx.stroke();
          }
        }
      }

      // Draw glowing nodes
      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        ctx.fillStyle = "rgba(255, 255, 255, 0.78)";
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();
      }

      animId = requestAnimationFrame(tick);
    };

    animId = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(animId);
      ro.disconnect();
    };
  }, [seed]);

  return (
    <canvas
      ref={canvasRef}
      className="pointer-events-none absolute inset-0 h-full w-full"
    />
  );
}

const FAQS = [
  {
    tag: "Feedback ingestion",
    q: "What types of customer feedback can InsightForge AI analyze?",
    a: "You can upload CSV, JSON, or TXT files or paste raw reviews, app store feedback, support tickets, or survey responses directly. It works for both digital products (SaaS, mobile apps, websites) and physical products.",
  },
  {
    tag: "Multi-agent planner",
    q: "How does the 4-Agent Product Planner prioritize features?",
    a: "Four specialized stages — Feedback Analyst, Product Researcher, Prioritizer, and Requirements Writer — cluster customer pain points, score impact vs. effort, and generate structured user stories with acceptance criteria.",
  },
  {
    tag: "RAG & evidence",
    q: "How does the Knowledge Assistant avoid hallucinations?",
    a: "Every answer is grounded in retrieved chunks from your uploaded feedback and product documentation, returning source citations and running automated faithfulness validation on approved requirements.",
  },
  {
    tag: "Executive reporting",
    q: "What is included in the Final Product Strategy PDF?",
    a: "The multi-page PDF includes executive KPIs, sentiment distribution, aspect-based scores, semantic clusters, AI insights, RAG Q&A findings, approved requirements, faithfulness scores, and the 4-phase roadmap.",
  },
  {
    tag: "Saved history",
    q: "Are my analyses saved so I can revisit them later?",
    a: "Yes. Every completed analysis batch and linked product plan is persisted in NeonDB PostgreSQL and accessible anytime in History & Reports.",
  },
];

export default function LandingPage() {
  const { user } = useAuth();
  const demoRef = useRef<HTMLDivElement | null>(null);

  const [scrolled, setScrolled] = useState(false);
  const [wordIndex, setWordIndex] = useState(0);
  const [typedText, setTypedText] = useState(HERO_WORDS[0]);
  const [isDeleting, setIsDeleting] = useState(false);

  const [previewStep, setPreviewStep] = useState<DemoStepId>("upload");
  const [demoPlaying, setDemoPlaying] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(100);
  const [activeDarkTab, setActiveDarkTab] = useState(DARK_TABS[0].id);
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  // Full-width header at top -> shrink into floating pill on scroll
  useEffect(() => {
    const onScroll = () => {
      setScrolled(window.scrollY > 36);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  // Smooth typewriter cycling animation on hero headline
  useEffect(() => {
    const fullWord = HERO_WORDS[wordIndex];
    const timeout = setTimeout(
      () => {
        if (!isDeleting) {
          if (typedText.length < fullWord.length) {
            setTypedText(fullWord.slice(0, typedText.length + 1));
          } else {
            setTimeout(() => setIsDeleting(true), 1400);
          }
        } else {
          if (typedText.length > 0) {
            setTypedText(fullWord.slice(0, typedText.length - 1));
          } else {
            setIsDeleting(false);
            setWordIndex((prev) => (prev + 1) % HERO_WORDS.length);
          }
        }
      },
      isDeleting ? 45 : 85
    );
    return () => clearTimeout(timeout);
  }, [typedText, isDeleting, wordIndex]);

  // Live animated walkthrough when demoPlaying is true
  useEffect(() => {
    if (!demoPlaying) return;
    const order: DemoStepId[] = ["upload", "analytics", "planner", "report"];
    const timer = setInterval(() => {
      setPreviewStep((prev) => {
        const nextIdx = (order.indexOf(prev) + 1) % order.length;
        return order[nextIdx];
      });
    }, 2800);
    return () => clearInterval(timer);
  }, [demoPlaying]);

  // Animate upload bar whenever upload step activates
  useEffect(() => {
    if (previewStep !== "upload") return;
    setUploadProgress(18);
    const t1 = setTimeout(() => setUploadProgress(65), 250);
    const t2 = setTimeout(() => setUploadProgress(100), 650);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
    };
  }, [previewStep]);

  const handleStartLiveDemo = () => {
    setPreviewStep("upload");
    setDemoPlaying(true);
    demoRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
  };

  const currentDarkTab =
    DARK_TABS.find((t) => t.id === activeDarkTab) || DARK_TABS[0];

  const getStartedHref = user ? "/feedback-hub" : "/login?mode=signup";
  const dashboardHref = user ? "/dashboard" : "/login";
  const currentDemoMeta =
    DEMO_STEPS.find((s) => s.id === previewStep) || DEMO_STEPS[0];

  return (
    <div className="min-h-screen bg-white text-slate-900">
      {/* HEADER: Full-width at top, smoothly shrinks into floating pill on scroll */}
      <header
        className="sticky top-0 z-40 w-full transition-all duration-500 ease-out"
        style={{
          paddingTop: scrolled ? "12px" : "0px",
          paddingLeft: scrolled ? "16px" : "0px",
          paddingRight: scrolled ? "16px" : "0px",
        }}
      >
        <nav
          className={`mx-auto flex w-full items-center justify-between transition-all duration-500 ease-out ${
            scrolled
              ? "rounded-2xl border border-slate-200/90 bg-white/95 px-5 py-2.5 shadow-md backdrop-blur-md"
              : "rounded-none border-b border-slate-200/70 bg-white/95 px-6 py-3.5 backdrop-blur-sm lg:px-12"
          }`}
          style={{
            maxWidth: scrolled ? "1024px" : "100%",
          }}
        >
          <Link href="/" className="flex items-center gap-2.5">
            <div className="relative h-8 w-8 overflow-hidden rounded-lg border border-slate-200 bg-white">
              <Image
                src="/logo.png"
                alt="InsightForge AI"
                fill
                sizes="32px"
                className="object-contain"
                priority
              />
            </div>
            <span className="text-sm font-bold tracking-tight text-slate-900">
              InsightForge AI
            </span>
          </Link>

          <div className="hidden items-center gap-6 text-xs font-medium text-slate-600 md:flex">
            <a href="#features" className="hover:text-blue-600 transition">
              Features
            </a>
            <a href="#agents" className="hover:text-blue-600 transition">
              AI Agents
            </a>
            <button
              type="button"
              onClick={handleStartLiveDemo}
              className="hover:text-blue-600 transition cursor-pointer"
            >
              How It Works
            </button>
            <a href="#capabilities" className="hover:text-blue-600 transition">
              Capabilities
            </a>
            <a href="#faq" className="hover:text-blue-600 transition">
              FAQ
            </a>
          </div>

          <div className="flex items-center gap-2.5">
            <Link
              href={dashboardHref}
              className="rounded-lg px-3 py-1.5 text-xs font-semibold text-slate-600 transition hover:bg-slate-100 hover:text-slate-900"
            >
              {user ? "Dashboard" : "Log in"}
            </Link>
            <Link
              href={getStartedHref}
              className="inline-flex items-center gap-1 rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-blue-700"
            >
              {user ? "Open Workspace" : "Get Started"}
            </Link>
          </div>
        </nav>
      </header>

      {/* HERO SECTION (Clean Blue Theme matching reference) */}
      <section className="relative overflow-hidden bg-gradient-to-b from-[#e8f1ff] via-[#f4f8ff] to-white pb-16 pt-12">
        <div className="mx-auto max-w-6xl px-4 text-center">
          <div className="animate-fade-up inline-flex items-center gap-2 rounded-full border border-blue-200/80 bg-white/90 px-3.5 py-1 text-[11px] font-bold uppercase tracking-wider text-blue-600 shadow-2xs">
            <span className="h-1.5 w-1.5 rounded-full bg-blue-600" />
            Live Feedback Intelligence · Workspace Ready
          </div>

          <h1 className="animate-fade-up mx-auto mt-5 max-w-4xl text-3xl font-extrabold tracking-tight text-slate-900 sm:text-5xl">
            Turn customer feedback into strategy{" "}
            <span className="text-blue-600">
              {typedText}
              <span className="animate-caret ml-0.5 inline-block font-light text-blue-500">
                |
              </span>
            </span>
          </h1>

          <p className="animate-fade-up mt-4 text-base font-medium text-slate-600 sm:text-lg">
            Zero guesswork for{" "}
            <span className="font-semibold text-blue-600">
              your product roadmap
            </span>
          </p>

          <p className="animate-fade-up mx-auto mt-3 max-w-2xl text-xs leading-relaxed text-slate-500 sm:text-sm">
            Aspect-based sentiment analysis, semantic clustering, RAG-grounded
            knowledge search, and multi-agent requirements planning — all in one
            unified workspace before you build.
          </p>

          <div className="animate-fade-up mt-7 flex flex-wrap items-center justify-center gap-3">
            <Link
              href={getStartedHref}
              className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-6 py-3 text-xs font-bold text-white shadow-md shadow-blue-600/20 transition hover:-translate-y-0.5 hover:bg-blue-700"
            >
              Get Started
              <ArrowUpRight className="h-4 w-4" />
            </Link>
            <button
              type="button"
              onClick={handleStartLiveDemo}
              className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-6 py-3 text-xs font-semibold text-slate-700 shadow-xs transition hover:bg-slate-50"
            >
              <Play className="h-3.5 w-3.5 text-blue-600" />
              View Demo
            </button>
          </div>

          {/* 4 Hero Metrics */}
          <div className="mx-auto mt-10 grid max-w-2xl grid-cols-2 gap-6 sm:grid-cols-4">
            <div>
              <p className="text-2xl font-extrabold text-slate-900">4 Agents</p>
              <p className="mt-0.5 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                Product Planner
              </p>
            </div>
            <div>
              <p className="text-2xl font-extrabold text-slate-900">&lt; 5s</p>
              <p className="mt-0.5 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                Cluster Analysis
              </p>
            </div>
            <div>
              <p className="text-2xl font-extrabold text-slate-900">RAG</p>
              <p className="mt-0.5 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                Grounded Search
              </p>
            </div>
            <div>
              <p className="text-2xl font-extrabold text-slate-900">100%</p>
              <p className="mt-0.5 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                Evidence-Backed
              </p>
            </div>
          </div>

          {/* Interactive Live Product Preview Frame */}
          <div
            id="live-demo"
            ref={demoRef}
            className="relative mx-auto mt-12 max-w-5xl"
          >
            <div className="animate-border-glow rounded-2xl bg-gradient-to-r from-blue-400 via-indigo-400 to-rose-400 p-[1.5px] shadow-xl">
              <div className="overflow-hidden rounded-[15px] bg-white text-left">
                {/* Preview Top Bar */}
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 bg-slate-50/80 px-4 py-2.5 text-xs">
                  <div className="flex items-center gap-2">
                    <span className="h-2.5 w-2.5 rounded-full bg-rose-400" />
                    <span className="h-2.5 w-2.5 rounded-full bg-amber-400" />
                    <span className="h-2.5 w-2.5 rounded-full bg-emerald-400" />
                    <span className="ml-2 font-semibold text-slate-700">
                      InsightForge AI — Live Walkthrough
                    </span>
                    <button
                      type="button"
                      onClick={() => setDemoPlaying((p) => !p)}
                      className="ml-2 inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[10px] font-bold text-emerald-700 transition hover:bg-emerald-100"
                    >
                      {demoPlaying ? (
                        <>
                          <Pause className="h-2.5 w-2.5" />
                          Pause Demo
                        </>
                      ) : (
                        <>
                          <Play className="h-2.5 w-2.5" />
                          Play Demo
                        </>
                      )}
                    </button>
                  </div>

                  <div className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-200/60 p-0.5">
                    {DEMO_STEPS.map((st) => (
                      <button
                        key={st.id}
                        type="button"
                        onClick={() => {
                          setDemoPlaying(false);
                          setPreviewStep(st.id);
                        }}
                        className={`rounded-md px-2.5 py-1 text-[11px] font-semibold transition ${
                          previewStep === st.id
                            ? "bg-white text-indigo-600 shadow-2xs"
                            : "text-slate-600 hover:text-slate-900"
                        }`}
                      >
                        {st.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Live Step Progress Banner */}
                <div className="flex items-center justify-between border-b border-slate-100 bg-gradient-to-r from-emerald-50/60 via-indigo-50/40 to-purple-50/40 px-5 py-2 text-[11px] text-slate-600">
                  <span>
                    <strong className="text-indigo-700">
                      {currentDemoMeta.stepNum}:
                    </strong>{" "}
                    {currentDemoMeta.caption}
                  </span>
                  <div className="hidden items-center gap-1.5 sm:flex">
                    {DEMO_STEPS.map((st) => (
                      <span
                        key={st.id}
                        className={`h-1.5 rounded-full transition-all ${
                          previewStep === st.id
                            ? "w-6 bg-emerald-600"
                            : "w-2 bg-slate-300"
                        }`}
                      />
                    ))}
                  </div>
                </div>

                {/* Preview Body */}
                <div className="grid grid-cols-1 gap-4 p-5 md:grid-cols-12">
                  {/* Mock Sidebar */}
                  <div className="hidden space-y-1.5 border-r border-slate-100 pr-4 md:col-span-3 md:block">
                    <p className="px-2 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                      Workflow Steps
                    </p>
                    {DEMO_STEPS.map((st) => (
                      <button
                        key={st.id}
                        type="button"
                        onClick={() => {
                          setDemoPlaying(false);
                          setPreviewStep(st.id);
                        }}
                        className={`w-full rounded-lg px-2.5 py-1.5 text-left text-xs font-medium transition ${
                          previewStep === st.id
                            ? "bg-indigo-50 font-semibold text-indigo-600"
                            : "text-slate-500 hover:bg-slate-50"
                        }`}
                      >
                        {st.label}
                      </button>
                    ))}
                  </div>

                  {/* Dynamic Interactive Preview Content */}
                  <div className="min-h-[210px] md:col-span-9">
                    {previewStep === "upload" && (
                      <div className="animate-fade-up flex h-full flex-col justify-center rounded-xl border-2 border-dashed border-emerald-200 bg-emerald-50/30 p-6 text-center">
                        <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700">
                          <UploadCloud className="h-5 w-5" />
                        </div>
                        <p className="mt-2.5 text-xs font-bold text-slate-900">
                          Uploading: customer_feedback_q4.csv (75 records)
                        </p>
                        <div className="mx-auto mt-3 h-2 w-full max-w-sm overflow-hidden rounded-full bg-slate-200">
                          <div
                            className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-teal-600 transition-all duration-500"
                            style={{ width: `${uploadProgress}%` }}
                          />
                        </div>
                        <p className="mt-2 text-[11px] font-medium text-emerald-700">
                          {uploadProgress === 100
                            ? "✓ File parsed & ready — launching sentiment & aspect extraction..."
                            : "Parsing CSV rows & cleaning text..."}
                        </p>
                      </div>
                    )}

                    {previewStep === "analytics" && (
                      <div className="animate-fade-up space-y-4">
                        <div className="grid grid-cols-3 gap-3">
                          <div className="rounded-xl border border-emerald-200/70 bg-emerald-50/40 p-3">
                            <p className="text-[10px] font-bold uppercase text-emerald-700">
                              Positive
                            </p>
                            <p className="mt-1 text-lg font-extrabold text-emerald-600">
                              64%
                            </p>
                          </div>
                          <div className="rounded-xl border border-rose-200/70 bg-rose-50/40 p-3">
                            <p className="text-[10px] font-bold uppercase text-rose-700">
                              Negative
                            </p>
                            <p className="mt-1 text-lg font-extrabold text-rose-600">
                              22%
                            </p>
                          </div>
                          <div className="rounded-xl border border-indigo-200/70 bg-indigo-50/40 p-3">
                            <p className="text-[10px] font-bold uppercase text-indigo-700">
                              Clusters
                            </p>
                            <p className="mt-1 text-lg font-extrabold text-indigo-600">
                              5 Active
                            </p>
                          </div>
                        </div>
                        <div className="rounded-xl border border-slate-200 p-3.5">
                          <p className="text-xs font-bold text-slate-800">
                            Top Extracted Aspects
                          </p>
                          <div className="mt-2.5 space-y-2">
                            {[
                              { name: "Checkout & Payments", pct: 78, color: "bg-indigo-600" },
                              { name: "Mobile App Performance", pct: 54, color: "bg-emerald-500" },
                              { name: "Search & Filtering", pct: 66, color: "bg-purple-500" },
                            ].map((bar) => (
                              <div key={bar.name} className="space-y-1">
                                <div className="flex justify-between text-[11px] text-slate-600">
                                  <span>{bar.name}</span>
                                  <span className="font-semibold">{bar.pct}%</span>
                                </div>
                                <div className="h-1.5 w-full rounded-full bg-slate-100">
                                  <div
                                    className={`h-1.5 rounded-full transition-all duration-700 ${bar.color}`}
                                    style={{ width: `${bar.pct}%` }}
                                  />
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>
                      </div>
                    )}

                    {previewStep === "planner" && (
                      <div className="animate-fade-up space-y-3">
                        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                          {[
                            "Feedback Analyst",
                            "Product Researcher",
                            "Prioritizer",
                            "Requirements Writer",
                          ].map((agent) => (
                            <div
                              key={agent}
                              className="rounded-lg border border-emerald-200 bg-emerald-50/70 px-2.5 py-2 text-[11px] font-semibold text-emerald-700"
                            >
                              ✓ {agent}
                            </div>
                          ))}
                        </div>
                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                          <div className="rounded-xl border border-slate-200 p-3">
                            <div className="flex items-center justify-between">
                              <span className="rounded bg-indigo-50 px-2 py-0.5 text-[10px] font-bold text-indigo-600">
                                FEAT-101 · Score 92
                              </span>
                              <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-700">
                                Approved
                              </span>
                            </div>
                            <p className="mt-2 text-xs font-bold text-slate-900">
                              Optimize Checkout Latency
                            </p>
                            <p className="mt-1 text-[11px] text-slate-500">
                              As a buyer, I want checkout under 500ms so orders
                              never stall.
                            </p>
                          </div>

                          <div className="rounded-xl border border-purple-200 bg-purple-50/40 p-3 text-xs">
                            <p className="text-[10px] font-bold uppercase text-purple-700">
                              RAG Knowledge Assistant
                            </p>
                            <p className="mt-1.5 font-semibold text-slate-800">
                              &ldquo;What do users say about checkout?&rdquo;
                            </p>
                            <p className="mt-1 text-[11px] text-slate-600">
                              18 records report slow payment retries on mobile
                              (#FB-12, #FB-29).
                            </p>
                          </div>
                        </div>
                      </div>
                    )}

                    {previewStep === "report" && (
                      <div className="animate-fade-up space-y-3">
                        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-200 bg-emerald-50/40 p-3.5">
                          <div>
                            <span className="text-[10px] font-bold uppercase text-emerald-700">
                              ✓ Validation Complete · 95% Faithfulness
                            </span>
                            <p className="text-xs font-bold text-slate-900">
                              Final Product Strategy Report (RPT-24)
                            </p>
                          </div>
                          <span className="inline-flex items-center gap-1.5 rounded-full bg-gradient-to-r from-indigo-600 to-purple-600 px-3.5 py-1.5 text-[11px] font-bold text-white">
                            <FileDown className="h-3.5 w-3.5" />
                            Download Final Report (PDF)
                          </span>
                        </div>
                        <div className="grid grid-cols-2 gap-2.5 text-[11px]">
                          <div className="rounded-xl border border-slate-200 p-3">
                            <p className="font-bold text-slate-900">
                              Phase 1 (Critical — Score 85+)
                            </p>
                            <p className="mt-0.5 text-slate-500">
                              FEAT-101: Optimize Checkout Latency
                            </p>
                          </div>
                          <div className="rounded-xl border border-slate-200 p-3">
                            <p className="font-bold text-slate-900">
                              Phase 2 (High-Priority — Score 70–84)
                            </p>
                            <p className="mt-0.5 text-slate-500">
                              FEAT-102: Mobile Dark Mode & Caching
                            </p>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* TECH STACK + VALUE PROP */}
      <section className="border-y border-slate-100 bg-white py-14">
        <div className="mx-auto max-w-5xl px-4 text-center">
          <p className="text-xs font-medium text-slate-400">
            InsightForge AI is built with industry-standard, high-performance
            tech
          </p>
          <div className="mt-6 grid grid-cols-2 gap-y-4 text-sm font-bold text-slate-800 sm:grid-cols-5">
            <span>Next.js</span>
            <span>FastAPI</span>
            <span>NeonDB</span>
            <span>PostgreSQL</span>
            <span>LangGraph</span>
            <span>Qdrant</span>
            <span>Tailwind CSS</span>
            <span>jsPDF</span>
            <span>TypeScript</span>
            <span>Python</span>
          </div>

          <div className="mt-16">
            <p className="text-xs font-semibold text-blue-600">
              Manual feedback spreadsheets are dead.
            </p>
            <h2 className="mt-2 text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
              No Evidence? No Roadmap.
            </h2>

            <div className="mt-10 grid grid-cols-1 gap-8 md:grid-cols-3">
              <div className="flex flex-col items-center space-y-2.5">
                <div className="flex h-11 w-11 items-center justify-center rounded-full bg-blue-50 text-blue-600">
                  <BarChart3 className="h-5 w-5" />
                </div>
                <p className="max-w-xs text-xs leading-relaxed text-slate-500">
                  Continuous aspect extraction and semantic clustering eliminate
                  blind spots across thousands of reviews.
                </p>
              </div>
              <div className="flex flex-col items-center space-y-2.5">
                <div className="flex h-11 w-11 items-center justify-center rounded-full bg-blue-50 text-blue-600">
                  <Zap className="h-5 w-5" />
                </div>
                <p className="max-w-xs text-xs leading-relaxed text-slate-500">
                  Multi-agent planning scores impact vs. effort and generates
                  traceable user stories in seconds.
                </p>
              </div>
              <div className="flex flex-col items-center space-y-2.5">
                <div className="flex h-11 w-11 items-center justify-center rounded-full bg-blue-50 text-blue-600">
                  <FileDown className="h-5 w-5" />
                </div>
                <p className="max-w-xs text-xs leading-relaxed text-slate-500">
                  Grounded faithfulness checks and one-click executive PDF
                  reports keep engineering and leadership aligned.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* DARK AI ASSISTANT & PIPELINE SECTION */}
      <section
        id="agents"
        className="relative overflow-hidden bg-[#0a0c12] py-20 text-white"
      >
        <div className="pointer-events-none absolute -left-32 top-10 h-80 w-80 rounded-full bg-emerald-600/15 blur-3xl" />
        <div className="pointer-events-none absolute -right-32 bottom-10 h-80 w-80 rounded-full bg-purple-600/20 blur-3xl" />

        <div className="relative mx-auto max-w-5xl px-4 text-center">
          <p className="text-xs font-medium text-emerald-400">
            Add evidence to every product decision
          </p>
          <h2 className="mt-2 text-2xl font-extrabold tracking-tight sm:text-4xl">
            Your AI Product Intelligence Assistant
          </h2>

          {/* Tabs */}
          <div className="mt-7 flex flex-wrap justify-center gap-2">
            {DARK_TABS.map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveDarkTab(tab.id)}
                className={`rounded-full px-4 py-1.5 text-xs font-medium transition ${
                  activeDarkTab === tab.id
                    ? "bg-white/15 text-white ring-1 ring-white/25"
                    : "text-slate-400 hover:text-white"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {/* Terminal Window */}
          <div className="mx-auto mt-8 max-w-3xl rounded-2xl border border-white/10 bg-[#11141d] p-5 text-left shadow-2xl">
            <div className="border-b border-white/10 pb-3">
              <p className="text-xs font-semibold text-slate-200">
                Pipeline Execution Telemetry
              </p>
              <p className="mt-1 text-[11px] text-slate-400">
                Active Endpoint:{" "}
                <span className="font-mono text-emerald-400">
                  {currentDarkTab.endpoint}
                </span>
              </p>
              <p className="mt-1 text-[11px] text-slate-400">
                Step Summary: {currentDarkTab.summary}
              </p>
            </div>

            <div className="mt-4">
              <p className="mb-2 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                Logs / Output Window
              </p>
              <div className="space-y-1.5 rounded-xl bg-[#090b10] p-4 font-mono text-[11px] text-slate-300">
                {currentDarkTab.logs.map((line, idx) => (
                  <p key={idx} className="leading-relaxed">
                    {line}
                  </p>
                ))}
              </div>
            </div>
          </div>

          {/* 3 Dark Metric Cards */}
          <div className="mx-auto mt-8 grid max-w-4xl grid-cols-1 gap-4 text-left md:grid-cols-3">
            <div className="rounded-2xl border border-emerald-500/25 bg-emerald-950/20 p-5">
              <p className="text-2xl font-extrabold text-emerald-400">
                &lt; 5 Seconds
              </p>
              <p className="mt-1 text-xs font-semibold text-slate-200">
                Instant Aspect & Cluster Extraction
              </p>
              <p className="mt-1 text-[11px] text-slate-400">
                Automated ingestion and sentiment scoring for CSV, JSON, and TXT
                feedback datasets.
              </p>
            </div>
            <div className="rounded-2xl border border-indigo-500/30 bg-indigo-950/30 p-5">
              <p className="text-2xl font-extrabold text-indigo-300">
                4 Agents
              </p>
              <p className="mt-1 text-xs font-semibold text-slate-200">
                Structured Planning Pipeline
              </p>
              <p className="mt-1 text-[11px] text-slate-400">
                Analyst, Researcher, Prioritizer, and Requirements Writer
                collaborate on every batch.
              </p>
            </div>
            <div className="rounded-2xl border border-purple-500/25 bg-purple-950/20 p-5">
              <p className="text-2xl font-extrabold text-purple-300">100%</p>
              <p className="mt-1 text-xs font-semibold text-slate-200">
                Evidence-Grounded Citations
              </p>
              <p className="mt-1 text-[11px] text-slate-400">
                Every requirement and RAG answer links directly back to customer
                feedback records.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* EDITORIAL STATEMENT + CAPABILITIES GRID */}
      <section id="features" className="bg-white py-20">
        <div className="mx-auto max-w-5xl px-4">
          <h2 className="mx-auto max-w-3xl text-2xl font-extrabold leading-snug tracking-tight text-slate-900 sm:text-4xl">
            With aspect-based sentiment, multi-agent scoring, and RAG-grounded
            answers, InsightForge AI keeps your team aligned{" "}
            <span className="text-slate-400">
              before your customers notice anything is wrong.
            </span>
          </h2>

          {/* 4 Bento Feature Cards */}
          <div
            id="capabilities"
            className="mt-12 grid grid-cols-1 gap-4 md:grid-cols-2"
          >
            {[
              {
                icon: Zap,
                tint: "bg-emerald-50 text-emerald-600",
                title: "Instant Feedback Analytics",
                desc: "Analyze sentiment distribution, product aspects, and emerging trends immediately on upload.",
              },
              {
                icon: Bot,
                tint: "bg-indigo-50 text-indigo-600",
                title: "Multi-Agent Product Planner",
                desc: "Score feature ideas by impact and effort, then generate acceptance criteria automatically.",
              },
              {
                icon: BookOpen,
                tint: "bg-purple-50 text-purple-600",
                title: "RAG Knowledge Assistant",
                desc: "Ask natural-language questions over your customer feedback and standalone product docs.",
              },
              {
                icon: FileCheck2,
                tint: "bg-amber-50 text-amber-600",
                title: "Executive PDF Strategy Reports",
                desc: "Validate approved requirements and export a polished multi-page PDF strategy report.",
              },
            ].map((card) => {
              const Icon = card.icon;
              return (
                <div
                  key={card.title}
                  className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-2xs transition hover:border-indigo-200 hover:shadow-sm"
                >
                  <div
                    className={`flex h-9 w-9 items-center justify-center rounded-xl ${card.tint}`}
                  >
                    <Icon className="h-4 w-4" />
                  </div>
                  <h3 className="mt-4 text-sm font-bold text-slate-900">
                    {card.title}
                  </h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-slate-500">
                    {card.desc}
                  </p>
                </div>
              );
            })}
          </div>

          {/* 8-Item Clean Border Matrix */}
          <div className="mt-8 grid grid-cols-1 overflow-hidden rounded-2xl border border-slate-200/80 sm:grid-cols-2 lg:grid-cols-4">
            {[
              {
                icon: BarChart3,
                color: "text-emerald-600",
                title: "Aspect-Based Sentiment",
                desc: "Pinpoint exact product strengths and friction areas across all feedback.",
              },
              {
                icon: Layers,
                color: "text-indigo-600",
                title: "Semantic Clustering",
                desc: "Group similar customer complaints and feature requests automatically.",
              },
              {
                icon: Cpu,
                color: "text-purple-600",
                title: "4-Agent Workflow",
                desc: "Structured analysis, research, prioritization, and story writing.",
              },
              {
                icon: Search,
                color: "text-sky-600",
                title: "Vector RAG Search",
                desc: "Retrieve supporting customer quotes with relevance scores.",
              },
              {
                icon: ShieldCheck,
                color: "text-emerald-600",
                title: "Faithfulness Validation",
                desc: "Automatically verify approved requirements against feedback evidence.",
              },
              {
                icon: FileDown,
                color: "text-indigo-600",
                title: "PDF Strategy Export",
                desc: "Download complete multi-page reports with charts and roadmaps.",
              },
              {
                icon: Database,
                color: "text-amber-600",
                title: "NeonDB Persistence",
                desc: "Every batch and product plan is archived in History & Reports.",
              },
              {
                icon: Clock,
                color: "text-purple-600",
                title: "Multi-Language UI",
                desc: "Switch workspace language across English, Hindi, Spanish, French & German.",
              },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.title}
                  className="border-b border-r border-slate-100 p-5 last:border-r-0"
                >
                  <Icon className={`h-4 w-4 ${item.color}`} />
                  <h4 className="mt-3 text-xs font-bold text-slate-900">
                    {item.title}
                  </h4>
                  <p className="mt-1 text-[11px] leading-relaxed text-slate-500">
                    {item.desc}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* FOUR STEPS ANIMATED CONSTELLATION CARDS */}
      <section
        id="four-steps"
        className="border-t border-slate-100 bg-gradient-to-b from-slate-50/60 to-white py-20"
      >
        <div className="mx-auto max-w-6xl px-4 text-center">
          <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-600">
            Up and running in minutes
          </p>
          <h2 className="mt-2 text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
            Four steps to smarter product decisions
          </h2>
          <p className="mt-2 text-xs text-slate-500">
            No complex setup. Upload your feedback dataset and move from raw
            data to a validated strategy PDF.
          </p>

          <div className="mt-10 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {FOUR_CARDS.map((card) => (
              <div
                key={card.step}
                className={`group relative flex h-88 flex-col justify-center overflow-hidden rounded-2xl bg-gradient-to-br ${card.bg} p-6 text-white shadow-md transition duration-300 hover:-translate-y-1.5 hover:shadow-xl`}
              >
                <ParticleConstellationCanvas seed={card.seed} />

                <div className="relative z-10 space-y-2 transition-transform duration-300 group-hover:scale-[1.02]">
                  <span className="inline-block rounded-full bg-white/15 px-2.5 py-0.5 text-[10px] font-bold backdrop-blur-xs">
                    STEP {card.step}
                  </span>
                  <h3 className="text-lg font-bold leading-snug">
                    {card.title}
                  </h3>
                  <p className="text-xs leading-relaxed text-white/90">
                    {card.desc}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* FAQ SECTION */}
      <section id="faq" className="border-t border-slate-100 bg-slate-50/40 py-20">
        <div className="mx-auto max-w-3xl px-4">
          <div className="text-center">
            <h2 className="text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
              Frequently Asked Questions
            </h2>
            <p className="mt-2 text-xs text-slate-500">
              Everything you need to know about InsightForge AI.
            </p>
          </div>

          <div className="mt-8 space-y-3">
            {FAQS.map((item, idx) => {
              const isOpen = openFaq === idx;
              return (
                <div
                  key={item.q}
                  className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-2xs"
                >
                  <button
                    type="button"
                    onClick={() => setOpenFaq(isOpen ? null : idx)}
                    className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left"
                  >
                    <div>
                      <span className="text-[10px] font-semibold uppercase tracking-wider text-emerald-600">
                        {item.tag}
                      </span>
                      <p className="mt-0.5 text-sm font-bold text-slate-900">
                        {item.q}
                      </p>
                    </div>
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-slate-500">
                      {isOpen ? "Close" : "Open"}
                      <ChevronDown
                        className={`h-4 w-4 transition-transform ${
                          isOpen ? "rotate-180" : ""
                        }`}
                      />
                    </span>
                  </button>
                  {isOpen && (
                    <div className="border-t border-slate-100 px-5 py-3.5 text-xs leading-relaxed text-slate-600">
                      {item.a}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* FOOTER (PUBLIC LINKS ONLY) */}
      <footer className="border-t border-slate-100 bg-slate-50/50 py-12">
        <div className="mx-auto grid max-w-6xl grid-cols-2 gap-8 px-4 md:grid-cols-5">
          <div className="col-span-2 space-y-3">
            <div className="flex items-center gap-2">
              <div className="relative h-7 w-7 overflow-hidden rounded-md border border-slate-200 bg-white">
                <Image
                  src="/logo.png"
                  alt="InsightForge AI"
                  fill
                  sizes="28px"
                  className="object-contain"
                />
              </div>
              <span className="text-sm font-bold text-slate-900">
                InsightForge AI
              </span>
            </div>
            <p className="max-w-xs text-xs leading-relaxed text-slate-500">
              AI-driven customer feedback intelligence, RAG knowledge search,
              and multi-agent product planning for modern teams.
            </p>
          </div>

          <div className="space-y-2 text-xs">
            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
              Platform
            </p>
            <div className="flex flex-col space-y-1.5 text-slate-600">
              <a href="#features" className="hover:text-indigo-600">
                Features
              </a>
              <a href="#agents" className="hover:text-indigo-600">
                AI Agents
              </a>
              <a href="#capabilities" className="hover:text-indigo-600">
                Capabilities
              </a>
            </div>
          </div>

          <div className="space-y-2 text-xs">
            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
              Overview
            </p>
            <div className="flex flex-col space-y-1.5 text-slate-600">
              <button
                type="button"
                onClick={handleStartLiveDemo}
                className="text-left hover:text-indigo-600"
              >
                Live Walkthrough
              </button>
              <a href="#four-steps" className="hover:text-indigo-600">
                Four Steps
              </a>
              <a href="#faq" className="hover:text-indigo-600">
                FAQ
              </a>
            </div>
          </div>

          <div className="space-y-2 text-xs">
            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
              Access
            </p>
            <div className="flex flex-col space-y-1.5 text-slate-600">
              <Link href="/login" className="hover:text-indigo-600">
                Log In
              </Link>
              <Link
                href="/login?mode=signup"
                className="hover:text-indigo-600"
              >
                Create Account
              </Link>
            </div>
          </div>
        </div>

        <div className="mx-auto mt-10 max-w-6xl border-t border-slate-200/70 px-4 pt-6 text-xs text-slate-400">
          © 2026 InsightForge AI. All rights reserved.
        </div>
      </footer>
    </div>
  );
}
