"""Add mentor_id to internships and create internship_reports table

Revision ID: 011_company_mentor_reports
Revises: 010_add_workplace_coords
Create Date: 2026-11-26
"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = "011_company_mentor_reports"
down_revision: Union[str, None] = "010_add_workplace_coords"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    bind = op.get_bind()
    insp = sa.inspect(bind)

    if insp.has_table("internships"):
        cols = [c["name"] for c in insp.get_columns("internships")]
        if "mentor_id" not in cols:
            op.add_column("internships", sa.Column("mentor_id", sa.Uuid(), nullable=True))
            op.create_index("ix_internships_mentor_id", "internships", ["mentor_id"])
            op.create_foreign_key(
                "fk_internships_mentor_id_users",
                "internships",
                "users",
                ["mentor_id"],
                ["id"],
                ondelete="SET NULL",
            )

    if not insp.has_table("internship_reports"):
        op.create_table(
            "internship_reports",
            sa.Column("id", sa.Uuid(), primary_key=True),
            sa.Column("internship_id", sa.Uuid(), sa.ForeignKey("internships.id", ondelete="CASCADE"), nullable=False, index=True),
            sa.Column("student_id", sa.Uuid(), sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True),
            sa.Column("report_date", sa.Date(), nullable=False, index=True),
            sa.Column("title", sa.String(255), nullable=False),
            sa.Column("tasks_completed", sa.Text(), nullable=False),
            sa.Column("learnings", sa.Text(), nullable=True),
            sa.Column("hours_worked", sa.Float(), nullable=False, server_default="8.0"),
            sa.Column("attachment_url", sa.String(512), nullable=True),
            sa.Column("status", sa.String(50), nullable=False, server_default="pending", index=True),
            sa.Column("rejection_reason", sa.String(512), nullable=True),
            sa.Column("mentor_feedback", sa.Text(), nullable=True),
            sa.Column("rating", sa.Integer(), nullable=True),
            sa.Column("reviewed_by_id", sa.Uuid(), sa.ForeignKey("users.id", ondelete="SET NULL"), nullable=True, index=True),
            sa.Column("reviewed_at", sa.DateTime(timezone=True), nullable=True),
            sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
            sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        )


def downgrade() -> None:
    bind = op.get_bind()
    insp = sa.inspect(bind)

    if insp.has_table("internship_reports"):
        op.drop_table("internship_reports")

    if insp.has_table("internships"):
        cols = [c["name"] for c in insp.get_columns("internships")]
        if "mentor_id" in cols:
            op.drop_constraint("fk_internships_mentor_id_users", "internships", type_="foreignkey")
            op.drop_index("ix_internships_mentor_id", "internships")
            op.drop_column("internships", "mentor_id")
