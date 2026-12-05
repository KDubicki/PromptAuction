from __future__ import annotations

import math
import time
from datetime import datetime
from typing import Literal

from fastapi import APIRouter, Depends, HTTPException, Request, status
from pydantic import BaseModel

from app.core.auth import (
    check_password,
    issue_admin_token,
    login_throttle,
    require_admin,
)

router = APIRouter(prefix="/auth", tags=["auth"])


class LoginRequest(BaseModel):
    password: str


class LoginResponse(BaseModel):
    token: str
    expires_at: datetime


class AdminCheckResponse(BaseModel):
    status: Literal["ok"]


@router.post("/login", response_model=LoginResponse)
async def login(body: LoginRequest, request: Request) -> LoginResponse:
    ip = request.client.host if request.client else "unknown"
    now = time.time()
    wait = login_throttle.blocked(ip, now)
    if wait is not None:
        raise HTTPException(
            status.HTTP_429_TOO_MANY_REQUESTS,
            "Too many failed attempts",
            headers={"Retry-After": str(math.ceil(wait))},
        )
    if not check_password(body.password):
        login_throttle.record_failure(ip, now)
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Wrong password")
    token, expires_at = issue_admin_token(now)
    return LoginResponse(token=token, expires_at=expires_at)


@router.get("/me", response_model=AdminCheckResponse, dependencies=[Depends(require_admin)])
async def me() -> AdminCheckResponse:
    return AdminCheckResponse(status="ok")
