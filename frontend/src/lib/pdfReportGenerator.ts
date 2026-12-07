import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import { AnalysisResultPayload } from "@/components/AnalysisDashboard";
import { AgentTraceStep, PriorityFeature } from "@/components/PlannerAssistantWorkspace";

export interface ReportRagEntry {
  question: string;
  answer: string;
  citations: Array<{
    id: string;
    source_name: string;
    aspect: string;
    sentiment: string;
    score: number;
    text: string;
  }>;
}

export interface ReportEvalResult {
  overall_faithfulness: number | null;
  hallucinations_detected: number;
  results: Array<{
    id: string;
    title: string;
    faithfulness_score: number;
    evidence_count: number;
    status: string;
  }>;
}

export interface ReportBenchmarkEntry {
  provider: string;
  model: string;
  status: string;
  latency_ms: number | null;
  tokens_used: number | null;
  response_preview: string;
  error: string | null;
}

export interface FullStrategyReportData {
  reportId: string;
  generatedAt: string;
  analysis: AnalysisResultPayload;
  features: Array<PriorityFeature & { edited?: boolean }>;
  agentTrace: AgentTraceStep[];
  plannerModel: string | null;
  ragFindings: ReportRagEntry[];
  evalResult: ReportEvalResult | null;
  benchResult: ReportBenchmarkEntry[];
}

const NAVY: [number, number, number] = [15, 23, 42];
const INDIGO: [number, number, number] = [79, 70, 229];
const BLUE: [number, number, number] = [37, 99, 235];
const MUTED: [number, number, number] = [100, 116, 139];
const LIGHT_BG: [number, number, number] = [248, 250, 252];

async function loadLogoBase64(): Promise<string | null> {
  try {
    const res = await fetch("/logo.png");
    if (!res.ok) return null;
    const blob = await res.blob();
    return await new Promise((resolve) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(reader.result as string);
      reader.onerror = () => resolve(null);
      reader.readAsDataURL(blob);
    });
  } catch {
    return null;
  }
}

export interface ExecutiveSummaryDetails {
  narrative: string;
  strengths: string[];
  areasOfImprovement: string[];
  nextSteps: string[];
}

export function buildExecutiveSummaryDetails(
  data: FullStrategyReportData
): ExecutiveSummaryDetails {
  const { analysis, features } = data;
  const { summary, aspects, clusters, recommendations } = analysis;
  const approved = features.filter((f) => f.approved);
  const notApproved = features.filter((f) => !f.approved);
  const topAspect = aspects[0]?.aspect || "core product areas";
  const negAspects = aspects.filter((a) => a.sentiment === "negative");
  const posAspects = aspects.filter((a) => a.sentiment === "positive");
  const topCluster = clusters[0]?.cluster_name || "primary customer themes";
  const highPriorityClusters = clusters.filter((c) => c.priority === "High");
  const topRec = recommendations[0]?.title || "addressing top customer friction";

  const narrative = [
    `Across ${summary.total} analyzed customer feedback records from "${analysis.source_name}", overall sentiment is ${summary.positive_pct}% positive, ${summary.negative_pct}% negative, and ${summary.neutral_pct}% neutral.`,
    posAspects.length > 0
      ? `Customers highlighted strengths in ${posAspects.map((a) => a.aspect).slice(0, 2).join(" and ")}.`
      : `Key positive signals were observed around ${topAspect}.`,
    negAspects.length > 0
      ? `The most critical area of dissatisfaction centers on ${negAspects.map((a) => a.aspect).slice(0, 2).join(" and ")} alongside the "${topCluster}" cluster.`
      : `The most prominent recurring theme is "${topCluster}".`,
    `Multi-agent planning generated ${features.length} prioritized requirement(s), of which ${approved.length} have been approved for implementation, with a primary recommendation focused on ${topRec.toLowerCase()}.`,
  ].join(" ");

  const strengths: string[] =
    posAspects.length > 0
      ? posAspects
          .slice(0, 3)
          .map(
            (a) =>
              `${a.aspect}: ${a.sentiment_score}% sentiment score (${a.positive} positive mentions)`
          )
      : [
          `${summary.positive} positive feedback records (${summary.positive_pct}% share) across ${topAspect}`,
        ];

  const areasOfImprovement: string[] = [];
  negAspects.slice(0, 2).forEach((a) => {
    areasOfImprovement.push(
      `Resolve friction in ${a.aspect} (${a.negative} negative mentions, ${a.sentiment_score}% score)`
    );
  });
  highPriorityClusters.slice(0, 2).forEach((cl) => {
    areasOfImprovement.push(
      `Address "${cl.cluster_name}" cluster (${cl.count} records, ${cl.priority} priority)`
    );
  });
  if (areasOfImprovement.length === 0 && recommendations[0]) {
    areasOfImprovement.push(
      `${recommendations[0].title}: ${recommendations[0].explanation}`
    );
  }
  if (areasOfImprovement.length === 0) {
    areasOfImprovement.push(
      `Monitor neutral feedback (${summary.neutral_pct}%) to convert passive users into promoters`
    );
  }

  const nextSteps: string[] = [];
  if (approved.length > 0) {
    nextSteps.push(
      `Prioritize immediate sprint delivery for approved requirements: ${approved
        .slice(0, 3)
        .map((f) => `${f.id} (${f.title})`)
        .join(", ")}`
    );
  } else {
    nextSteps.push(
      `Review and approve top-scoring requirements in the Product Planner to lock Phase 1 & Phase 2 scope`
    );
  }
  recommendations.slice(0, 2).forEach((rec) => {
    nextSteps.push(`Execute recommendation: ${rec.title} (${rec.priority} priority)`);
  });
  if (notApproved.length > 0) {
    nextSteps.push(
      `Re-evaluate ${notApproved.length} not-yet-approved backlog item(s) after completing Phase 1 fixes`
    );
  }

  return { narrative, strengths, areasOfImprovement, nextSteps };
}

export function buildExecutiveNarrative(data: FullStrategyReportData): string {
  return buildExecutiveSummaryDetails(data).narrative;
}

export async function generateStrategyReportPdf(
  data: FullStrategyReportData
): Promise<void> {
  const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 15;
  const contentWidth = pageWidth - margin * 2;
  const logoData = await loadLogoBase64();

  const { analysis, features, agentTrace, ragFindings, evalResult, benchResult } = data;
  const approvedFeatures = features.filter((f) => f.approved);
  const issueCount = analysis.items.filter((i) => i.sentiment === "negative").length;
  const featureReqCount = analysis.items.filter(
    (i) => i.category.toLowerCase().includes("feature")
  ).length;

  let y = 18;

  const ensureSpace = (neededMm: number) => {
    if (y + neededMm > pageHeight - 20) {
      doc.addPage();
      y = 22;
    }
  };

  const addSectionHeading = (title: string, subtitle?: string) => {
    ensureSpace(18);
    doc.setFillColor(...INDIGO);
    doc.rect(margin, y, 2.5, 6.5, "F");
    doc.setFont("helvetica", "bold");
    doc.setFontSize(13);
    doc.setTextColor(...NAVY);
    doc.text(title, margin + 5, y + 5);
    y += 8.5;
    if (subtitle) {
      doc.setFont("helvetica", "normal");
      doc.setFontSize(9);
      doc.setTextColor(...MUTED);
      doc.text(subtitle, margin, y);
      y += 5;
    }
    y += 2;
  };

  // ==================== PAGE 1: COVER & EXECUTIVE SUMMARY ====================
  doc.setFillColor(...NAVY);
  doc.roundedRect(margin, y, contentWidth, 34, 3, 3, "F");

  if (logoData) {
    doc.addImage(logoData, "PNG", margin + 5, y + 5, 14, 14);
  }

  doc.setFont("helvetica", "bold");
  doc.setFontSize(17);
  doc.setTextColor(255, 255, 255);
  doc.text("Final Product Strategy Report", margin + (logoData ? 23 : 6), y + 12);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9.5);
  doc.setTextColor(203, 213, 225);
  doc.text(
    "InsightForge AI — AI-Driven Customer Feedback & Product Intelligence",
    margin + (logoData ? 23 : 6),
    y + 19
  );

  doc.setFontSize(8);
  doc.text(
    `Report ID: ${data.reportId}   |   Dataset: ${analysis.source_name}   |   Generated: ${data.generatedAt}`,
    margin + 5,
    y + 29
  );

  y += 42;

  // 8 Executive KPI Cards (2 rows x 4)
  const kpis = [
    { label: "Total Feedback", value: String(analysis.summary.total) },
    { label: "Positive %", value: `${analysis.summary.positive_pct}%` },
    { label: "Negative %", value: `${analysis.summary.negative_pct}%` },
    { label: "Neutral %", value: `${analysis.summary.neutral_pct}%` },
    { label: "Product Issues", value: String(issueCount) },
    { label: "Feature Requests", value: String(featureReqCount) },
    { label: "Generated Reqs", value: String(features.length) },
    { label: "Approved Reqs", value: String(approvedFeatures.length) },
  ];

  const cardW = (contentWidth - 9) / 4;
  kpis.forEach((k, idx) => {
    const col = idx % 4;
    const row = Math.floor(idx / 4);
    const cx = margin + col * (cardW + 3);
    const cy = y + row * 19;
    doc.setFillColor(...LIGHT_BG);
    doc.setDrawColor(226, 232, 240);
    doc.roundedRect(cx, cy, cardW, 16, 2, 2, "FD");

    doc.setFont("helvetica", "normal");
    doc.setFontSize(7.5);
    doc.setTextColor(...MUTED);
    doc.text(k.label, cx + 3, cy + 5.5);

    doc.setFont("helvetica", "bold");
    doc.setFontSize(12);
    doc.setTextColor(...NAVY);
    doc.text(k.value, cx + 3, cy + 12.5);
  });

  y += 44;

  // Executive Product Intelligence Summary
  addSectionHeading("Executive Product Intelligence Summary");
  const execSummary = buildExecutiveSummaryDetails(data);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9.5);
  doc.setTextColor(30, 41, 59);
  const splitNarrative = doc.splitTextToSize(execSummary.narrative, contentWidth - 6);
  doc.setFillColor(245, 243, 255);
  doc.roundedRect(margin, y, contentWidth, splitNarrative.length * 4.8 + 8, 2, 2, "F");
  doc.text(splitNarrative, margin + 3, y + 6);
  y += splitNarrative.length * 4.8 + 12;

  autoTable(doc, {
    startY: y,
    margin: { left: margin, right: margin },
    head: [["Key Product Strengths", "Areas of Improvement", "Recommended Next Steps"]],
    body: [
      [
        execSummary.strengths.map((s) => `• ${s}`).join("\n"),
        execSummary.areasOfImprovement.map((a) => `• ${a}`).join("\n"),
        execSummary.nextSteps.map((n) => `• ${n}`).join("\n"),
      ],
    ],
    headStyles: { fillColor: BLUE, textColor: 255, fontSize: 8.5 },
    bodyStyles: { fontSize: 8, textColor: NAVY, cellPadding: 3 },
    theme: "grid",
  });
  y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 10;

  // ==================== PAGE 2: FEEDBACK ANALYTICS & SENTIMENT ====================
  doc.addPage();
  y = 22;
  addSectionHeading(
    "Customer Feedback Analytics — Sentiment Distribution",
    `Data Quality: ${analysis.data_quality.total_uploaded} uploaded, ${analysis.data_quality.processed} processed, ${analysis.data_quality.duplicates} duplicates skipped, ${analysis.data_quality.processing_time_ms} ms`
  );

  // Visual Sentiment Bar Graphic
  const total = Math.max(analysis.summary.total, 1);
  const posW = (analysis.summary.positive / total) * contentWidth;
  const negW = (analysis.summary.negative / total) * contentWidth;
  const neuW = Math.max(0, contentWidth - posW - negW);

  if (posW > 0) {
    doc.setFillColor(16, 185, 129);
    doc.rect(margin, y, posW, 7, "F");
  }
  if (negW > 0) {
    doc.setFillColor(239, 68, 68);
    doc.rect(margin + posW, y, negW, 7, "F");
  }
  if (neuW > 0) {
    doc.setFillColor(100, 116, 139);
    doc.rect(margin + posW + negW, y, neuW, 7, "F");
  }
  y += 12;

  autoTable(doc, {
    startY: y,
    margin: { left: margin, right: margin },
    head: [["Sentiment", "Count", "Percentage"]],
    body: [
      ["Positive", String(analysis.summary.positive), `${analysis.summary.positive_pct}%`],
      ["Negative", String(analysis.summary.negative), `${analysis.summary.negative_pct}%`],
      ["Neutral", String(analysis.summary.neutral), `${analysis.summary.neutral_pct}%`],
    ],
    headStyles: { fillColor: INDIGO, textColor: 255, fontSize: 9 },
    bodyStyles: { fontSize: 8.5, textColor: NAVY },
    theme: "grid",
  });
  y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 10;

  // ==================== ASPECT-BASED SENTIMENT & CLUSTERS ====================
  addSectionHeading("Aspect-Based Sentiment Analysis");
  autoTable(doc, {
    startY: y,
    margin: { left: margin, right: margin },
    head: [["Product Aspect", "+Pos", "-Neg", "Score", "AI Explanation"]],
    body: analysis.aspects.map((a) => [
      a.aspect,
      String(a.positive),
      String(a.negative),
      `${a.sentiment_score}/100`,
      a.explanation,
    ]),
    headStyles: { fillColor: BLUE, textColor: 255, fontSize: 8.5 },
    bodyStyles: { fontSize: 8, textColor: NAVY },
    columnStyles: { 4: { cellWidth: 75 } },
    theme: "striped",
  });
  y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 10;

  addSectionHeading("Semantic Feedback Clusters");
  autoTable(doc, {
    startY: y,
    margin: { left: margin, right: margin },
    head: [["Cluster Name", "Records", "Sentiment", "Priority", "Keywords & Representative Example"]],
    body: analysis.clusters.map((c) => [
      c.cluster_name,
      `${c.count} (${c.percentage}%)`,
      c.dominant_sentiment,
      c.priority,
      `[${c.keywords.join(", ")}] "${c.items[0]?.text || ""}"`,
    ]),
    headStyles: { fillColor: INDIGO, textColor: 255, fontSize: 8.5 },
    bodyStyles: { fontSize: 8, textColor: NAVY },
    columnStyles: { 4: { cellWidth: 72 } },
    theme: "striped",
  });
  y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 10;

  // ==================== INSIGHTS, TRENDS & RECOMMENDATIONS ====================
  addSectionHeading("Key AI Insights (What AI Discovered)");
  autoTable(doc, {
    startY: y,
    margin: { left: margin, right: margin },
    head: [["Insight", "Aspect", "Evidence Count", "Supporting Evidence"]],
    body: analysis.insights.map((ins) => [
      `${ins.title}\n${ins.explanation}`,
      ins.aspect,
      String(ins.supporting_count),
      ins.evidence.slice(0, 2).map((e) => `"${e}"`).join("\n"),
    ]),
    headStyles: { fillColor: INDIGO, textColor: 255, fontSize: 8.5 },
    bodyStyles: { fontSize: 8, textColor: NAVY },
    theme: "grid",
  });
  y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 10;

  addSectionHeading("Emerging Trends");
  if (analysis.trends.has_timestamps && analysis.trends.series.length > 0) {
    autoTable(doc, {
      startY: y,
      margin: { left: margin, right: margin },
      head: [["Date", "Total", "Positive", "Negative", "Neutral"]],
      body: analysis.trends.series.map((t) => [
        t.date,
        String(t.total),
        String(t.positive),
        String(t.negative),
        String(t.neutral),
      ]),
      headStyles: { fillColor: BLUE, textColor: 255, fontSize: 8.5 },
      bodyStyles: { fontSize: 8, textColor: NAVY },
      theme: "striped",
    });
    y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 10;
  } else {
    doc.setFont("helvetica", "italic");
    doc.setFontSize(9);
    doc.setTextColor(...MUTED);
    doc.text(
      "Historical trend data not available (uploaded dataset does not contain usable timestamps).",
      margin,
      y
    );
    y += 10;
  }

  addSectionHeading("AI Recommendations");
  autoTable(doc, {
    startY: y,
    margin: { left: margin, right: margin },
    head: [["Recommendation", "Cluster / Aspect", "Priority", "Supporting Records"]],
    body: analysis.recommendations.map((r) => [
      `${r.title}\n${r.explanation}`,
      r.aspect_or_cluster,
      r.priority,
      String(r.supporting_count),
    ]),
    headStyles: { fillColor: INDIGO, textColor: 255, fontSize: 8.5 },
    bodyStyles: { fontSize: 8, textColor: NAVY },
    theme: "grid",
  });
  y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 10;

  // ==================== KNOWLEDGE ASSISTANT & RAG FINDINGS ====================
  addSectionHeading("Knowledge Assistant & RAG Findings");
  if (ragFindings.length > 0) {
    autoTable(doc, {
      startY: y,
      margin: { left: margin, right: margin },
      head: [["Question", "Grounded Answer", "Retrieved Citations"]],
      body: ragFindings.map((rf) => [
        rf.question,
        rf.answer,
        rf.citations
          .slice(0, 3)
          .map((c) => `[${c.id}] (${Math.round(c.score * 100)}%) ${c.text}`)
          .join("\n"),
      ]),
      headStyles: { fillColor: BLUE, textColor: 255, fontSize: 8.5 },
      bodyStyles: { fontSize: 7.8, textColor: NAVY },
      theme: "grid",
    });
    y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 10;
  } else {
    doc.setFont("helvetica", "italic");
    doc.setFontSize(9);
    doc.setTextColor(...MUTED);
    doc.text(
      "No Knowledge Assistant queries were submitted during this session.",
      margin,
      y
    );
    y += 10;
  }

  // ==================== MULTI-AGENT EXECUTION SUMMARY ====================
  addSectionHeading(
    "Agentic Product Planning & Execution Summary",
    `Planner Engine: ${data.plannerModel || "Not executed"}`
  );
  if (agentTrace.length > 0) {
    autoTable(doc, {
      startY: y,
      margin: { left: margin, right: margin },
      head: [["Agent", "Status", "Duration", "Execution Summary"]],
      body: agentTrace.map((t) => [
        t.agent,
        t.status,
        t.duration_ms < 1 ? "< 1 ms" : `${Math.round(t.duration_ms)} ms`,
        t.summary,
      ]),
      headStyles: { fillColor: INDIGO, textColor: 255, fontSize: 8.5 },
      bodyStyles: { fontSize: 8, textColor: NAVY },
      theme: "striped",
    });
    y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 10;
  }

  // ==================== FEATURE PRIORITIZATION & USER STORIES ====================
  addSectionHeading("Feature Prioritization & Impact Analysis");
  autoTable(doc, {
    startY: y,
    margin: { left: margin, right: margin },
    head: [["ID", "Feature Name", "Impact", "Effort", "Score", "Status"]],
    body: features.map((f) => [
      f.id,
      f.title,
      f.impact,
      f.effort,
      String(f.score),
      f.approved ? "Approved" : "Not Approved",
    ]),
    headStyles: { fillColor: BLUE, textColor: 255, fontSize: 8.5 },
    bodyStyles: { fontSize: 8, textColor: NAVY },
    theme: "grid",
  });
  y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 10;

  addSectionHeading("Generated User Stories & Acceptance Criteria");
  for (const feat of features) {
    ensureSpace(45);
    doc.setFillColor(...LIGHT_BG);
    doc.setDrawColor(203, 213, 225);
    const acLines = feat.acceptanceCriteria.map((ac, i) => `${i + 1}. ${ac}`);
    const storyLines = doc.splitTextToSize(`User Story: ${feat.userStory}`, contentWidth - 8);
    const acText = doc.splitTextToSize(
      `Acceptance Criteria:\n${acLines.join("\n")}`,
      contentWidth - 8
    );
    const boxH = 14 + storyLines.length * 4.2 + acText.length * 4.2;
    ensureSpace(boxH + 4);

    doc.roundedRect(margin, y, contentWidth, boxH, 2, 2, "FD");
    doc.setFont("helvetica", "bold");
    doc.setFontSize(9.5);
    doc.setTextColor(...NAVY);
    doc.text(
      `${feat.id}: ${feat.title}  [${feat.approved ? "APPROVED" : "NOT APPROVED"} · Score ${feat.score}]`,
      margin + 4,
      y + 6
    );

    doc.setFont("helvetica", "normal");
    doc.setFontSize(8.2);
    doc.setTextColor(51, 65, 85);
    doc.text(storyLines, margin + 4, y + 11.5);
    doc.text(acText, margin + 4, y + 12.5 + storyLines.length * 4.2);
    y += boxH + 5;
  }

  // ==================== VALIDATION, LLM COMPARISON & APPROVAL SUMMARY ====================
  addSectionHeading("Requirements Faithfulness & AI Validation");
  if (evalResult) {
    autoTable(doc, {
      startY: y,
      margin: { left: margin, right: margin },
      head: [["Req ID", "Faithfulness", "Evidence Count", "Validation Status"]],
      body: evalResult.results.map((r) => [
        r.id,
        `${r.faithfulness_score}%`,
        String(r.evidence_count),
        r.status,
      ]),
      headStyles: { fillColor: INDIGO, textColor: 255, fontSize: 8.5 },
      bodyStyles: { fontSize: 8, textColor: NAVY },
      theme: "grid",
    });
    y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 10;
  } else {
    doc.setFont("helvetica", "italic");
    doc.setFontSize(9);
    doc.setTextColor(...MUTED);
    doc.text("No requirements were approved for faithfulness validation prior to export.", margin, y);
    y += 10;
  }

  // ==================== ROADMAP & CONCLUSION ====================
  addSectionHeading(
    "Final Product Roadmap (AI-Suggested)",
    "Note: AI-suggested implementation sequence based on priority scores, not a confirmed delivery schedule."
  );
  const phase1 = approvedFeatures.filter((f) => f.score >= 85);
  const phase2 = approvedFeatures.filter((f) => f.score >= 70 && f.score < 85);
  const phase3 = approvedFeatures.filter((f) => f.score >= 55 && f.score < 70);
  const phase4 = features.filter((f) => !f.approved || f.score < 55);

  autoTable(doc, {
    startY: y,
    margin: { left: margin, right: margin },
    head: [["Phase", "Requirement IDs", "Focus & Justification"]],
    body: [
      [
        "Phase 1: Critical Improvements",
        phase1.map((f) => f.id).join(", ") || "None",
        phase1.map((f) => f.title).join("; ") || "No critical items queued",
      ],
      [
        "Phase 2: High-Priority Features",
        phase2.map((f) => f.id).join(", ") || "None",
        phase2.map((f) => f.title).join("; ") || "No high-priority items queued",
      ],
      [
        "Phase 3: Medium-Priority Improvements",
        phase3.map((f) => f.id).join(", ") || "None",
        phase3.map((f) => f.title).join("; ") || "No medium-priority items queued",
      ],
      [
        "Phase 4: Future Enhancements",
        phase4.map((f) => f.id).join(", ") || "None",
        phase4.map((f) => f.title).join("; ") || "No backlog items",
      ],
    ],
    headStyles: { fillColor: INDIGO, textColor: 255, fontSize: 8.5 },
    bodyStyles: { fontSize: 8, textColor: NAVY },
    theme: "grid",
  });
  y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 10;

  addSectionHeading("Final Conclusion");
  const conclusion = `Based on ${analysis.summary.total} analyzed customer feedback records, the team should prioritize ${
    approvedFeatures.length > 0
      ? approvedFeatures.map((f) => `${f.id} (${f.title})`).join(", ")
      : "the highest-scoring customer pain points identified above"
  }. Addressing these evidence-backed areas will directly improve customer satisfaction across ${
    analysis.aspects[0]?.aspect || "core product workflows"
  }.`;
  const splitConclusion = doc.splitTextToSize(conclusion, contentWidth);
  ensureSpace(splitConclusion.length * 5 + 8);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9.5);
  doc.setTextColor(...NAVY);
  doc.text(splitConclusion, margin, y);

  // Add consistent Page Headers & Footers across all pages
  const pageCount = doc.getNumberOfPages();
  for (let i = 1; i <= pageCount; i++) {
    doc.setPage(i);
    if (i > 1) {
      doc.setFont("helvetica", "normal");
      doc.setFontSize(8);
      doc.setTextColor(...MUTED);
      doc.text("InsightForge AI — Final Product Strategy Report", margin, 12);
      doc.text(`Report ${data.reportId}`, pageWidth - margin, 12, { align: "right" });
      doc.setDrawColor(226, 232, 240);
      doc.line(margin, 14.5, pageWidth - margin, 14.5);
    }

    doc.setDrawColor(226, 232, 240);
    doc.line(margin, pageHeight - 14, pageWidth - margin, pageHeight - 14);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.setTextColor(...MUTED);
    doc.text(
      `Generated ${data.generatedAt} · InsightForge AI`,
      margin,
      pageHeight - 9
    );
    doc.text(`Page ${i} of ${pageCount}`, pageWidth - margin, pageHeight - 9, {
      align: "right",
    });
  }

  doc.save(`InsightForge-Strategy-Report-${data.reportId}.pdf`);
}

export async function generateAnalysisPdf(
  analysis: AnalysisResultPayload
): Promise<void> {
  const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 15;
  const contentWidth = pageWidth - margin * 2;
  let y = 18;

  const ensureSpace = (needed: number) => {
    if (y + needed > pageHeight - 20) {
      doc.addPage();
      y = 20;
    }
  };

  const addHeading = (title: string) => {
    ensureSpace(14);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(12);
    doc.setTextColor(...NAVY);
    doc.text(title, margin, y);
    y += 3;
    doc.setDrawColor(...INDIGO);
    doc.setLineWidth(0.5);
    doc.line(margin, y, margin + 40, y);
    y += 5.5;
  };

  const logo = await loadLogoBase64();
  doc.setFillColor(...LIGHT_BG);
  doc.roundedRect(margin, y, contentWidth, 24, 3, 3, "F");
  if (logo) {
    doc.addImage(logo, "PNG", margin + 4, y + 4, 14, 14);
  }
  const tx = logo ? margin + 22 : margin + 5;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(14);
  doc.setTextColor(...NAVY);
  doc.text("Customer Feedback Analysis Report", tx, y + 9);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);
  doc.setTextColor(...MUTED);
  doc.text(
    `Dataset: ${analysis.source_name}  ·  Generated: ${new Date().toLocaleString()}`,
    tx,
    y + 16
  );
  y += 30;

  addHeading("Sentiment Summary");
  autoTable(doc, {
    startY: y,
    margin: { left: margin, right: margin },
    head: [["Metric", "Count", "Share"]],
    body: [
      ["Total Feedback Analyzed", String(analysis.summary.total), "100%"],
      ["Positive Feedback", String(analysis.summary.positive), `${analysis.summary.positive_pct}%`],
      ["Negative Feedback", String(analysis.summary.negative), `${analysis.summary.negative_pct}%`],
      ["Neutral Feedback", String(analysis.summary.neutral), `${analysis.summary.neutral_pct}%`],
    ],
    headStyles: { fillColor: INDIGO, textColor: 255, fontSize: 8.5 },
    bodyStyles: { fontSize: 8.5, textColor: NAVY },
    theme: "grid",
  });
  y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 9;

  addHeading("Aspect-Based Sentiment Analysis");
  autoTable(doc, {
    startY: y,
    margin: { left: margin, right: margin },
    head: [["Aspect", "Total", "Positive", "Negative", "Neutral", "Score"]],
    body: analysis.aspects.map((a) => [
      a.aspect,
      String(a.total),
      String(a.positive),
      String(a.negative),
      String(a.neutral),
      `${a.sentiment_score}%`,
    ]),
    headStyles: { fillColor: BLUE, textColor: 255, fontSize: 8.5 },
    bodyStyles: { fontSize: 8, textColor: NAVY },
    theme: "grid",
  });
  y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 9;

  addHeading("Semantic Feedback Clusters");
  autoTable(doc, {
    startY: y,
    margin: { left: margin, right: margin },
    head: [["Cluster", "Records", "Sentiment", "Priority", "Keywords"]],
    body: analysis.clusters.map((c) => [
      c.cluster_name,
      String(c.count),
      c.dominant_sentiment,
      c.priority,
      c.keywords.join(", "),
    ]),
    headStyles: { fillColor: INDIGO, textColor: 255, fontSize: 8.5 },
    bodyStyles: { fontSize: 8, textColor: NAVY },
    theme: "grid",
  });
  y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 9;

  if (analysis.insights.length > 0) {
    addHeading("Key AI Insights");
    autoTable(doc, {
      startY: y,
      margin: { left: margin, right: margin },
      head: [["Insight", "Aspect", "Severity", "Evidence Count", "Explanation"]],
      body: analysis.insights.map((ins) => [
        ins.title,
        ins.aspect,
        ins.severity,
        String(ins.supporting_count),
        ins.explanation,
      ]),
      headStyles: { fillColor: BLUE, textColor: 255, fontSize: 8.5 },
      bodyStyles: { fontSize: 7.8, textColor: NAVY },
      theme: "grid",
    });
    y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 9;
  }

  if (analysis.recommendations.length > 0) {
    addHeading("AI Recommendations");
    autoTable(doc, {
      startY: y,
      margin: { left: margin, right: margin },
      head: [["Recommendation", "Priority", "Aspect / Cluster", "Explanation"]],
      body: analysis.recommendations.map((rec) => [
        rec.title,
        rec.priority,
        rec.aspect_or_cluster,
        rec.explanation,
      ]),
      headStyles: { fillColor: INDIGO, textColor: 255, fontSize: 8.5 },
      bodyStyles: { fontSize: 7.8, textColor: NAVY },
      theme: "grid",
    });
  }

  const pageCount = doc.getNumberOfPages();
  for (let i = 1; i <= pageCount; i++) {
    doc.setPage(i);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.setTextColor(...MUTED);
    doc.text(
      `InsightForge AI — Customer Feedback Analysis  ·  Page ${i} of ${pageCount}`,
      pageWidth / 2,
      pageHeight - 8,
      { align: "center" }
    );
  }

  doc.save(`InsightForge-Feedback-Analysis-${analysis.batch_id ?? "Report"}.pdf`);
}
