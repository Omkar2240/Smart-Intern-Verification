"""
InternshipReport model — tracks daily diary submissions, tasks, hours, mentor reviews, ratings, and feedback.
"""

import uuid
from datetime import date, datetime
from typing import Optional
from sqlalchemy import Date, DateTime, Float, ForeignKey, Integer, String, Text, Uuid
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base, TimestampMixin, UUIDMixin
from app.core.constants import PENDING_STATUS


class InternshipReport(Base, UUIDMixin, TimestampMixin):
    __tablename__ = "internship_reports"

    internship_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(),
        ForeignKey("internships.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    student_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(),
        ForeignKey("users.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )

    report_date: Mapped[date] = mapped_column(Date, nullable=False, index=True)
    title: Mapped[str] = mapped_column(String(255), nullable=False)
    tasks_completed: Mapped[str] = mapped_column(Text, nullable=False)
    learnings: Mapped[str | None] = mapped_column(Text, nullable=True)
    hours_worked: Mapped[float] = mapped_column(Float, default=8.0, nullable=False)
    attachment_url: Mapped[str | None] = mapped_column(String(512), nullable=True)

    # Status: "pending", "approved", "rejected"
    status: Mapped[str] = mapped_column(String(50), default=PENDING_STATUS, nullable=False, index=True)
    rejection_reason: Mapped[str | None] = mapped_column(String(512), nullable=True)

    # Mentor Review & Feedback
    mentor_feedback: Mapped[str | None] = mapped_column(Text, nullable=True)
    rating: Mapped[int | None] = mapped_column(Integer, nullable=True)  # 1 to 5 stars
    reviewed_by_id: Mapped[uuid.UUID | None] = mapped_column(
        Uuid(),
        ForeignKey("users.id", ondelete="SET NULL"),
        nullable=True,
        index=True,
    )
    reviewed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)

    # Relationships
    internship = relationship("Internship", back_populates="reports")
    student = relationship("User", foreign_keys=[student_id])
    reviewed_by = relationship("User", foreign_keys=[reviewed_by_id])

    def __repr__(self) -> str:
        return f"<InternshipReport {self.title} - {self.report_date} ({self.status})>"
