"""
@license
SPDX-License-Identifier: Apache-2.0
"""

from sqlalchemy.orm import DeclarativeBase


class Base(DeclarativeBase):
    """Shared SQLAlchemy declarative base for SKYBUDGET models."""
