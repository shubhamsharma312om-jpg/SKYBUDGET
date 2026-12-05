"""
@license
SPDX-License-Identifier: Apache-2.0
"""

from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.orm import Session

from app.db.session import get_db
from app.schemas.travel import BudgetCreate, BudgetUpdate
from app.services.travel_service import (
    create_budget,
    delete_budget,
    get_budget_by_id,
    list_budgets,
    update_budget,
)

router = APIRouter(prefix="/api/budgets", tags=["Budgets"])


@router.get("")
def get_budgets(
    search: str | None = Query(default=None),
    budget_type: str | None = Query(default=None),
    event_id: int | None = Query(default=None, ge=1),
    passenger_id: int | None = Query(default=None, ge=1),
    status_filter: str | None = Query(default=None, alias="status"),
    sort_by: str | None = Query(default=None),
    sort_dir: str | None = Query(default=None),
    db: Session = Depends(get_db),
):
    return list_budgets(
        db,
        search=search,
        budget_type=budget_type,
        event_id=event_id,
        passenger_id=passenger_id,
        status=status_filter,
        sort_by=sort_by,
        sort_dir=sort_dir,
    )


@router.get("/{budget_id}")
def get_budget(budget_id: int, db: Session = Depends(get_db)):
    return get_budget_by_id(db, budget_id)


@router.post("", status_code=status.HTTP_201_CREATED)
def post_budget(payload: BudgetCreate, db: Session = Depends(get_db)):
    return create_budget(db, payload)


@router.put("/{budget_id}")
def put_budget(budget_id: int, payload: BudgetUpdate, db: Session = Depends(get_db)):
    return update_budget(db, budget_id, payload)


@router.delete("/{budget_id}")
def remove_budget(budget_id: int, db: Session = Depends(get_db)):
    return delete_budget(db, budget_id)
