import json
import logging
import time
from typing import Any, Awaitable, Callable
from google import genai
from google.genai import types
from openai import AsyncOpenAI
from pydantic import BaseModel, Field
from app.core.config import get_settings
from app.core.database import get_pool
from app.services.vector_service import search_similar_chunks

logger = logging.getLogger(__name__)


class GeneratedRequirement(BaseModel):
    id: str
    title: str
    cluster: str
    aspect: str
    impact: str = Field(description="High, Medium, or Low")
    effort: str = Field(description="Low, Medium, or High")
    score: int = Field(ge=1, le=100)
    description: str
    userStory: str
    acceptanceCriteria: list[str]
    evidence: list[str] = Field(default_factory=list)
    approved: bool = False


class RequirementsBatchOutput(BaseModel):
    features: list[GeneratedRequirement]


class AgentStateGraph:
    """Lightweight pure-Python StateGraph executing sequential agent nodes."""

    def __init__(self):
        self._nodes: list[tuple[str, Callable[[dict[str, Any]], Awaitable[dict[str, Any]]]]] = []

    def add_node(
        self,
        name: str,
        fn: Callable[[dict[str, Any]], Awaitable[dict[str, Any]]],
    ) -> None:
        self._nodes.append((name, fn))

    async def ainvoke(self, initial_state: dict[str, Any]) -> dict[str, Any]:
        state = dict(initial_state)
        trace: list[dict[str, Any]] = []
        for name, fn in self._nodes:
            t0 = time.perf_counter()
            update = await fn(state)
            elapsed_ms = round((time.perf_counter() - t0) * 1000, 2)
            state.update(update)
            trace.append({
                "agent": name,
                "status": "completed",
                "duration_ms": elapsed_ms,
                "summary": update.get("_trace_summary", "Completed"),
            })
        state["agent_trace"] = trace
        return state


async def _feedback_analyst_node(state: dict[str, Any]) -> dict[str, Any]:
    """Agent 1: Synthesize clusters, urgency, and frequency from analyzed feedback."""
    clusters = state.get("clusters", [])
    analyzed_topics = []
    for cl in clusters[:6]:
        items = cl.get("items", [])
        avg_urg = (
            sum(int(i.get("urgency_score", 5)) for i in items) / max(len(items), 1)
        )
        analyzed_topics.append({
            "cluster_name": cl.get("cluster_name", "General"),
            "aspect": items[0].get("aspect", "General") if items else "General",
            "count": int(cl.get("count", len(items))),
            "dominant_sentiment": cl.get("dominant_sentiment", "neutral"),
            "avg_urgency": round(avg_urg, 1),
            "priority": cl.get("priority", "Medium"),
            "sample_quotes": [i.get("text", "") for i in items[:3]],
        })
    return {
        "analyst_topics": analyzed_topics,
        "_trace_summary": f"Analyzed {len(analyzed_topics)} feedback clusters and urgency signals.",
    }


async def _product_researcher_node(state: dict[str, Any]) -> dict[str, Any]:
    """Agent 2: Tool-call RAG vector search for supporting feedback & product doc context."""
    topics = state.get("analyst_topics", [])
    batch_id = state.get("batch_id")
    researched = []
    total_refs = 0

    for t in topics:
        rag_hits = await search_similar_chunks(
            query=f"{t['cluster_name']} {t['aspect']}",
            batch_id=batch_id,
            top_k=3,
        )
        doc_refs = [h["text"] for h in rag_hits if h["source_type"] == "product_doc"]
        fb_refs = [h["text"] for h in rag_hits if h["source_type"] == "feedback"]
        merged_evidence = list(dict.fromkeys(t["sample_quotes"] + fb_refs))[:3]
        total_refs += len(rag_hits)
        researched.append({
            **t,
            "doc_context": doc_refs[:2],
            "evidence": merged_evidence,
        })

    return {
        "researched_topics": researched,
        "_trace_summary": f"Retrieved {total_refs} RAG references across feedback and product docs.",
    }


async def _prioritizer_node(state: dict[str, Any]) -> dict[str, Any]:
    """Agent 3: Predictive feature prioritization using Impact x Urgency x Frequency / Effort."""
    topics = state.get("researched_topics", [])
    total_feedback = max(int(state.get("total_feedback", 1)), 1)
    weights = state.get("weights", {"impact": 1.0, "urgency": 1.0, "frequency": 1.0})

    ranked = []
    for t in topics:
        is_neg = t["dominant_sentiment"] == "negative"
        impact_val = 9 if (is_neg and t["avg_urgency"] >= 7) else (7 if is_neg else 5)
        freq_ratio = min(1.0, t["count"] / total_feedback)
        effort = "Medium" if t["count"] > 2 else "Low"
        effort_div = 1.4 if effort == "Medium" else 1.0

        raw_score = (
            (impact_val * 5 * weights.get("impact", 1.0))
            + (t["avg_urgency"] * 4 * weights.get("urgency", 1.0))
            + (freq_ratio * 35 * weights.get("frequency", 1.0))
        ) / effort_div
        score = max(35, min(98, round(raw_score)))

        impact_label = "High" if score >= 80 else ("Medium" if score >= 60 else "Low")
        ranked.append({
            **t,
            "impact": impact_label,
            "effort": effort,
            "score": score,
        })

    ranked.sort(key=lambda x: x["score"], reverse=True)
    return {
        "ranked_topics": ranked[:5],
        "_trace_summary": f"Scored and ranked {len(ranked[:5])} candidate features by predictive impact.",
    }


async def _requirements_writer_node(state: dict[str, Any]) -> dict[str, Any]:
    """Agent 4: Generate structured user stories, descriptions, and acceptance criteria."""
    ranked = state.get("ranked_topics", [])
    settings = get_settings()

    if not ranked:
        return {
            "features": [],
            "model_used": "none",
            "_trace_summary": "No clusters available to generate requirements.",
        }

    # Try LLM generation first (Gemini -> OpenAI -> Grounded deterministic)
    context_json = json.dumps(ranked, indent=2)
    prompt = (
        "You are a Senior Product Manager AI supporting both physical and digital/software products. Convert each ranked topic below into an actionable product improvement requirement.\n"
        "Preserve the exact id ('FEAT-101', 'FEAT-102', ...), cluster, aspect, impact, effort, score, and evidence quotes.\n"
        "Return JSON matching: {features: [{id, title, cluster, aspect, impact, effort, score, description, userStory, acceptanceCriteria: [str], evidence: [str], approved: bool}]}.\n"
        "Make userStory follow 'As a <customer/user>, I want <improvement> so that <outcome>.' and provide 2-3 specific verifiable acceptanceCriteria.\n\n"
        f"Ranked Topics:\n{context_json}"
    )

    if settings.GEMINI_API_KEY:
        try:
            client = genai.Client(
                api_key=settings.GEMINI_API_KEY,
                http_options=types.HttpOptions(timeout=18000),
            )
            resp = await client.aio.models.generate_content(
                model=settings.GEMINI_MODEL,
                contents=prompt,
                config=types.GenerateContentConfig(
                    response_mime_type="application/json",
                    temperature=0.2,
                ),
            )
            data = json.loads(resp.text or "{}")
            parsed = RequirementsBatchOutput.model_validate(data)
            features = [f.model_dump() for f in parsed.features]
            return {
                "features": features,
                "model_used": settings.GEMINI_MODEL,
                "_trace_summary": f"Generated {len(features)} structured requirements via {settings.GEMINI_MODEL}.",
            }
        except Exception as exc:
            logger.warning("Planner Gemini failed (%s), falling back to OpenAI...", exc)

    if settings.OPENAI_API_KEY:
        try:
            oai = AsyncOpenAI(api_key=settings.OPENAI_API_KEY, timeout=15.0)
            resp = await oai.chat.completions.create(
                model=settings.OPENAI_MODEL,
                messages=[
                    {"role": "system", "content": "Return valid JSON matching {features: [...]}."},
                    {"role": "user", "content": prompt},
                ],
                response_format={"type": "json_object"},
                temperature=0.2,
            )
            data = json.loads(resp.choices[0].message.content or "{}")
            parsed = RequirementsBatchOutput.model_validate(data)
            features = [f.model_dump() for f in parsed.features]
            return {
                "features": features,
                "model_used": settings.OPENAI_MODEL,
                "_trace_summary": f"Generated {len(features)} structured requirements via {settings.OPENAI_MODEL}.",
            }
        except Exception as exc:
            logger.warning("Planner OpenAI failed (%s), using grounded requirements generator.", exc)

    # Grounded Deterministic Generator
    features = []
    for idx, t in enumerate(ranked):
        doc_hint = f" Align with spec: {t['doc_context'][0][:120]}" if t.get("doc_context") else ""
        features.append({
            "id": f"FEAT-{101 + idx}",
            "title": f"Improve {t['cluster_name']}",
            "cluster": t["cluster_name"],
            "aspect": t["aspect"],
            "impact": t["impact"],
            "effort": t["effort"],
            "score": t["score"],
            "description": f"Addresses {t['count']} customer feedback record(s) on {t['aspect']} ({t['dominant_sentiment']} sentiment).{doc_hint}",
            "userStory": f"As a customer using {t['aspect']}, I want {t['cluster_name']} addressed so that my overall product experience is reliable and satisfactory.",
            "acceptanceCriteria": [
                f"Verify resolution for primary feedback: \"{t['evidence'][0]}\"" if t.get("evidence") else f"Resolve {t['cluster_name']} issues",
                f"Confirm quality standards and follow-up customer satisfaction for {t['aspect']}",
            ],
            "evidence": t.get("evidence", []),
            "approved": t["impact"] == "High",
        })

    return {
        "features": features,
        "model_used": "grounded-planner",
        "_trace_summary": f"Generated {len(features)} evidence-grounded requirements.",
    }


def build_planner_graph() -> AgentStateGraph:
    graph = AgentStateGraph()
    graph.add_node("Feedback Analyst", _feedback_analyst_node)
    graph.add_node("Product Researcher", _product_researcher_node)
    graph.add_node("Prioritizer", _prioritizer_node)
    graph.add_node("Requirements Writer", _requirements_writer_node)
    return graph


async def run_agentic_planner(
    clusters: list[dict[str, Any]],
    total_feedback: int,
    batch_id: int | None = None,
    user_email: str = "anonymous",
    weights: dict[str, float] | None = None,
) -> dict[str, Any]:
    """Execute the 4-agent planning workflow and persist the plan to NeonDB."""
    graph = build_planner_graph()
    final_state = await graph.ainvoke({
        "clusters": clusters,
        "total_feedback": total_feedback,
        "batch_id": batch_id,
        "user_email": user_email,
        "weights": weights or {"impact": 1.0, "urgency": 1.0, "frequency": 1.0},
    })

    pool = get_pool()
    async with pool.acquire() as conn:
        plan_id = await conn.fetchval(
            """
            INSERT INTO product_plans (
                batch_id, user_email, model_used, agent_trace_json, features_json
            )
            VALUES ($1, $2, $3, $4, $5)
            RETURNING id
            """,
            batch_id,
            user_email,
            final_state.get("model_used", "grounded-planner"),
            json.dumps(final_state.get("agent_trace", [])),
            json.dumps(final_state.get("features", [])),
        )

    return {
        "plan_id": plan_id,
        "model_used": final_state.get("model_used", "grounded-planner"),
        "agent_trace": final_state.get("agent_trace", []),
        "features": final_state.get("features", []),
    }
