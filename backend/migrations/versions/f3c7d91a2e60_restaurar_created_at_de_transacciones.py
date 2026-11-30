"""Alinear la fecha de transacciones con el modelo actual.

Revision ID: f3c7d91a2e60
Revises: a41d7b2c9e10
"""
import sqlalchemy as sa
from alembic import op


revision = "f3c7d91a2e60"
down_revision = "a41d7b2c9e10"
branch_labels = None
depends_on = None


def upgrade():
    op.alter_column(
        "transactions",
        "started_at",
        existing_type=sa.DateTime(),
        existing_nullable=False,
        new_column_name="created_at",
    )


def downgrade():
    op.alter_column(
        "transactions",
        "created_at",
        existing_type=sa.DateTime(),
        existing_nullable=False,
        new_column_name="started_at",
    )
