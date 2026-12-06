"""
@license
SPDX-License-Identifier: Apache-2.0
"""

from datetime import date
from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.orm import Session

from app.db.session import get_db
from app.schemas.travel import (
    EventCreate,
    EventPassengerAssignRequest,
    EventQuotationCreate,
    EventUpdate,
)
from app.services.travel_service import (
    assign_passengers_to_event,
    create_event,
    create_event_quotation,
    delete_event,
    get_event_by_id,
    list_event_passengers,
    list_event_quotations,
    list_events,
    remove_passenger_from_event,
    update_event,
)

router = APIRouter(prefix="/api/events", tags=["Events & Event Passengers"])


@router.get("")
def get_events(
    search: str | None = Query(default=None),
    event_type: str | None = Query(default=None),
    travel_type: str | None = Query(default=None),
    status_filter: str | None = Query(default=None, alias="status"),
    departure_date: date | None = Query(default=None),
    sort_by: str | None = Query(default=None),
    sort_dir: str | None = Query(default=None),
    db: Session = Depends(get_db),
):
    return list_events(
        db,
        search=search,
        event_type=event_type,
        travel_type=travel_type,
        status=status_filter,
        departure_date=departure_date,
        sort_by=sort_by,
        sort_dir=sort_dir,
    )


@router.post("", status_code=status.HTTP_201_CREATED)
def post_event(payload: EventCreate, db: Session = Depends(get_db)):
    return create_event(db, payload)


@router.get("/{event_id}")
def get_event(event_id: int, db: Session = Depends(get_db)):
    return get_event_by_id(db, event_id)


@router.put("/{event_id}")
def put_event(event_id: int, payload: EventUpdate, db: Session = Depends(get_db)):
    return update_event(db, event_id, payload)


@router.delete("/{event_id}")
def remove_event(event_id: int, db: Session = Depends(get_db)):
    return delete_event(db, event_id)


@router.get("/{event_id}/passengers")
def get_event_passengers(event_id: int, db: Session = Depends(get_db)):
    return list_event_passengers(db, event_id)


@router.post("/{event_id}/passengers", status_code=status.HTTP_201_CREATED)
def post_event_passengers(
    event_id: int, payload: EventPassengerAssignRequest, db: Session = Depends(get_db)
):
    return assign_passengers_to_event(db, event_id, payload)


@router.delete("/{event_id}/passengers/{passenger_id}")
def delete_event_passenger(event_id: int, passenger_id: int, db: Session = Depends(get_db)):
    return remove_passenger_from_event(db, event_id, passenger_id)


@router.get("/{event_id}/quotations")
def get_event_quotations(event_id: int, db: Session = Depends(get_db)):
    return list_event_quotations(db, event_id)


@router.post("/{event_id}/quotations", status_code=status.HTTP_201_CREATED)
def post_event_quotation(
    event_id: int,
    payload: EventQuotationCreate | None = None,
    db: Session = Depends(get_db),
):
    return create_event_quotation(db, event_id, payload)
