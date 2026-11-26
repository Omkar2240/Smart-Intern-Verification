"""
Admin Service — business logic for verification review, audit logs, rosters, and college management.
"""

from datetime import datetime, timezone, timedelta
import io
import csv
import secrets
from uuid import UUID
from typing import BinaryIO

from fastapi import HTTPException, status
from sqlalchemy import select, func, and_, or_, false
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.core.security import hash_password
from app.services.email_service import send_mentor_credentials_email
from app.models.user import User
from app.models.college import College
from app.models.identity_verification import IdentityVerification
from app.models.face_embedding import FaceEmbedding
from app.models.admin_audit_log import AdminAuditLog
from app.models.college_student_roster import CollegeStudentRoster
from app.models.internship import Internship
from app.models.department import Department
from app.models.attendance_record import AttendanceRecord
from app.schemas.internship import InternshipResponse
from app.schemas.admin import (
    AdminVerificationItem,
    AdminVerificationListResponse,
    AdminInternshipItem,
    AdminInternshipListResponse,
    AdminActionResponse,
    AdminCollegeCreate,
    AdminCollegeUpdate,
    AdminAnalyticsSummary,
    AdminProgressAnalytics,
    MonthlyProgressPoint,
    DeptCompletionPoint,
    RadarDataPoint,
    MilestoneItem,
    AdminRosterUploadResponse,
    PlatformTrendResponse,
    PlatformTrendData,
)
from app.core.constants import (
    VERIFICATION_STATUS,
    COLLEGE_ID_STATUS,
    FACE_STATUS,
    PENDING_STATUS,
    COLLEGE_STATUS,
    DEFAULT_USER_ROLE,
    COMPANY_MENTOR_ROLE,
    COLLEGE_ADMIN_ROLE,
    DEPARTMENT_ADMIN_ROLE,
    ADMIN_ROLES,
)


def _admin_user_scope(admin_user: User):
    """Return the user predicates allowed for an admin's dashboard."""
    student_scope = [User.role == DEFAULT_USER_ROLE]
    if admin_user.role == COMPANY_MENTOR_ROLE:
        return [
            *student_scope,
            User.internships.any(
                or_(
                    Internship.mentor_id == admin_user.id,
                    func.lower(Internship.supervisor_email) == func.lower(admin_user.email),
                )
            ),
        ]
    if admin_user.role in ADMIN_ROLES and admin_user.role not in (
        COLLEGE_ADMIN_ROLE,
        DEPARTMENT_ADMIN_ROLE,
        COMPANY_MENTOR_ROLE,
    ):
        return student_scope
    if admin_user.role == DEPARTMENT_ADMIN_ROLE:
        if not admin_user.department_id or not admin_user.college_id:
            return [false()]
        return [
            *student_scope,
            User.college_id == admin_user.college_id,
            User.department_id == admin_user.department_id,
        ]
    if admin_user.role == COLLEGE_ADMIN_ROLE:
        return (
            [
                *student_scope,
                or_(
                    User.college_id == admin_user.college_id,
                    User.identity_verification.has(
                        IdentityVerification.college_id == admin_user.college_id
                    ),
                ),
            ]
            if admin_user.college_id
            else student_scope
        )
    return [false()]


class AdminService:
    @staticmethod
    async def list_verifications(
        db: AsyncSession,
        status_filter: str | None = None,
        search: str | None = None,
        college_id: UUID | None = None,
        department_id: UUID | None = None,
        page: int = 1,
        page_size: int = 20,
        admin_user: User | None = None,
    ) -> AdminVerificationListResponse:
        """
        List student verifications with filtering for the Admin Review Queue.
        """
        query = (
            select(IdentityVerification)
            .join(IdentityVerification.user)
            .outerjoin(IdentityVerification.college)
            .options(
                selectinload(IdentityVerification.user).selectinload(User.face_embeddings),
                selectinload(IdentityVerification.user).selectinload(User.internships),
                selectinload(IdentityVerification.user).selectinload(User.department),
                selectinload(IdentityVerification.college),
            )
        )

        conditions = []
        if status_filter and status_filter != "all":
            if status_filter == COLLEGE_ID_STATUS[4]:  # manual_review
                conditions.append(IdentityVerification.college_id_status == COLLEGE_ID_STATUS[4])
            elif status_filter == VERIFICATION_STATUS[2]:  # verified
                conditions.append(IdentityVerification.overall_status == VERIFICATION_STATUS[2])
            elif status_filter == VERIFICATION_STATUS[3]:  # rejected
                conditions.append(IdentityVerification.overall_status == VERIFICATION_STATUS[3])
            elif status_filter == VERIFICATION_STATUS[1]:  # pending
                conditions.append(IdentityVerification.overall_status == VERIFICATION_STATUS[1])

        if admin_user:
            if (
                admin_user.role in ("college_admin", "department_admin")
                and college_id
                and admin_user.college_id != college_id
            ):
                raise HTTPException(status_code=403, detail="You can only access your college")
            conditions.extend(_admin_user_scope(admin_user))

        if college_id:
            conditions.append(
                or_(
                    User.college_id == college_id,
                    IdentityVerification.college_id == college_id,
                )
            )

        if department_id:
            conditions.append(User.department_id == department_id)

        if search:
            search_pattern = f"%{search}%"
            conditions.append(
                or_(
                    User.name.ilike(search_pattern),
                    User.email.ilike(search_pattern),
                    User.registration_number.ilike(search_pattern),
                )
            )

        if conditions:
            query = query.where(and_(*conditions))

        # Count total
        count_query = (
            select(func.count(IdentityVerification.id))
            .join(IdentityVerification.user)
            .outerjoin(IdentityVerification.college)
        )
        if conditions:
            count_query = count_query.where(and_(*conditions))
        total_res = await db.execute(count_query)
        total = total_res.scalar() or 0

        # Pagination & ordering (manual review first, then recent)
        query = query.order_by(
            (IdentityVerification.college_id_status == COLLEGE_ID_STATUS[4]).desc(),  # manual_review
            IdentityVerification.updated_at.desc(),
        ).offset((page - 1) * page_size).limit(page_size)

        result = await db.execute(query)
        records = result.scalars().all()

        items = []
        for r in records:
            user_internships = [
                InternshipResponse.model_validate(i)
                for i in sorted(r.user.internships or [], key=lambda x: (not x.is_active, x.created_at), reverse=True)
            ]
            card_image_url = None
            if r.college_id_storage_ref:
                if r.college_id_storage_ref.startswith(("http://", "https://")):
                    card_image_url = r.college_id_storage_ref
                else:
                    card_image_url = f"/api/v1/admin/verifications/{r.user_id}/card-image"

            items.append(
                AdminVerificationItem(
                    user_id=r.user_id,
                    user_name=r.user.name,
                    user_email=r.user.email,
                    registration_number=r.user.registration_number,
                    mobile_number=r.user.mobile_number,
                    is_verified=bool(r.user.is_verified),
                    college_id=r.college_id,
                    college_name=r.college.name if r.college else None,
                    department_id=r.user.department_id,
                    department_name=r.user.department.name if r.user.department else None,
                    college_status=r.college_status,
                    college_id_status=r.college_id_status,
                    face_status=r.face_status,
                    overall_status=r.overall_status,
                    extracted_metadata=r.extracted_metadata,
                    rejection_reason=r.rejection_reason,
                    has_card_image=bool(r.college_id_storage_ref),
                    card_image_url=card_image_url,
                    has_face_embedding=bool(r.user.face_embeddings),
                    internships=user_internships,
                    created_at=r.created_at,
                    verified_at=r.verified_at,
                )
            )

        return AdminVerificationListResponse(
            total=total,
            items=items,
            page=page,
            page_size=page_size,
        )

    @staticmethod
    async def get_verification_item(db: AsyncSession, user_id: UUID) -> IdentityVerification:
        result = await db.execute(
            select(IdentityVerification)
            .where(IdentityVerification.user_id == user_id)
            .options(
                selectinload(IdentityVerification.user).selectinload(User.face_embeddings),
                selectinload(IdentityVerification.user).selectinload(User.internships),
                selectinload(IdentityVerification.user).selectinload(User.profile),
                selectinload(IdentityVerification.user).selectinload(User.department),
                selectinload(IdentityVerification.college),
            )
        )
        iv = result.scalar_one_or_none()
        if not iv:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Verification record not found for user",
            )
        return iv

    @staticmethod
    async def approve_verification(
        db: AsyncSession,
        user_id: UUID,
        admin_user: User,
        ip_address: str | None = None,
    ) -> AdminActionResponse:
        """
        Admin manually approves the student's College ID document.
        """
        iv = await AdminService.get_verification_item(db, user_id)

        iv.college_id_status = COLLEGE_ID_STATUS[2]  # verified
        iv.rejection_reason = None

        # Check if face is also verified
        if iv.face_status == FACE_STATUS[2]:  # verified
            iv.overall_status = VERIFICATION_STATUS[2]  # verified
            iv.verified_at = datetime.now(timezone.utc)
            iv.user.is_verified = True
        else:
            iv.overall_status = VERIFICATION_STATUS[1]  # pending

        # Record audit log
        audit = AdminAuditLog(
            admin_id=admin_user.id,
            action="APPROVE_COLLEGE_ID",
            target_user_id=user_id,
            details={
                "college_id": str(iv.college_id) if iv.college_id else None,
                "overall_status": iv.overall_status,
            },
            ip_address=ip_address,
        )
        db.add(audit)
        await db.commit()
        await db.refresh(iv)

        return AdminActionResponse(
            success=True,
            message=f"College ID approved successfully. Current overall status: {iv.overall_status}",
            overall_status=iv.overall_status,
        )

    @staticmethod
    async def reject_verification(
        db: AsyncSession,
        user_id: UUID,
        reason: str,
        admin_user: User,
        ip_address: str | None = None,
    ) -> AdminActionResponse:
        """
        Admin rejects the student's College ID document with an explicit reason.
        """
        iv = await AdminService.get_verification_item(db, user_id)

        iv.college_id_status = COLLEGE_ID_STATUS[3]  # rejected
        iv.overall_status = VERIFICATION_STATUS[3]  # rejected
        iv.rejection_reason = reason
        iv.user.is_verified = False

        # Record audit log
        audit = AdminAuditLog(
            admin_id=admin_user.id,
            action="REJECT_COLLEGE_ID",
            target_user_id=user_id,
            details={"reason": reason},
            ip_address=ip_address,
        )
        db.add(audit)
        await db.commit()
        await db.refresh(iv)

        return AdminActionResponse(
            success=True,
            message=f"Verification rejected: {reason}",
            overall_status=iv.overall_status,
        )

    @staticmethod
    async def reset_biometrics(
        db: AsyncSession,
        user_id: UUID,
        admin_user: User,
        ip_address: str | None = None,
    ) -> AdminActionResponse:
        """
        Reset a student's facial biometric enrollment so they can re-enroll.
        """
        iv = await AdminService.get_verification_item(db, user_id)

        # Delete existing face embeddings
        await db.execute(select(FaceEmbedding).where(FaceEmbedding.user_id == user_id))
        embeddings_res = await db.execute(select(FaceEmbedding).where(FaceEmbedding.user_id == user_id))
        for emb in embeddings_res.scalars().all():
            await db.delete(emb)

        iv.face_status = FACE_STATUS[0]  # not_started
        iv.overall_status = VERIFICATION_STATUS[1]  # pending
        iv.user.is_verified = False

        # Record audit log
        audit = AdminAuditLog(
            admin_id=admin_user.id,
            action="RESET_BIOMETRICS",
            target_user_id=user_id,
            details={"message": "Biometric face embedding deleted for re-enrollment"},
            ip_address=ip_address,
        )
        db.add(audit)
        await db.commit()
        await db.refresh(iv)

        return AdminActionResponse(
            success=True,
            message="Student biometric face enrollment reset successfully",
            overall_status=iv.overall_status,
        )

    @staticmethod
    async def force_verify_student(
        db: AsyncSession,
        user_id: UUID,
        admin_user: User,
        ip_address: str | None = None,
    ) -> AdminActionResponse:
        """
        Admin directly marks the student account as fully verified.
        """
        user_stmt = select(User).where(User.id == user_id).options(selectinload(User.identity_verification))
        user_res = await db.execute(user_stmt)
        user = user_res.scalar_one_or_none()
        if not user:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Student not found",
            )

        iv = user.identity_verification
        now = datetime.now(timezone.utc)
        if not iv:
            iv = IdentityVerification(
                user_id=user.id,
                college_status=COLLEGE_STATUS[1],  # selected (using as verified)
                college_id_status=COLLEGE_ID_STATUS[2],  # verified
                face_status=FACE_STATUS[2],  # verified
                overall_status=VERIFICATION_STATUS[2],  # verified
                verified_at=now,
            )
            db.add(iv)
        else:
            iv.college_id_status = COLLEGE_ID_STATUS[2]  # verified
            iv.face_status = FACE_STATUS[2]  # verified
            iv.overall_status = VERIFICATION_STATUS[2]  # verified
            iv.rejection_reason = None
            iv.verified_at = now

        user.is_verified = True

        audit = AdminAuditLog(
            admin_id=admin_user.id,
            action="FORCE_VERIFY_STUDENT",
            target_user_id=user_id,
            details={"overall_status": "verified"},
            ip_address=ip_address,
        )
        db.add(audit)
        await db.commit()
        await db.refresh(iv)

        return AdminActionResponse(
            success=True,
            message="Student successfully verified by administrator",
            overall_status=VERIFICATION_STATUS[2],  # verified
        )

    @staticmethod
    async def list_internships(
        db: AsyncSession,
        stage: str | None = None,
        status_filter: str | None = None,
        search: str | None = None,
        college_id: UUID | None = None,
        page: int = 1,
        page_size: int = 20,
        admin_user: User | None = None,
    ) -> AdminInternshipListResponse:
        """
        List all student internships with filtering for admin oversight.
        """
        query = (
            select(Internship)
            .join(Internship.user)
            .outerjoin(User.identity_verification)
            .options(
                selectinload(Internship.user)
                .selectinload(User.identity_verification)
                .selectinload(IdentityVerification.college),
            )
        )

        conditions = []
        if stage and stage != "all":
            conditions.append(Internship.verification_stage == stage)

        if status_filter and status_filter != "all":
            conditions.append(Internship.status == status_filter)

        if admin_user:
            if (
                admin_user.role in ("college_admin", "department_admin")
                and college_id
                and admin_user.college_id != college_id
            ):
                raise HTTPException(status_code=403, detail="You can only access your college")
            conditions.extend(_admin_user_scope(admin_user))

        if college_id:
            conditions.append(
                or_(
                    User.college_id == college_id,
                    IdentityVerification.college_id == college_id,
                )
            )

        if search:
            search_pattern = f"%{search}%"
            conditions.append(
                or_(
                    Internship.company_name.ilike(search_pattern),
                    Internship.role.ilike(search_pattern),
                    User.name.ilike(search_pattern),
                    User.email.ilike(search_pattern),
                    User.registration_number.ilike(search_pattern),
                )
            )

        if conditions:
            query = query.where(and_(*conditions))

        # Count total
        count_query = select(func.count(Internship.id)).join(Internship.user).outerjoin(User.identity_verification)
        if conditions:
            count_query = count_query.where(and_(*conditions))
        total_res = await db.execute(count_query)
        total = total_res.scalar() or 0

        # Order by pending first, then newest
        query = query.order_by(
            (Internship.status == PENDING_STATUS).desc(),
            Internship.created_at.desc(),
        ).offset((page - 1) * page_size).limit(page_size)

        result = await db.execute(query)
        records = result.scalars().all()

        items = []
        for r in records:
            c_name = None
            if r.user and r.user.identity_verification and r.user.identity_verification.college:
                c_name = r.user.identity_verification.college.name

            items.append(
                AdminInternshipItem(
                    id=r.id,
                    user_id=r.user_id,
                    student_name=r.user.name if r.user else "Unknown",
                    student_email=r.user.email if r.user else "",
                    student_registration_number=r.user.registration_number if r.user else "",
                    student_mobile=r.user.mobile_number if r.user else "",
                    college_name=c_name,
                    company_name=r.company_name,
                    role=r.role,
                    department=r.department,
                    internship_type=r.internship_type,
                    location=r.location,
                    workplace_lat=r.workplace_lat,
                    workplace_lng=r.workplace_lng,
                    supervisor_name=r.supervisor_name,
                    supervisor_email=r.supervisor_email,
                    supervisor_phone=r.supervisor_phone,
                    mentor_id=r.mentor_id,
                    mentor_invited=bool(r.mentor_id),
                    start_date=r.start_date,
                    end_date=r.end_date,
                    stipend=r.stipend,
                    offer_letter_url=r.offer_letter_url,
                    verification_stage=r.verification_stage,
                    status=r.status,
                    rejection_reason=r.rejection_reason,
                    is_active=r.is_active,
                    created_at=r.created_at,
                    updated_at=r.updated_at,
                )
            )

        return AdminInternshipListResponse(
            total=total,
            items=items,
            page=page,
            page_size=page_size,
        )

    @staticmethod
    async def ensure_mentor_account(
        db: AsyncSession,
        internship: Internship,
        admin_user: User,
        ip_address: str | None = None,
    ) -> tuple[User | None, bool, str | None]:
        """
        Check if a company mentor user exists for this internship.
        If not, create one with role 'company_mentor', generate secure credentials,
        and dispatch an email with the login details.
        Returns (mentor_user, is_newly_created, raw_password).
        """
        if not internship.supervisor_email or "@" not in internship.supervisor_email:
            return None, False, None

        clean_email = internship.supervisor_email.strip().lower()

        # Check existing user
        stmt = select(User).where(func.lower(User.email) == clean_email)
        res = await db.execute(stmt)
        mentor_user = res.scalar_one_or_none()

        is_new = False
        raw_password = None

        if mentor_user:
            internship.mentor_id = mentor_user.id
            if mentor_user.role == DEFAULT_USER_ROLE:
                mentor_user.role = COMPANY_MENTOR_ROLE
        else:
            is_new = True
            raw_password = f"Mentor@{secrets.token_hex(3)}!2026"
            mobile = (internship.supervisor_phone or f"+9198{secrets.token_hex(4)}").strip()[:20]
            reg_num = f"MENTOR-{secrets.token_hex(4).upper()}"

            mentor_user = User(
                name=(internship.supervisor_name or f"{internship.company_name} Mentor").strip(),
                email=clean_email,
                mobile_number=mobile,
                registration_number=reg_num,
                password_hash=hash_password(raw_password),
                role=COMPANY_MENTOR_ROLE,
                is_active=True,
                is_verified=True,
                permissions=[
                    "view_assigned_interns",
                    "verify_intern_attendance",
                    "review_intern_reports",
                    "submit_intern_feedback",
                ],
            )
            db.add(mentor_user)
            await db.flush()
            internship.mentor_id = mentor_user.id

        # Determine student name
        student_name = "Student"
        if internship.user:
            student_name = internship.user.name
        else:
            st_res = await db.execute(select(User).where(User.id == internship.user_id))
            st_user = st_res.scalar_one_or_none()
            if st_user:
                student_name = st_user.name

        # If newly created, send email with credentials
        if is_new and raw_password:
            await send_mentor_credentials_email(
                email=clean_email,
                mentor_name=mentor_user.name,
                temp_password=raw_password,
                student_name=student_name,
                company_name=internship.company_name,
            )

            audit = AdminAuditLog(
                admin_id=admin_user.id,
                action="CREATE_AND_INVITE_COMPANY_MENTOR",
                target_user_id=mentor_user.id,
                details={
                    "internship_id": str(internship.id),
                    "company_name": internship.company_name,
                    "mentor_email": clean_email,
                    "mentor_name": mentor_user.name,
                },
                ip_address=ip_address,
            )
            db.add(audit)

        return mentor_user, is_new, raw_password

    @staticmethod
    async def update_internship_verification(
        db: AsyncSession,
        internship_id: UUID,
        stage: str,
        status: str | None,
        rejection_reason: str | None,
        admin_user: User,
        ip_address: str | None = None,
        invite_mentor: bool = True,
    ) -> AdminActionResponse:
        """
        Admin updates an internship's verification stage and status.
        """
        stmt = select(Internship).where(Internship.id == internship_id)
        result = await db.execute(stmt)
        internship = result.scalar_one_or_none()
        if not internship:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Internship not found",
            )

        internship.verification_stage = stage
        if status:
            internship.status = status
        elif stage == "verified":
            internship.status = VERIFICATION_STATUS[2]  # verified
        elif stage == "rejected":
            internship.status = VERIFICATION_STATUS[3]  # rejected
        else:
            internship.status = PENDING_STATUS  # pending

        internship.rejection_reason = rejection_reason if stage == "rejected" else None

        # If approving or setting to mentor_review/verified, ensure company mentor account is created & credentials sent
        mentor_invited_now = False
        if invite_mentor and (stage in ("verified", "mentor_review") or internship.status == "verified") and internship.supervisor_email:
            _, is_new, _ = await AdminService.ensure_mentor_account(
                db=db,
                internship=internship,
                admin_user=admin_user,
                ip_address=ip_address,
            )
            mentor_invited_now = is_new

        audit = AdminAuditLog(
            admin_id=admin_user.id,
            action="UPDATE_INTERNSHIP_STAGE",
            target_user_id=internship.user_id,
            details={
                "internship_id": str(internship_id),
                "company_name": internship.company_name,
                "verification_stage": stage,
                "status": internship.status,
                "rejection_reason": internship.rejection_reason,
                "mentor_invited": mentor_invited_now,
            },
            ip_address=ip_address,
        )
        db.add(audit)
        await db.commit()
        await db.refresh(internship)

        msg = f"Internship {internship.company_name} updated to {stage} ({internship.status})."
        if mentor_invited_now:
            msg += f" Company mentor login credentials sent to {internship.supervisor_email}."

        return AdminActionResponse(
            success=True,
            message=msg,
            overall_status=internship.status,
        )

    @staticmethod
    async def get_analytics_summary(
        db: AsyncSession,
        admin_user: User,
    ) -> AdminAnalyticsSummary:
        """
        Retrieve high-level verification dashboard KPIs for the admin's scope.
        """
        scope = _admin_user_scope(admin_user)
        total_users = (await db.execute(select(func.count(User.id)).where(*scope))).scalar() or 0
        verified_users = (
            await db.execute(
                select(func.count(IdentityVerification.id))
                .join(IdentityVerification.user)
                .where(
                    IdentityVerification.overall_status == VERIFICATION_STATUS[2],
                    *scope,
                )
            )
        ).scalar() or 0
        pending_reviews = (
            await db.execute(
                select(func.count(IdentityVerification.id))
                .join(IdentityVerification.user)
                .where(
                    IdentityVerification.college_id_status == COLLEGE_ID_STATUS[4],
                    *scope,
                )
            )
        ).scalar() or 0
        rejected_verifications = (
            await db.execute(
                select(func.count(IdentityVerification.id))
                .join(IdentityVerification.user)
                .where(
                    IdentityVerification.overall_status == VERIFICATION_STATUS[3],
                    *scope,
                )
            )
        ).scalar() or 0
        college_scope = [College.is_active == True]  # noqa: E712
        if admin_user.role == "college_admin":
            college_scope.append(College.id == admin_user.college_id)
        elif admin_user.role == "department_admin":
            college_scope.extend(
                [Department.id == admin_user.department_id]
            )
        college_query = select(func.count(College.id)).where(*college_scope)
        if admin_user.role == "department_admin":
            college_query = college_query.join(Department)
        active_colleges = (await db.execute(college_query)).scalar() or 0

        internship_scope = (
            select(func.count(Internship.id))
            .join(Internship.user)
            .where(*scope)
        )
        total_internships = (await db.execute(internship_scope)).scalar() or 0
        pending_internships = (
            await db.execute(
                select(func.count(Internship.id))
                .join(Internship.user)
                .where(Internship.status == PENDING_STATUS, *scope)
            )
        ).scalar() or 0
        verified_internships = (
            await db.execute(
                select(func.count(Internship.id))
                .join(Internship.user)
                .where(Internship.status == VERIFICATION_STATUS[2], *scope)
            )
        ).scalar() or 0

        return AdminAnalyticsSummary(
            total_users=total_users,
            verified_users=verified_users,
            pending_reviews=pending_reviews,
            rejected_verifications=rejected_verifications,
            active_colleges=active_colleges,
            total_internships=total_internships,
            pending_internships=pending_internships,
            verified_internships=verified_internships,
        )

    @staticmethod
    async def get_progress_analytics(
        db: AsyncSession,
        admin_user: User,
    ) -> AdminProgressAnalytics:
        """
        Retrieve live dynamic progress tracking metrics, monthly trends, radar analytics,
        department completion rates, and milestone funnel for the admin's scope.
        """
        scope = _admin_user_scope(admin_user)
        students = (await db.execute(select(User).where(*scope))).scalars().all()
        total_tracked = len(students)
        student_ids = [s.id for s in students]

        internships: list[Internship] = []
        verifications: list[IdentityVerification] = []
        attendance_records: list[AttendanceRecord] = []

        if student_ids:
            internships = (
                await db.execute(
                    select(Internship).where(Internship.user_id.in_(student_ids))
                )
            ).scalars().all()

            verifications = (
                await db.execute(
                    select(IdentityVerification).where(
                        IdentityVerification.user_id.in_(student_ids)
                    )
                )
            ).scalars().all()

            attendance_records = (
                await db.execute(
                    select(AttendanceRecord).where(
                        AttendanceRecord.student_id.in_(student_ids)
                    )
                )
            ).scalars().all()

        dept_query = select(Department)
        if admin_user.role == DEPARTMENT_ADMIN_ROLE and admin_user.department_id:
            dept_query = dept_query.where(Department.id == admin_user.department_id)
        elif admin_user.role == COLLEGE_ADMIN_ROLE and admin_user.college_id:
            dept_query = dept_query.where(Department.college_id == admin_user.college_id)
        departments = (await db.execute(dept_query)).scalars().all()

        verified_interns = sum(
            1 for i in internships if i.status == "verified" or i.verification_stage == "verified"
        )
        fully_completed = sum(
            1 for i in internships if i.status == "completed" or i.verification_stage == "verified"
        )
        in_progress = sum(
            1 for i in internships if i.status in ("active", "pending")
        )
        in_progress += sum(
            1 for v in verifications if v.overall_status in ("pending", "manual_review") and not any(i.user_id == v.user_id for i in internships)
        )

        completion_pct = (
            round((fully_completed / max(1, total_tracked)) * 100, 1)
            if total_tracked > 0
            else 0.0
        )

        # Monthly progress across recent 6 months
        now = datetime.now(timezone.utc)
        monthly_progress = []
        for offset in range(5, -1, -1):
            ref_year = now.year
            ref_month = now.month - offset
            while ref_month <= 0:
                ref_month += 12
                ref_year -= 1
            m_label = datetime(ref_year, ref_month, 1).strftime("%b")

            m_verified = sum(
                1 for v in verifications
                if v.overall_status == "verified"
                and v.created_at
                and v.created_at.year == ref_year
                and v.created_at.month == ref_month
            )
            m_pending = sum(
                1 for v in verifications
                if v.overall_status in ("pending", "manual_review")
                and v.created_at
                and v.created_at.year == ref_year
                and v.created_at.month == ref_month
            )
            m_rejected = sum(
                1 for v in verifications
                if v.overall_status == "rejected"
                and v.created_at
                and v.created_at.year == ref_year
                and v.created_at.month == ref_month
            )

            m_verified += sum(
                1 for i in internships
                if (i.status == "verified" or i.verification_stage == "verified")
                and i.created_at
                and i.created_at.year == ref_year
                and i.created_at.month == ref_month
            )
            m_pending += sum(
                1 for i in internships
                if i.status == "pending"
                and i.created_at
                and i.created_at.year == ref_year
                and i.created_at.month == ref_month
            )

            monthly_progress.append(
                MonthlyProgressPoint(
                    month=m_label,
                    verified=m_verified,
                    pending=m_pending,
                    rejected=m_rejected,
                )
            )

        # Completion by department
        completion_by_dept = []
        if departments:
            for dept in departments:
                dept_stus = [s for s in students if s.department_id == dept.id]
                dept_total = len(dept_stus)
                dept_comp = sum(
                    1 for s in dept_stus
                    if any(
                        i.user_id == s.id and (i.status in ("completed", "verified") or i.verification_stage == "verified")
                        for i in internships
                    )
                )
                rate = round((dept_comp / max(1, dept_total)) * 100, 1) if dept_total > 0 else 0.0
                label = dept.code if dept.code else dept.name[:4].upper()
                completion_by_dept.append(
                    DeptCompletionPoint(
                        dept=label,
                        rate=rate,
                        target=85.0,
                    )
                )
        else:
            completion_by_dept.append(
                DeptCompletionPoint(
                    dept="General",
                    rate=completion_pct,
                    target=85.0,
                )
            )

        # Multi-dimensional radar score
        verified_profiles = sum(1 for v in verifications if v.overall_status == "verified")
        
        # Calculate attendance per student from records
        student_att_map: dict[UUID, float] = {}
        for s_id in student_ids:
            s_recs = [a for a in attendance_records if a.student_id == s_id]
            if s_recs:
                pres = sum(1 for a in s_recs if a.status == "present")
                student_att_map[s_id] = round((pres / len(s_recs)) * 100, 1)

        if student_att_map:
            avg_att = sum(student_att_map.values()) / len(student_att_map)
        else:
            avg_att = 85.0 if total_tracked > 0 else 0.0

        if attendance_records:
            present_cnt = sum(1 for a in attendance_records if a.status == "present")
            compliance_score = round((present_cnt / len(attendance_records)) * 100, 1)
        else:
            compliance_score = 90.0 if total_tracked > 0 else 0.0

        radar_data = [
            RadarDataPoint(
                subject="Verification",
                A=round((verified_profiles / max(1, total_tracked)) * 100, 1) if total_tracked else 0.0,
            ),
            RadarDataPoint(
                subject="Attendance",
                A=round(avg_att, 1),
            ),
            RadarDataPoint(
                subject="Internship",
                A=round((len(internships) / max(1, total_tracked)) * 100, 1) if total_tracked else 0.0,
            ),
            RadarDataPoint(
                subject="Completion",
                A=completion_pct,
            ),
            RadarDataPoint(
                subject="Compliance",
                A=compliance_score,
            ),
            RadarDataPoint(
                subject="Reporting",
                A=round((verified_interns / max(1, len(internships))) * 100, 1) if internships else 0.0,
            ),
        ]

        # Milestone Funnel
        att_threshold_count = sum(
            1 for s_id in student_ids if student_att_map.get(s_id, 0.0) >= 75.0
        )
        milestones = [
            MilestoneItem(
                name="Profile Verified",
                completed=verified_profiles,
                total=total_tracked,
                color="bg-emerald-500",
            ),
            MilestoneItem(
                name="Internship Submitted",
                completed=len(internships),
                total=total_tracked,
                color="bg-sky-500",
            ),
            MilestoneItem(
                name="Internship Verified",
                completed=verified_interns,
                total=max(1, len(internships)) if internships else total_tracked,
                color="bg-indigo-500",
            ),
            MilestoneItem(
                name="Attendance 75%+",
                completed=att_threshold_count,
                total=total_tracked,
                color="bg-amber-500",
            ),
            MilestoneItem(
                name="Final Completion",
                completed=fully_completed,
                total=total_tracked,
                color="bg-purple-500",
            ),
        ]

        return AdminProgressAnalytics(
            total_tracked=total_tracked,
            fully_completed=fully_completed,
            completion_percentage=completion_pct,
            in_progress=in_progress,
            verified_interns=verified_interns,
            monthly_progress=monthly_progress,
            completion_by_dept=completion_by_dept,
            radar_data=radar_data,
            milestones=milestones,
        )

    @staticmethod
    async def create_college(db: AsyncSession, data: AdminCollegeCreate) -> College:
        normalized_code = data.code.strip().upper() if data.code else None
        if normalized_code:
            existing = await db.execute(
                select(College).where(College.code == normalized_code)
            )
            if existing.scalar_one_or_none():
                raise HTTPException(
                    status_code=status.HTTP_409_CONFLICT,
                    detail="College code already exists",
                )
        college = College(
            name=data.name.strip(),
            city=data.city.strip(),
            state=data.state.strip(),
            country=data.country.strip(),
            code=normalized_code,
            is_active=True,
        )
        db.add(college)
        await db.commit()
        await db.refresh(college)
        return college

    @staticmethod
    async def update_college(db: AsyncSession, college_id: UUID, data: AdminCollegeUpdate) -> College:
        result = await db.execute(select(College).where(College.id == college_id))
        college = result.scalar_one_or_none()
        if not college:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="College not found")

        values = data.model_dump(exclude_unset=True)
        if "code" in values:
            values["code"] = values["code"].strip().upper() if values["code"] else None
            if values["code"]:
                duplicate = await db.execute(
                    select(College).where(
                        College.code == values["code"], College.id != college.id
                    )
                )
                if duplicate.scalar_one_or_none():
                    raise HTTPException(
                        status_code=status.HTTP_409_CONFLICT,
                        detail="College code already exists",
                    )

        for key, value in values.items():
            if isinstance(value, str):
                value = value.strip()
            setattr(college, key, value)

        await db.commit()
        await db.refresh(college)
        return college

    @staticmethod
    async def import_roster_csv(
        db: AsyncSession,
        college_id: UUID,
        file_bytes: bytes,
    ) -> AdminRosterUploadResponse:
        """
        Parse CSV of student rosters: student_name, registration_number, email (optional), department (optional)
        """
        college = (await db.execute(select(College).where(College.id == college_id))).scalar_one_or_none()
        if not college:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="College not found")

        try:
            content = file_bytes.decode("utf-8-sig")
        except UnicodeDecodeError:
            content = file_bytes.decode("latin-1")

        reader = csv.DictReader(io.StringIO(content))
        added = 0
        skipped = 0

        for row in reader:
            reg_no = row.get("registration_number") or row.get("reg_no") or row.get("roll_number")
            name = row.get("student_name") or row.get("name")
            if not reg_no or not name:
                skipped += 1
                continue

            reg_no = reg_no.strip()
            name = name.strip()
            email = (row.get("email") or "").strip() or None
            department = (row.get("department") or "").strip() or None

            # Check if entry already exists
            existing = (
                await db.execute(
                    select(CollegeStudentRoster).where(
                        and_(
                            CollegeStudentRoster.college_id == college_id,
                            CollegeStudentRoster.registration_number == reg_no,
                        )
                    )
                )
            ).scalar_one_or_none()

            if existing:
                skipped += 1
                continue

            entry = CollegeStudentRoster(
                college_id=college_id,
                student_name=name,
                registration_number=reg_no,
                email=email,
                department=department,
            )
            db.add(entry)
            added += 1

        await db.commit()
        return AdminRosterUploadResponse(
            success=True,
            added_count=added,
            skipped_count=skipped,
            message=f"Roster import complete: {added} students added, {skipped} duplicate/invalid entries skipped.",
        )

    @staticmethod
    async def get_platform_trends(
        db: AsyncSession,
        period: str = "monthly",
    ) -> PlatformTrendResponse:
        """
        Retrieve platform trend data for user registrations, logins, and college creations.
        Supports time periods: today, monthly, yearly, all
        """
        now = datetime.now(timezone.utc)
        
        # Determine date range based on period
        if period == "today":
            start_date = now.replace(hour=0, minute=0, second=0, microsecond=0)
            group_by = "hour"
            date_format = "%H:00"
        elif period == "monthly":
            start_date = now - timedelta(days=30)
            group_by = "day"
            date_format = "%Y-%m-%d"
        elif period == "yearly":
            start_date = now - timedelta(days=365)
            group_by = "month"
            date_format = "%Y-%m"
        else:  # all
            start_date = datetime(2020, 1, 1, tzinfo=timezone.utc)
            group_by = "month"
            date_format = "%Y-%m"

        # Query user registrations
        date_trunc_expr = func.date_trunc(group_by, User.created_at).label("date")
        user_reg_query = (
            select(
                date_trunc_expr,
                func.count(User.id).label("count")
            )
            .where(User.created_at >= start_date)
            .group_by(date_trunc_expr)
            .order_by(date_trunc_expr)
        )
        user_reg_result = await db.execute(user_reg_query)
        user_registrations = [
            {"date": row.date.strftime(date_format), "count": row.count}
            for row in user_reg_result
        ]

        # Query user logins (using last_login field)
        login_date_trunc_expr = func.date_trunc(group_by, User.last_login).label("date")
        user_login_query = (
            select(
                login_date_trunc_expr,
                func.count(User.id).label("count")
            )
            .where(User.last_login.isnot(None), User.last_login >= start_date)
            .group_by(login_date_trunc_expr)
            .order_by(login_date_trunc_expr)
        )
        user_login_result = await db.execute(user_login_query)
        user_logins = [
            {"date": row.date.strftime(date_format), "count": row.count}
            for row in user_login_result
        ]

        # Query college creations
        college_date_trunc_expr = func.date_trunc(group_by, College.created_at).label("date")
        college_query = (
            select(
                college_date_trunc_expr,
                func.count(College.id).label("count")
            )
            .where(College.created_at >= start_date)
            .group_by(college_date_trunc_expr)
            .order_by(college_date_trunc_expr)
        )
        college_result = await db.execute(college_query)
        college_creations = [
            {"date": row.date.strftime(date_format), "count": row.count}
            for row in college_result
        ]

        trend_data = PlatformTrendData(
            period=period,
            user_registrations=user_registrations,
            user_logins=user_logins,
            college_creations=college_creations,
        )

        return PlatformTrendResponse(data=trend_data)
