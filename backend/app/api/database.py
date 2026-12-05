"""
@license
SPDX-License-Identifier: Apache-2.0
"""

from fastapi import APIRouter
from fastapi.responses import JSONResponse

from app.db.session import check_database_health

router = APIRouter(prefix="/api/database", tags=["Database Health"])


@router.get("/health")
def get_database_health():
    status_code, payload = check_database_health()
    return JSONResponse(status_code=status_code, content=payload)
