"""
@license
SPDX-License-Identifier: Apache-2.0
"""

from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.db.session import get_db
from app.services.settings_notifications_service import (
    delete_notification,
    get_active_settings,
    list_notifications,
    mark_all_notifications_read,
    mark_notification_read,
    sync_rule_notifications,
)

router = APIRouter(prefix="/api/notifications", tags=["Notifications"])


@router.get("")
def get_notifications(
    category: str | None = Query(default=None),
    status_filter: str | None = Query(default=None, alias="status"),
    sort: str | None = Query(default=None),
    limit: int | None = Query(default=None, ge=1, le=500),
    db: Session = Depends(get_db),
):
    return list_notifications(
        db,
        category=category,
        status=status_filter,
        sort=sort,
        limit=limit,
    )


@router.post("/sync")
def post_notifications_sync(db: Session = Depends(get_db)):
    settings = get_active_settings(db)
    sync_rule_notifications(db, settings)
    return {"synced": True}


@router.patch("/{notification_id}/read")
def patch_notification_read(notification_id: int, db: Session = Depends(get_db)):
    return mark_notification_read(db, notification_id)


@router.post("/mark-all-read")
def post_mark_all_read(db: Session = Depends(get_db)):
    return mark_all_notifications_read(db)


@router.delete("/{notification_id}")
def remove_notification(notification_id: int, db: Session = Depends(get_db)):
    return delete_notification(db, notification_id)
