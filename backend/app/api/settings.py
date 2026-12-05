"""
@license
SPDX-License-Identifier: Apache-2.0
"""

from typing import Any
from fastapi import APIRouter, Body, Depends
from sqlalchemy.orm import Session

from app.db.session import get_db
from app.services.settings_notifications_service import (
    get_safe_data_management_overview,
    load_app_settings,
    reset_app_settings,
    save_app_settings,
)

router = APIRouter(prefix="/api/settings", tags=["Settings"])


@router.get("")
def get_settings(db: Session = Depends(get_db)):
    settings, updated_at = load_app_settings(db)
    return {
        "settings": settings,
        "updatedAt": updated_at,
        "dataManagement": get_safe_data_management_overview(db),
    }


@router.put("")
def put_settings(
    payload: dict[str, Any] = Body(default_factory=dict),
    db: Session = Depends(get_db),
):
    return save_app_settings(db, payload)


@router.post("/reset")
def post_reset_settings(db: Session = Depends(get_db)):
    return reset_app_settings(db)
