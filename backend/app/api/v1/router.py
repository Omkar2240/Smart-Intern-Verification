"""
V1 API router — aggregates all sub-routers.
"""

from fastapi import APIRouter

from app.api.v1.auth.router import router as auth_router
from app.api.v1.users.router import router as users_router
from app.api.v1.colleges.router import router as colleges_router
from app.api.v1.verification.router import router as verification_router
from app.api.v1.companies.router import router as companies_router
from app.api.v1.attendance.router import router as attendance_router
from app.api.v1.admin.router import router as admin_router
from app.api.v1.admin.attendance import router as admin_attendance_router
from app.api.v1.admin.super_admin import router as super_admin_router
from app.api.v1.internships.router import router as internships_router
from app.api.v1.mentor.router import router as mentor_router

router = APIRouter(prefix="/api/v1")

router.include_router(auth_router)
router.include_router(users_router)
router.include_router(colleges_router)
router.include_router(verification_router)
router.include_router(companies_router)
router.include_router(attendance_router)
router.include_router(admin_router)
router.include_router(admin_attendance_router)
router.include_router(super_admin_router)
router.include_router(internships_router)
router.include_router(mentor_router)
