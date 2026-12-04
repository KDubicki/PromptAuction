from __future__ import annotations

import pytest
from httpx import AsyncClient

from app.core.auth import issue_admin_token, verify_admin_token
from app.core.config import settings


async def test_login_with_the_right_password_returns_a_working_token(anon_client: AsyncClient) -> None:
    res = await anon_client.post("/api/auth/login", json={"password": "test-admin"})
    assert res.status_code == 200
    token = res.json()["token"]
    me = await anon_client.get("/api/auth/me", headers={"Authorization": f"Bearer {token}"})
    assert me.status_code == 200
    assert me.json() == {"status": "ok"}


async def test_login_with_a_wrong_password_is_401(anon_client: AsyncClient) -> None:
    res = await anon_client.post("/api/auth/login", json={"password": "nope"})
    assert res.status_code == 401
    assert res.json()["detail"] == "Wrong password"


async def test_login_always_fails_when_no_password_is_configured(
    anon_client: AsyncClient, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setattr(settings, "admin_password", "")
    res = await anon_client.post("/api/auth/login", json={"password": ""})
    assert res.status_code == 401


async def test_malformed_authorization_headers_are_rejected(anon_client: AsyncClient) -> None:
    for header in ("", "Bearer", "Basic abc", "Bearer garbage", "Bearer 1" + "0" * 5000 + ".ab", "Bearer 9999999999.zz"):
        res = await anon_client.get("/api/auth/me", headers={"Authorization": header})
        assert res.status_code == 401
        assert res.headers["www-authenticate"] == "Bearer"


def test_expired_token_is_rejected(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(settings, "admin_password", "test-admin")
    monkeypatch.setattr(settings, "admin_token_ttl_hours", 12)
    token, _ = issue_admin_token(now=0)
    assert verify_admin_token(token, now=12 * 3600 - 1)
    assert not verify_admin_token(token, now=12 * 3600 + 1)


def test_forged_signature_is_rejected(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(settings, "admin_password", "test-admin")
    token, _ = issue_admin_token()
    flipped = token[:-1] + ("0" if token[-1] != "0" else "1")
    assert verify_admin_token(token)
    assert not verify_admin_token(flipped)
    assert not verify_admin_token("garbage")
    assert not verify_admin_token("")
    assert not verify_admin_token("9999999999.\xe9")
    assert not verify_admin_token("1" * 5000 + ".ab")


def test_changing_the_password_invalidates_tokens(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(settings, "admin_password", "test-admin")
    token, _ = issue_admin_token()
    monkeypatch.setattr(settings, "admin_password", "other")
    assert not verify_admin_token(token)
    monkeypatch.setattr(settings, "admin_password", "")
    assert not verify_admin_token(token)


async def test_sixth_failed_login_within_a_minute_is_throttled(anon_client: AsyncClient) -> None:
    for _ in range(5):
        res = await anon_client.post("/api/auth/login", json={"password": "nope"})
        assert res.status_code == 401
    res = await anon_client.post("/api/auth/login", json={"password": "nope"})
    assert res.status_code == 429
    assert int(res.headers["retry-after"]) >= 1


@pytest.mark.parametrize(
    "method,path",
    [
        ("GET", "/api/users"),
        ("GET", "/api/game-sessions"),
        ("GET", "/api/players"),
        ("GET", "/api/prompts"),
        ("GET", "/api/admin/llm-provider"),
        ("GET", "/api/admin/google-form"),
    ],
)
async def test_admin_endpoints_need_a_token(anon_client: AsyncClient, method: str, path: str) -> None:
    res = await anon_client.request(method, path)
    assert res.status_code == 401


async def test_public_endpoints_need_no_token(anon_client: AsyncClient) -> None:
    assert (await anon_client.get("/api/health")).status_code == 200
    assert (await anon_client.get("/api/entry-form")).status_code != 401
    webhook = await anon_client.post("/api/prompts/webhook", json={})
    assert webhook.status_code != 401
