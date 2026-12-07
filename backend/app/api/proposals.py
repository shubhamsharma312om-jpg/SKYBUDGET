"""
@license
SPDX-License-Identifier: Apache-2.0
"""

from fastapi import APIRouter, Body, Depends
from sqlalchemy.orm import Session

from app.db.session import get_db
from app.schemas.booking import BookingCreate
from app.schemas.travel import EventProposalCreate, EventProposalUpdate
from app.services.proposal_service import (
    create_event_proposal,
    create_unpaid_booking_with_event,
    get_event_receipt,
    list_event_proposals,
    update_event_proposal,
)

router = APIRouter(tags=["Proposals & Receipts"])


@router.get("/api/events/{event_id}/proposals")
def get_event_proposals_endpoint(event_id: int, db: Session = Depends(get_db)):
    return list_event_proposals(db, event_id)


@router.post("/api/events/{event_id}/proposals", status_code=201)
def create_event_proposal_endpoint(
    event_id: int,
    payload: EventProposalCreate,
    db: Session = Depends(get_db),
):
    return create_event_proposal(db, event_id, payload)


@router.patch("/api/events/{event_id}/proposals/{proposal_id}")
def update_event_proposal_endpoint(
    event_id: int,
    proposal_id: int,
    payload: EventProposalUpdate = Body(...),
    db: Session = Depends(get_db),
):
    return update_event_proposal(db, event_id, proposal_id, payload)


@router.get("/api/events/{event_id}/receipt")
def get_event_receipt_endpoint(event_id: int, db: Session = Depends(get_db)):
    return get_event_receipt(db, event_id)


@router.post("/api/bookings/unpaid-with-event", status_code=201)
def create_unpaid_booking_with_event_endpoint(
    payload: BookingCreate,
    db: Session = Depends(get_db),
):
    return create_unpaid_booking_with_event(db, payload)
