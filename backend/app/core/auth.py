from __future__ import annotations

import hashlib
import hmac
import time
from collections import defaultdict
from datetime import UTC, datetime

from fastapi import Header, HTTPException, status

from app.core.config import settings


def _key() -> bytes:
    return hashlib.sha256(b"promptauction-admin:" + settings.admin_password.encode()).digest()


def _sign(expiry: int) -> str:
    return hmac.new(_key(), str(expiry).encode(), hashlib.sha256).hexdigest()


def issue_admin_token(now: float | None = None) -> tuple[str, datetime]:
    issued = time.time() if now is None else now
    expiry = int(issued + settings.admin_token_ttl_hours * 3600)
    return f"{expiry}.{_sign(expiry)}", datetime.fromtimestamp(expiry, UTC)


def verify_admin_token(token: str, now: float | None = None) -> bool:
    if not settings.admin_password:
        return False
    expiry_text, dot, signature = token.partition(".")
    if not dot or not (expiry_text.isascii() and expiry_text.isdigit() and len(expiry_text) <= 12):
        return False
    expiry = int(expiry_text)
    if not hmac.compare_digest(signature.encode(), _sign(expiry).encode()):
        return False
    return expiry > (time.time() if now is None else now)


def check_password(password: str) -> bool:
    if not settings.admin_password:
        return False
    return hmac.compare_digest(password.encode(), settings.admin_password.encode())


async def require_admin(authorization: str | None = Header(default=None)) -> None:
    scheme, _, token = (authorization or "").partition(" ")
    if scheme.lower() != "bearer" or not verify_admin_token(token.strip()):
        raise HTTPException(
            status.HTTP_401_UNAUTHORIZED,
            "Admin login required",
            headers={"WWW-Authenticate": "Bearer"},
        )


class LoginThrottle:
    def __init__(self, limit: int, window_s: float) -> None:
        self.limit = limit
        self.window_s = window_s
        self._failures: dict[str, list[float]] = defaultdict(list)

    def _recent(self, ip: str, now: float) -> list[float]:
        recent = [t for t in self._failures[ip] if now - t < self.window_s]
        self._failures[ip] = recent
        return recent

    def blocked(self, ip: str, now: float) -> float | None:
        recent = self._recent(ip, now)
        if len(recent) < self.limit:
            return None
        return max(recent[0] + self.window_s - now, 1.0)

    def record_failure(self, ip: str, now: float) -> None:
        self._recent(ip, now).append(now)

    def reset(self) -> None:
        self._failures.clear()


login_throttle = LoginThrottle(limit=5, window_s=60)
