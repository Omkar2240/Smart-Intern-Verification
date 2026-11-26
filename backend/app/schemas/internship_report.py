"""
Pydantic schemas for Internship Daily Diaries / Progress Reports & Mentor Reviews.
"""

from datetime import date, datetime
from typing import Optional
from uuid import UUID
from pydantic import BaseModel, ConfigDict, Field


class ReportCreate(BaseModel):
    report_date: date
    title: str = Field(..., min_length=2, max_length=255)
    tasks_completed: str = Field(..., min_length=5)
    learnings: Optional[str] = None
    hours_worked: float = Field(default=8.0, ge=0.5, le=24.0)
    attachment_url: Optional[str] = None


class ReportReviewPayload(BaseModel):
    status: str = Field(..., pattern="^(approved|rejected)$")
    rejection_reason: Optional[str] = None
    mentor_feedback: Optional[str] = None
    rating: Optional[int] = Field(None, ge=1, le=5, description="Performance rating 1 to 5 stars")


class ReportResponse(BaseModel):
    id: UUID
    internship_id: UUID
    student_id: UUID
    student_name: Optional[str] = None
    student_email: Optional[str] = None
    student_registration_number: Optional[str] = None
    company_name: Optional[str] = None
    role: Optional[str] = None
    report_date: date
    title: str
    tasks_completed: str
    learnings: Optional[str] = None
    hours_worked: float
    attachment_url: Optional[str] = None
    status: str
    rejection_reason: Optional[str] = None
    mentor_feedback: Optional[str] = None
    rating: Optional[int] = None
    reviewed_by_name: Optional[str] = None
    reviewed_at: Optional[datetime] = None
    created_at: datetime
    updated_at: datetime

    model_config = ConfigDict(from_attributes=True)


class MentorInternItem(BaseModel):
    internship_id: UUID
    student_id: UUID
    student_name: str
    student_email: str
    student_registration_number: str
    student_mobile: str
    college_name: Optional[str] = None
    company_name: str
    role: str
    department: Optional[str] = None
    internship_type: str
    location: Optional[str] = None
    start_date: Optional[str] = None
    end_date: Optional[str] = None
    status: str
    verification_stage: str
    total_hours_worked: float = 0.0
    pending_reports_count: int = 0
    approved_reports_count: int = 0
    average_rating: Optional[float] = None

    model_config = ConfigDict(from_attributes=True)


class MentorStatsResponse(BaseModel):
    total_interns: int
    active_interns: int
    pending_reports_to_review: int
    total_reports_approved: int
    today_attendance_count: int
