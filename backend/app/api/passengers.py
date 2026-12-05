"""
@license
SPDX-License-Identifier: Apache-2.0
"""

from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.orm import Session

from app.db.session import get_db
from app.schemas.travel import PassengerCreate, PassengerUpdate
from app.services.travel_service import (
    create_passenger,
    delete_passenger,
    get_passenger_by_id,
    list_passengers,
    update_passenger,
)

router = APIRouter(prefix="/api/passengers", tags=["Passengers"])


@router.get("")
def get_passengers(
    search: str | None = Query(default=None),
    preferred_airline: str | None = Query(default=None),
    preferred_class: str | None = Query(default=None),
    participation: str | None = Query(default=None),
    sort_by: str | None = Query(default=None),
    sort_dir: str | None = Query(default=None),
    db: Session = Depends(get_db),
):
    return list_passengers(
        db,
        search=search,
        preferred_airline=preferred_airline,
        preferred_class=preferred_class,
        participation=participation,
        sort_by=sort_by,
        sort_dir=sort_dir,
    )


@router.post("", status_code=status.HTTP_201_CREATED)
def post_passenger(payload: PassengerCreate, db: Session = Depends(get_db)):
    return create_passenger(db, payload)


@router.get("/{passenger_id}")
def get_passenger(passenger_id: int, db: Session = Depends(get_db)):
    return get_passenger_by_id(db, passenger_id)


@router.put("/{passenger_id}")
def put_passenger(passenger_id: int, payload: PassengerUpdate, db: Session = Depends(get_db)):
    return update_passenger(db, passenger_id, payload)


@router.delete("/{passenger_id}")
def remove_passenger(passenger_id: int, db: Session = Depends(get_db)):
    return delete_passenger(db, passenger_id)
