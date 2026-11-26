"""
Mock email service — logs tokens to console in development.
Replace with SMTP / SendGrid / SES in production.
"""

import logging

from app.core.config import settings

logger = logging.getLogger(__name__)


async def send_verification_email(email: str, token: str) -> None:
    """Send email verification link. In dev mode, just logs the token."""
    if settings.EMAIL_ENABLED:
        # TODO: integrate real email provider (SendGrid, SES, etc.)
        raise NotImplementedError("Real email sending not yet implemented")
    else:
        logger.info(
            "📧 [DEV] Email verification token for %s: %s",
            email,
            token,
        )


async def send_password_reset_email(email: str, token: str) -> None:
    """Send password reset link. In dev mode, just logs the token."""
    if settings.EMAIL_ENABLED:
        raise NotImplementedError("Real email sending not yet implemented")
    else:
        logger.info(
            "📧 [DEV] Password reset token for %s: %s",
            email,
            token,
        )


async def send_mentor_credentials_email(
    email: str,
    mentor_name: str,
    temp_password: str,
    student_name: str,
    company_name: str,
    portal_url: str = "http://localhost:3000/login",
) -> None:
    """
    Send credentials to the company mentor after internship verification by admin.
    In dev mode, logs the login credentials clearly to the console.
    """
    if settings.EMAIL_ENABLED:
        # TODO: integrate real email provider (SendGrid, SES, SMTP)
        raise NotImplementedError("Real email sending not yet implemented")
    else:
        logger.info(
            "\n"
            + "=" * 70
            + "\n"
            + "📧 [DEV EMAIL] COMPANY MENTOR PORTAL CREDENTIALS\n"
            + f"Recipient : {mentor_name} <{email}>\n"
            + f"Company   : {company_name}\n"
            + f"Intern    : {student_name}\n"
            + "-" * 70
            + "\n"
            + f"Portal URL: {portal_url}\n"
            + f"Username  : {email}\n"
            + f"Password  : {temp_password}\n"
            + "Role      : Company Mentor\n"
            + "=" * 70
        )
