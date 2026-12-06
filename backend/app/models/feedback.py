from datetime import datetime, timezone
from sqlalchemy import DateTime, ForeignKey, Integer, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship
from app.core.database import Base


class FeedbackBatch(Base):
    """Represents a single customer feedback upload or text submission."""

    __tablename__ = "feedback_batches"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    user_email: Mapped[str] = mapped_column(String(255), default="anonymous", index=True)
    source_name: Mapped[str] = mapped_column(String(255), default="Direct Input")
    total_items: Mapped[int] = mapped_column(Integer, default=0)
    positive_count: Mapped[int] = mapped_column(Integer, default=0)
    negative_count: Mapped[int] = mapped_column(Integer, default=0)
    neutral_count: Mapped[int] = mapped_column(Integer, default=0)
    model_used: Mapped[str] = mapped_column(String(100), default="heuristic")
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc),
    )

    items: Mapped[list["FeedbackItem"]] = relationship(
        back_populates="batch",
        cascade="all, delete-orphan",
    )


class FeedbackItem(Base):
    """Individual cleaned and analyzed customer feedback entry."""

    __tablename__ = "feedback_items"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    batch_id: Mapped[int] = mapped_column(
        ForeignKey("feedback_batches.id", ondelete="CASCADE"),
        index=True,
    )
    raw_text: Mapped[str] = mapped_column(Text)
    cleaned_text: Mapped[str] = mapped_column(Text)
    sentiment: Mapped[str] = mapped_column(String(32), index=True)
    aspect: Mapped[str] = mapped_column(String(128), index=True)
    cluster_label: Mapped[str] = mapped_column(String(128), default="General")
    urgency_score: Mapped[int] = mapped_column(Integer, default=5)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc),
    )

    batch: Mapped["FeedbackBatch"] = relationship(back_populates="items")
