"""
Test company mentor role, auto-creation of mentor user, and reports/feedback flow.
"""

import pytest
from httpx import AsyncClient
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select

from app.models.user import User
from app.models.internship import Internship
from app.models.internship_report import InternshipReport
from app.core.constants import COMPANY_MENTOR_ROLE
from app.core.security import create_access_token


@pytest.mark.asyncio
async def test_mentor_auto_creation_and_report_review(
    client: AsyncClient,
    db_session: AsyncSession,
):
    # 1. Create a student user
    student = User(
        name="Test Student",
        email="test_student@example.com",
        mobile_number="+919800000001",
        registration_number="STU-001",
        password_hash="fakehash",
        role="student",
        is_active=True,
        is_verified=True,
    )
    # 2. Create a super admin user
    super_admin = User(
        name="Super Admin",
        email="super_admin@example.com",
        mobile_number="+919800000002",
        registration_number="ADM-001",
        password_hash="fakehash",
        role="super_admin",
        is_active=True,
        is_verified=True,
    )
    db_session.add_all([student, super_admin])
    await db_session.flush()

    # 3. Create an internship with supervisor email
    internship = Internship(
        user_id=student.id,
        company_name="Acme Corp",
        role="AI Intern",
        internship_type="on_site",
        supervisor_name="John Mentor",
        supervisor_email="john.mentor@acmecorp.com",
        supervisor_phone="+919876543210",
        verification_stage="submitted",
        status="pending",
    )
    db_session.add(internship)
    await db_session.commit()

    admin_token = create_access_token(super_admin.id)
    headers = {"Authorization": f"Bearer {admin_token}"}

    # 4. Admin approves the internship
    res = await client.patch(
        f"/api/v1/admin/internships/{internship.id}/status",
        headers=headers,
        json={
            "verification_stage": "verified",
            "status": "verified",
            "invite_mentor": True,
        },
    )
    assert res.status_code == 200
    data = res.json()
    assert data["success"] is True

    # 5. Verify mentor user was created in DB
    mentor_stmt = select(User).where(User.email == "john.mentor@acmecorp.com")
    mentor_user = (await db_session.execute(mentor_stmt)).scalar_one_or_none()
    assert mentor_user is not None
    assert mentor_user.role == COMPANY_MENTOR_ROLE
    assert mentor_user.name == "John Mentor"

    # Refresh internship to check mentor_id
    await db_session.refresh(internship)
    assert internship.mentor_id == mentor_user.id

    # 6. Student submits a daily report
    student_token = create_access_token(student.id)
    student_headers = {"Authorization": f"Bearer {student_token}"}

    rep_res = await client.post(
        f"/api/v1/internships/{internship.id}/reports",
        headers=student_headers,
        json={
            "report_date": "2026-11-26",
            "title": "Onboarding & FastApi Setup",
            "tasks_completed": "Configured local environment and tested authentication endpoints.",
            "learnings": "Understood Argon2id password hashing and JWT token issuance.",
            "hours_worked": 8.0,
        },
    )
    assert rep_res.status_code == 201
    report_data = rep_res.json()
    report_id = report_data["id"]
    assert report_data["status"] == "pending"

    # 7. Mentor logs in and views assigned interns & reports
    mentor_token = create_access_token(mentor_user.id)
    mentor_headers = {"Authorization": f"Bearer {mentor_token}"}

    stats_res = await client.get("/api/v1/mentor/stats", headers=mentor_headers)
    assert stats_res.status_code == 200
    assert stats_res.json()["total_interns"] >= 1
    assert stats_res.json()["pending_reports_to_review"] >= 1

    interns_res = await client.get("/api/v1/mentor/interns", headers=mentor_headers)
    assert interns_res.status_code == 200
    assert len(interns_res.json()) >= 1
    assert interns_res.json()[0]["student_name"] == "Test Student"

    # 8. Mentor reviews and approves report with feedback & rating
    review_res = await client.post(
        f"/api/v1/mentor/reports/{report_id}/review",
        headers=mentor_headers,
        json={
            "status": "approved",
            "rating": 5,
            "mentor_feedback": "Excellent work completing the setup ahead of schedule!",
        },
    )
    assert review_res.status_code == 200
    rev_data = review_res.json()
    assert rev_data["status"] == "approved"
    assert rev_data["rating"] == 5
    assert rev_data["mentor_feedback"] == "Excellent work completing the setup ahead of schedule!"
