import asyncio
from app.core.database import close_db, init_db
from app.services.evaluation_service import (
    benchmark_llm_models,
    evaluate_requirements_faithfulness,
)
from app.services.ingestion_service import parse_feedback_with_stats
from app.services.jira_service import push_features_to_jira


def test_ingestion_data_quality_and_timestamps():
    csv_data = (
        "feedback,date\n"
        "Checkout freezes on Safari,2026-12-01\n"
        "Checkout freezes on Safari,2026-12-01\n"
        "ok,2026-12-02\n"
        "Love the fast search experience,2026-12-03\n"
    )
    res = parse_feedback_with_stats(csv_data, filename="reviews.csv")
    assert res.total_uploaded == 4
    assert res.duplicates == 1
    assert res.invalid_or_empty == 1
    assert res.processed == 2
    assert res.records[0].timestamp == "2026-12-01"


def test_requirements_faithfulness_and_hallucination_check():
    feedback = [
        "Checkout freezes when applying promo codes on iOS Safari.",
        "Login session expires every 15 minutes.",
    ]
    features = [
        {
            "id": "FEAT-101",
            "title": "Fix Checkout Promo Freeze on Safari",
            "userStory": "As a shopper, I want promo codes on checkout Safari to work reliably.",
            "evidence": ["Checkout freezes when applying promo codes on iOS Safari."],
        },
        {
            "id": "FEAT-102",
            "title": "Add Blockchain Crypto Wallet",
            "userStory": "As a user, I want decentralized token staking.",
            "evidence": [],
        },
    ]
    eval_res = evaluate_requirements_faithfulness(features, feedback)
    assert eval_res["overall_faithfulness"] is not None
    assert eval_res["hallucinations_detected"] == 1
    assert eval_res["results"][0]["status"] == "Supported"
    assert eval_res["results"][1]["status"] == "Needs Review (Low Evidence)"


def test_jira_unconfigured_and_model_benchmark():
    async def _run():
        await init_db()
        jira_res = await push_features_to_jira(
            features=[{"id": "FEAT-101", "title": "Fix Checkout", "approved": True}],
            jira_base_url="",
            jira_email="",
            jira_api_token="",
        )
        assert jira_res["configured"] is False
        assert jira_res["synced_count"] == 0

        bench = await benchmark_llm_models("Summarize: Checkout freezes on Safari.")
        assert len(bench["comparisons"]) == 2
        await close_db()

    asyncio.run(_run())
