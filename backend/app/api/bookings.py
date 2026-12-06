"""
@license
SPDX-License-Identifier: Apache-2.0
"""

from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.db.session import get_db
from app.schemas.booking import (
    BookingCreate,
    BookingUpdate,
    PaymentInitiateRequest,
    PaymentVerifyRequest,
)
from app.services.booking_service import (
    create_booking,
    delete_booking,
    get_booking_by_id,
    get_payment_gateway_status,
    initiate_booking_payment,
    list_bookings,
    update_booking,
    verify_booking_payment,
)

router = APIRouter(prefix="/api/bookings", tags=["Bookings & Payments"])


@router.get("/payment-config")
def api_payment_gateway_config():
    return get_payment_gateway_status()


@router.get("")
def api_list_bookings(
    search: str | None = Query(default=None),
    status: str | None = Query(default=None),
    payment_status: str | None = Query(default=None),
    travel_type: str | None = Query(default=None),
    sort_by: str = Query(default="created_desc"),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=12, ge=1, le=100),
    db: Session = Depends(get_db),
):
    return list_bookings(
        db,
        search=search,
        status=status,
        payment_status=payment_status,
        travel_type=travel_type,
        sort_by=sort_by,
        page=page,
        page_size=page_size,
    )


@router.post("", status_code=201)
def api_create_booking(payload: BookingCreate, db: Session = Depends(get_db)):
    return create_booking(db, payload)


@router.get("/{booking_id}")
def api_get_booking(booking_id: int, db: Session = Depends(get_db)):
    return get_booking_by_id(db, booking_id)


@router.patch("/{booking_id}")
def api_update_booking(
    booking_id: int, payload: BookingUpdate, db: Session = Depends(get_db)
):
    return update_booking(db, booking_id, payload)


@router.delete("/{booking_id}")
def api_delete_booking(booking_id: int, db: Session = Depends(get_db)):
    return delete_booking(db, booking_id)


@router.post("/{booking_id}/payments/initiate")
def api_initiate_payment(
    booking_id: int,
    payload: PaymentInitiateRequest,
    db: Session = Depends(get_db),
):
    return initiate_booking_payment(db, booking_id, payload)


@router.post("/{booking_id}/payments/verify")
def api_verify_payment(
    booking_id: int,
    payload: PaymentVerifyRequest,
    db: Session = Depends(get_db),
):
    return verify_booking_payment(db, booking_id, payload)
