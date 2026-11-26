"""
Mentor Service — business logic for Company Mentor: attendance inspection, reports review, feedback & ratings.
"""

from datetime import date, datetime, timezone
from uuid import UUID
from fastapi import HTTPException, status
from sqlalchemy import select, func, or_, and_, desc
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.models.user import User
from app.models.internship import Internship
from app.models.internship_report import InternshipReport
from app.models.attendance_record import AttendanceRecord
from app.models.admin_audit_log import AdminAuditLog
from app.core.constants import SUPER_ADMIN_ROLE, PLATFORM_ADMIN_ROLE
from app.schemas.internship_report import (
    ReportCreate,
    ReportReviewPayload,
    ReportResponse,
    MentorInternItem,
    MentorStatsResponse,
)


class MentorService:
    @staticmethod
    async def get_mentor_internship_ids(db: AsyncSession, mentor_user: User) -> list[UUID]:
        """
        Return the list of internship IDs that this mentor has authority over.
        Super/Platform admins see all.
        """
        if mentor_user.role in (SUPER_ADMIN_ROLE, PLATFORM_ADMIN_ROLE):
            stmt = select(Internship.id)
            res = await db.execute(stmt)
            raw_ids = list(res.scalars().all())
            return [UUID(str(i)) if not isinstance(i, UUID) else i for i in raw_ids if i]

        clean_email = (mentor_user.email or "").strip().lower()
        stmt = select(Internship.id).where(
            or_(
                Internship.mentor_id == mentor_user.id,
                func.lower(Internship.supervisor_email) == clean_email,
            )
        )
        res = await db.execute(stmt)
        raw_ids = list(res.scalars().all())
        return [UUID(str(i)) if not isinstance(i, UUID) else i for i in raw_ids if i]

    @staticmethod
    async def get_stats(db: AsyncSession, mentor_user: User) -> MentorStatsResponse:
        """
        Calculate summary KPI counts for company mentor dashboard.
        """
        internship_ids = await MentorService.get_mentor_internship_ids(db, mentor_user)
        if not internship_ids:
            return MentorStatsResponse(
                total_interns=0,
                active_interns=0,
                pending_reports_to_review=0,
                total_reports_approved=0,
                today_attendance_count=0,
            )

        # Total interns
        total_interns_stmt = select(func.count(func.distinct(Internship.user_id))).where(
            Internship.id.in_(internship_ids)
        )
        total_interns = (await db.execute(total_interns_stmt)).scalar() or 0

        # Active interns
        active_interns_stmt = select(func.count(func.distinct(Internship.user_id))).where(
            and_(Internship.id.in_(internship_ids), Internship.is_active == True)
        )
        active_interns = (await db.execute(active_interns_stmt)).scalar() or 0

        # Pending reports to review
        pending_reports_stmt = select(func.count(InternshipReport.id)).where(
            and_(
                InternshipReport.internship_id.in_(internship_ids),
                InternshipReport.status == "pending",
            )
        )
        pending_reports = (await db.execute(pending_reports_stmt)).scalar() or 0

        # Total reports approved
        approved_reports_stmt = select(func.count(InternshipReport.id)).where(
            and_(
                InternshipReport.internship_id.in_(internship_ids),
                InternshipReport.status == "approved",
            )
        )
        approved_reports = (await db.execute(approved_reports_stmt)).scalar() or 0

        # Today's attendance count
        today_date = date.today()
        # Find student IDs
        st_ids_stmt = select(func.distinct(Internship.user_id)).where(Internship.id.in_(internship_ids))
        raw_st_ids = list((await db.execute(st_ids_stmt)).scalars().all())
        student_ids = [UUID(str(s)) if not isinstance(s, UUID) else s for s in raw_st_ids if s]

        today_att_count = 0
        if student_ids:
            today_att_stmt = select(func.count(AttendanceRecord.id)).where(
                and_(
                    AttendanceRecord.student_id.in_(student_ids),
                    AttendanceRecord.date == today_date,
                )
            )
            today_att_count = (await db.execute(today_att_stmt)).scalar() or 0

        return MentorStatsResponse(
            total_interns=total_interns,
            active_interns=active_interns,
            pending_reports_to_review=pending_reports,
            total_reports_approved=approved_reports,
            today_attendance_count=today_att_count,
        )

    @staticmethod
    async def list_assigned_interns(
        db: AsyncSession,
        mentor_user: User,
    ) -> list[MentorInternItem]:
        """
        List all interns currently assigned to this company mentor.
        """
        internship_ids = await MentorService.get_mentor_internship_ids(db, mentor_user)
        if not internship_ids:
            return []

        stmt = (
            select(Internship)
            .options(
                selectinload(Internship.user).selectinload(User.identity_verification),
                selectinload(Internship.reports),
            )
            .where(Internship.id.in_(internship_ids))
            .order_by(desc(Internship.created_at))
        )
        res = await db.execute(stmt)
        internships = res.scalars().all()

        items: list[MentorInternItem] = []
        for i in internships:
            u = i.user
            c_name = None
            if u and u.identity_verification and u.identity_verification.college:
                c_name = u.identity_verification.college.name

            # calculate report stats
            reports = i.reports or []
            pending_count = sum(1 for r in reports if r.status == "pending")
            approved_count = sum(1 for r in reports if r.status == "approved")
            total_hours = sum(r.hours_worked for r in reports if r.status == "approved")
            ratings = [r.rating for r in reports if r.rating is not None]
            avg_rating = round(sum(ratings) / len(ratings), 1) if ratings else None

            items.append(
                MentorInternItem(
                    internship_id=i.id,
                    student_id=i.user_id,
                    student_name=u.name if u else "Student",
                    student_email=u.email if u else "",
                    student_registration_number=u.registration_number if u else "",
                    student_mobile=u.mobile_number if u else "",
                    college_name=c_name,
                    company_name=i.company_name,
                    role=i.role,
                    department=i.department,
                    internship_type=i.internship_type,
                    location=i.location,
                    start_date=i.start_date,
                    end_date=i.end_date,
                    status=i.status,
                    verification_stage=i.verification_stage,
                    total_hours_worked=total_hours,
                    pending_reports_count=pending_count,
                    approved_reports_count=approved_count,
                    average_rating=avg_rating,
                )
            )

        return items

    @staticmethod
    async def list_reports(
        db: AsyncSession,
        mentor_user: User,
        status_filter: str | None = None,
        student_id: UUID | None = None,
    ) -> list[ReportResponse]:
        """
        List diary/progress reports submitted by interns assigned to this mentor.
        """
        internship_ids = await MentorService.get_mentor_internship_ids(db, mentor_user)
        if not internship_ids:
            return []

        conditions = [InternshipReport.internship_id.in_(internship_ids)]
        if status_filter and status_filter != "all":
            conditions.append(InternshipReport.status == status_filter)
        if student_id:
            conditions.append(InternshipReport.student_id == student_id)

        stmt = (
            select(InternshipReport)
            .options(
                selectinload(InternshipReport.student),
                selectinload(InternshipReport.internship),
                selectinload(InternshipReport.reviewed_by),
            )
            .where(and_(*conditions))
            .order_by(desc(InternshipReport.report_date), desc(InternshipReport.created_at))
        )
        res = await db.execute(stmt)
        reports = res.scalars().all()

        results: list[ReportResponse] = []
        for r in reports:
            results.append(
                ReportResponse(
                    id=r.id,
                    internship_id=r.internship_id,
                    student_id=r.student_id,
                    student_name=r.student.name if r.student else "Student",
                    student_email=r.student.email if r.student else None,
                    student_registration_number=r.student.registration_number if r.student else None,
                    company_name=r.internship.company_name if r.internship else None,
                    role=r.internship.role if r.internship else None,
                    report_date=r.report_date,
                    title=r.title,
                    tasks_completed=r.tasks_completed,
                    learnings=r.learnings,
                    hours_worked=r.hours_worked,
                    attachment_url=r.attachment_url,
                    status=r.status,
                    rejection_reason=r.rejection_reason,
                    mentor_feedback=r.mentor_feedback,
                    rating=r.rating,
                    reviewed_by_name=r.reviewed_by.name if r.reviewed_by else None,
                    reviewed_at=r.reviewed_at,
                    created_at=r.created_at,
                    updated_at=r.updated_at,
                )
            )

        return results

    @staticmethod
    async def review_report(
        db: AsyncSession,
        mentor_user: User,
        report_id: UUID,
        payload: ReportReviewPayload,
        ip_address: str | None = None,
    ) -> ReportResponse:
        """
        Company mentor approves or rejects a student's daily report and provides rating/feedback.
        """
        internship_ids = await MentorService.get_mentor_internship_ids(db, mentor_user)

        stmt = (
            select(InternshipReport)
            .options(
                selectinload(InternshipReport.student),
                selectinload(InternshipReport.internship),
                selectinload(InternshipReport.reviewed_by),
            )
            .where(InternshipReport.id == report_id)
        )
        res = await db.execute(stmt)
        report = res.scalar_one_or_none()
        if not report:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Report not found")

        if report.internship_id not in internship_ids:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="You are not authorized to review this report.",
            )

        report.status = payload.status
        report.rejection_reason = payload.rejection_reason if payload.status == "rejected" else None
        if payload.mentor_feedback:
            report.mentor_feedback = payload.mentor_feedback.strip()
        if payload.rating is not None:
            report.rating = payload.rating

        report.reviewed_by_id = mentor_user.id
        report.reviewed_at = datetime.now(timezone.utc)

        # Audit log
        audit = AdminAuditLog(
            admin_id=mentor_user.id,
            action=f"REVIEW_REPORT_{payload.status.upper()}",
            target_user_id=report.student_id,
            details={
                "report_id": str(report.id),
                "rating": payload.rating,
                "status": payload.status,
                "rejection_reason": payload.rejection_reason,
            },
            ip_address=ip_address,
        )
        db.add(audit)
        await db.commit()
        await db.refresh(report)

        return ReportResponse(
            id=report.id,
            internship_id=report.internship_id,
            student_id=report.student_id,
            student_name=report.student.name if report.student else "Student",
            student_email=report.student.email if report.student else None,
            student_registration_number=report.student.registration_number if report.student else None,
            company_name=report.internship.company_name if report.internship else None,
            role=report.internship.role if report.internship else None,
            report_date=report.report_date,
            title=report.title,
            tasks_completed=report.tasks_completed,
            learnings=report.learnings,
            hours_worked=report.hours_worked,
            attachment_url=report.attachment_url,
            status=report.status,
            rejection_reason=report.rejection_reason,
            mentor_feedback=report.mentor_feedback,
            rating=report.rating,
            reviewed_by_name=mentor_user.name,
            reviewed_at=report.reviewed_at,
            created_at=report.created_at,
            updated_at=report.updated_at,
        )

    @staticmethod
    async def list_attendance(
        db: AsyncSession,
        mentor_user: User,
        date_filter: date | None = None,
        student_id: UUID | None = None,
        page: int = 1,
        page_size: int = 50,
    ) -> list[dict]:
        """
        List attendance records of assigned interns for verification.
        """
        internship_ids = await MentorService.get_mentor_internship_ids(db, mentor_user)
        if not internship_ids:
            return []

        # Find student IDs
        st_ids_stmt = select(func.distinct(Internship.user_id)).where(Internship.id.in_(internship_ids))
        raw_att_ids = list((await db.execute(st_ids_stmt)).scalars().all())
        assigned_student_ids = [UUID(str(s)) if not isinstance(s, UUID) else s for s in raw_att_ids if s]

        if not assigned_student_ids:
            return []

        conditions = [AttendanceRecord.student_id.in_(assigned_student_ids)]
        if student_id:
            conditions.append(AttendanceRecord.student_id == student_id)
        if date_filter:
            conditions.append(AttendanceRecord.date == date_filter)

        query = (
            select(AttendanceRecord)
            .options(selectinload(AttendanceRecord.student))
            .where(and_(*conditions))
            .order_by(desc(AttendanceRecord.date), desc(AttendanceRecord.check_in))
            .offset((page - 1) * page_size)
            .limit(page_size)
        )
        res = await db.execute(query)
        records = res.scalars().all()

        results = []
        for r in records:
            results.append({
                "id": str(r.id),
                "student_id": str(r.student_id),
                "student_name": r.student.name if r.student else "Student",
                "student_email": r.student.email if r.student else "",
                "student_registration_number": r.student.registration_number if r.student else "",
                "date": r.date.isoformat() if r.date else None,
                "check_in": r.check_in.isoformat() if r.check_in else None,
                "check_out": r.check_out.isoformat() if r.check_out else None,
                "status": r.status,
                "work_mode": r.work_mode,
                "location_verified": r.location_verified,
                "face_verified": r.face_verified,
                "latitude": r.check_in_lat,
                "longitude": r.check_in_lng,
            })

        return results

    @staticmethod
    async def create_student_report(
        db: AsyncSession,
        student_user: User,
        internship_id: UUID,
        payload: ReportCreate,
    ) -> ReportResponse:
        """
        Student submits a daily diary / progress log for mentor review.
        """
        # Verify internship belongs to student
        stmt = select(Internship).where(
            and_(Internship.id == internship_id, Internship.user_id == student_user.id)
        )
        res = await db.execute(stmt)
        internship = res.scalar_one_or_none()
        if not internship:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Internship not found or does not belong to you.",
            )

        report = InternshipReport(
            internship_id=internship_id,
            student_id=student_user.id,
            report_date=payload.report_date,
            title=payload.title.strip(),
            tasks_completed=payload.tasks_completed.strip(),
            learnings=payload.learnings.strip() if payload.learnings else None,
            hours_worked=payload.hours_worked,
            attachment_url=payload.attachment_url,
            status="pending",
        )
        db.add(report)
        await db.commit()
        await db.refresh(report)

        return ReportResponse(
            id=report.id,
            internship_id=report.internship_id,
            student_id=report.student_id,
            student_name=student_user.name,
            student_email=student_user.email,
            student_registration_number=student_user.registration_number,
            company_name=internship.company_name,
            role=internship.role,
            report_date=report.report_date,
            title=report.title,
            tasks_completed=report.tasks_completed,
            learnings=report.learnings,
            hours_worked=report.hours_worked,
            attachment_url=report.attachment_url,
            status=report.status,
            rejection_reason=None,
            mentor_feedback=None,
            rating=None,
            reviewed_by_name=None,
            reviewed_at=None,
            created_at=report.created_at,
            updated_at=report.updated_at,
        )

    @staticmethod
    async def list_student_reports(
        db: AsyncSession,
        student_user: User,
        internship_id: UUID | None = None,
    ) -> list[ReportResponse]:
        """
        Student views all their submitted daily diary reports and feedback.
        """
        conditions = [InternshipReport.student_id == student_user.id]
        if internship_id:
            conditions.append(InternshipReport.internship_id == internship_id)

        stmt = (
            select(InternshipReport)
            .options(
                selectinload(InternshipReport.internship),
                selectinload(InternshipReport.reviewed_by),
            )
            .where(and_(*conditions))
            .order_by(desc(InternshipReport.report_date), desc(InternshipReport.created_at))
        )
        res = await db.execute(stmt)
        reports = res.scalars().all()

        results = []
        for r in reports:
            results.append(
                ReportResponse(
                    id=r.id,
                    internship_id=r.internship_id,
                    student_id=r.student_id,
                    student_name=student_user.name,
                    student_email=student_user.email,
                    student_registration_number=student_user.registration_number,
                    company_name=r.internship.company_name if r.internship else None,
                    role=r.internship.role if r.internship else None,
                    report_date=r.report_date,
                    title=r.title,
                    tasks_completed=r.tasks_completed,
                    learnings=r.learnings,
                    hours_worked=r.hours_worked,
                    attachment_url=r.attachment_url,
                    status=r.status,
                    rejection_reason=r.rejection_reason,
                    mentor_feedback=r.mentor_feedback,
                    rating=r.rating,
                    reviewed_by_name=r.reviewed_by.name if r.reviewed_by else None,
                    reviewed_at=r.reviewed_at,
                    created_at=r.created_at,
                    updated_at=r.updated_at,
                )
            )

        return results
