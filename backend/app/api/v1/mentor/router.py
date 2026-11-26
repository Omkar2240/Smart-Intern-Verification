"""
Company Mentor API router — attendance verification, intern progress & reports review, feedback & ratings.
"""

from datetime import date
from typing import Annotated, Optional
from uuid import UUID

from fastapi import APIRouter, Depends, Query, Request
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import get_db, require_company_mentor
from app.models.user import User
from app.services.mentor_service import MentorService
from app.schemas.internship_report import (
    ReportReviewPayload,
    ReportResponse,
    MentorInternItem,
    MentorStatsResponse,
)

router = APIRouter(prefix="/mentor", tags=["Company Mentor"])


@router.get("/stats", response_model=MentorStatsResponse)
async def get_mentor_dashboard_stats(
    db: Annotated[AsyncSession, Depends(get_db)],
    current_mentor: Annotated[User, Depends(require_company_mentor)],
):
    """
    Get dashboard summary statistics for the authenticated company mentor.
    """
    return await MentorService.get_stats(db=db, mentor_user=current_mentor)


@router.get("/interns", response_model=list[MentorInternItem])
async def list_assigned_interns(
    db: Annotated[AsyncSession, Depends(get_db)],
    current_mentor: Annotated[User, Depends(require_company_mentor)],
):
    """
    List all students assigned to this company mentor with internship details and performance summaries.
    """
    return await MentorService.list_assigned_interns(db=db, mentor_user=current_mentor)


@router.get("/attendance")
async def list_mentor_attendance(
    db: Annotated[AsyncSession, Depends(get_db)],
    current_mentor: Annotated[User, Depends(require_company_mentor)],
    date_filter: Optional[date] = Query(None, alias="date", description="Filter attendance by specific date (YYYY-MM-DD)"),
    student_id: Optional[UUID] = Query(None, description="Filter by assigned student UUID"),
    page: int = Query(1, ge=1),
    page_size: int = Query(50, ge=1, le=100),
):
    """
    View daily biometric and geofenced attendance logs for interns assigned to this company mentor.
    """
    return await MentorService.list_attendance(
        db=db,
        mentor_user=current_mentor,
        date_filter=date_filter,
        student_id=student_id,
        page=page,
        page_size=page_size,
    )


@router.get("/reports", response_model=list[ReportResponse])
async def list_intern_reports(
    db: Annotated[AsyncSession, Depends(get_db)],
    current_mentor: Annotated[User, Depends(require_company_mentor)],
    status: Optional[str] = Query(None, description="Filter by status (pending, approved, rejected, or all)"),
    student_id: Optional[UUID] = Query(None, description="Filter by assigned student UUID"),
):
    """
    View all progress reports and daily work diaries submitted by assigned interns.
    """
    return await MentorService.list_reports(
        db=db,
        mentor_user=current_mentor,
        status_filter=status,
        student_id=student_id,
    )


@router.post("/reports/{report_id}/review", response_model=ReportResponse)
async def review_intern_report(
    report_id: UUID,
    payload: ReportReviewPayload,
    request: Request,
    db: Annotated[AsyncSession, Depends(get_db)],
    current_mentor: Annotated[User, Depends(require_company_mentor)],
):
    """
    Approve or reject an intern's daily progress report, provide rating (1-5), and leave constructive feedback.
    """
    client_ip = request.client.host if request.client else None
    return await MentorService.review_report(
        db=db,
        mentor_user=current_mentor,
        report_id=report_id,
        payload=payload,
        ip_address=client_ip,
    )
