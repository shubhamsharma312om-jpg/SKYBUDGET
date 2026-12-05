"""
@license
SPDX-License-Identifier: Apache-2.0
"""

from datetime import date
from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.orm import Session

from app.db.session import get_db
from app.schemas.travel import ExpenseCreate, ExpenseUpdate
from app.services.travel_service import (
    create_expense,
    delete_expense,
    get_expense_by_id,
    list_expenses,
    update_expense,
)

router = APIRouter(prefix="/api/expenses", tags=["Expenses"])


@router.get("")
def get_expenses(
    search: str | None = Query(default=None),
    category: str | None = Query(default=None),
    date_from: date | None = Query(default=None),
    date_to: date | None = Query(default=None),
    budget_id: str | None = Query(default=None),
    event_id: str | None = Query(default=None),
    passenger_id: str | None = Query(default=None),
    sort_by: str | None = Query(default=None),
    sort_dir: str | None = Query(default=None),
    db: Session = Depends(get_db),
):
    return list_expenses(
        db,
        search=search,
        category=category,
        date_from=date_from,
        date_to=date_to,
        budget_id=budget_id,
        event_id=event_id,
        passenger_id=passenger_id,
        sort_by=sort_by,
        sort_dir=sort_dir,
    )


@router.get("/{expense_id}")
def get_expense(expense_id: int, db: Session = Depends(get_db)):
    return get_expense_by_id(db, expense_id)


@router.post("", status_code=status.HTTP_201_CREATED)
def post_expense(payload: ExpenseCreate, db: Session = Depends(get_db)):
    return create_expense(db, payload)


@router.put("/{expense_id}")
def put_expense(expense_id: int, payload: ExpenseUpdate, db: Session = Depends(get_db)):
    return update_expense(db, expense_id, payload)


@router.delete("/{expense_id}")
def remove_expense(expense_id: int, db: Session = Depends(get_db)):
    return delete_expense(db, expense_id)
