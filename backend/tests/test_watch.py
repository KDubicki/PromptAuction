from __future__ import annotations

import json
from datetime import UTC, datetime

from fastapi.routing import APIRoute
from httpx import AsyncClient
from motor.motor_asyncio import AsyncIOMotorDatabase

from app.core.auth import require_admin
from app.main import app
from app.services.migrations import add_share_tokens
from tests.test_session_roster import _add, _player, _session, _started_session

PUBLIC_ROUTES = {
    "/api/health",
    "/api/auth/login",
    "/api/auth/me",
    "/api/prompts/webhook",
    "/api/entry-form",
    "/api/watch/{share_token}",
    "/api/watch/{share_token}/bids",
}


def _depends_on_admin(dependant) -> bool:  # type: ignore[no-untyped-def]
    return any(d.call is require_admin or _depends_on_admin(d) for d in dependant.dependencies)


def test_every_api_route_is_public_or_admin_only() -> None:
    exposed = []
    for route in app.routes:
        if isinstance(route, APIRoute) and route.path.startswith("/api/"):
            if route.path not in PUBLIC_ROUTES and not _depends_on_admin(route.dependant):
                exposed.append(route.path)
    assert exposed == []


async def test_new_session_gets_a_share_token(client: AsyncClient) -> None:
    first = (await client.post("/api/game-sessions", json={"name": "A"})).json()
    second = (await client.post("/api/game-sessions", json={"name": "B"})).json()
    assert isinstance(first["share_token"], str)
    assert len(first["share_token"]) >= 20
    assert first["share_token"] != second["share_token"]


async def test_watch_returns_the_game_without_prompts_or_emails(
    client: AsyncClient, anon_client: AsyncClient
) -> None:
    payload = {"name": "Aurelia", "prompt_text": "SECRET-PROMPT-A", "email": "a@x.io"}
    a = (await client.post("/api/players", json=payload)).json()
    b = await _player(client, "Brutus", "SECRET-PROMPT-B")
    sid = await _session(client, "Public match")
    await _add(client, sid, a["id"])
    await _add(client, sid, b["id"])
    started = (await client.post(f"/api/game-sessions/{sid}/start")).json()

    resp = await anon_client.get(f"/api/watch/{started['share_token']}")
    assert resp.status_code == 200
    body = resp.json()
    assert body["id"] == sid
    assert body["name"] == "Public match"
    assert body["lots"] == started["lots"]
    assert body["standings"] == started["standings"]
    assert [r["name"] for r in body["roster"]] == ["Aurelia", "Brutus"]
    raw = json.dumps(body)
    keys = ('"prompt_text"', '"email"', '"share_token"', '"start_blockers"')
    forbidden_text = (*keys, "SECRET-PROMPT", "a@x.io")
    for forbidden in forbidden_text:
        assert forbidden not in raw


async def test_watch_bids_carry_reasons_and_raw_replies(
    client: AsyncClient, anon_client: AsyncClient, mock_db: AsyncIOMotorDatabase
) -> None:
    sid, a, _ = await _started_session(client)
    token = (await client.get(f"/api/game-sessions/{sid}")).json()["share_token"]
    base = {
        "session_id": sid,
        "round": 1,
        "player_id": "Aurelia",
        "player_ref": a["id"],
        "item": "Vase",
        "bid": 10,
        "reason": "cheap",
        "raw_response": '{"bid": 10}',
        "created_at": datetime.now(UTC),
    }
    await mock_db.player_bids.insert_one({**base, "lot_number": 1})
    await mock_db.player_bids.insert_one({**base, "lot_number": 2, "reason": "other"})

    resp = await anon_client.get(f"/api/watch/{token}/bids")
    assert resp.status_code == 200
    assert [b["lot_number"] for b in resp.json()] == [1, 2]
    assert resp.json()[0]["reason"] == "cheap"
    assert resp.json()[0]["raw_response"] == '{"bid": 10}'

    filtered = await anon_client.get(f"/api/watch/{token}/bids", params={"lot_number": 2})
    assert [b["reason"] for b in filtered.json()] == ["other"]


async def test_unknown_token_is_404(anon_client: AsyncClient) -> None:
    assert (await anon_client.get("/api/watch/nope")).status_code == 404
    assert (await anon_client.get("/api/watch/nope/bids")).status_code == 404


async def test_a_pending_game_can_be_watched(client: AsyncClient, anon_client: AsyncClient) -> None:
    created = (await client.post("/api/game-sessions", json={"name": "Soon"})).json()
    resp = await anon_client.get(f"/api/watch/{created['share_token']}")
    assert resp.status_code == 200
    assert resp.json()["status"] == "pending"


async def test_add_share_tokens_fills_only_missing_ones(mock_db: AsyncIOMotorDatabase) -> None:
    await mock_db.game_sessions.insert_one({"name": "old"})
    await mock_db.game_sessions.insert_one({"name": "new", "share_token": "keep-me"})
    assert await add_share_tokens(mock_db) == 1
    old = await mock_db.game_sessions.find_one({"name": "old"})
    assert isinstance(old["share_token"], str) and old["share_token"]
    assert (await mock_db.game_sessions.find_one({"name": "new"}))["share_token"] == "keep-me"
    assert await add_share_tokens(mock_db) == 0


async def test_watch_without_db_is_503(anon_client: AsyncClient) -> None:
    from app.db.mongo import mongo_manager

    mongo_manager.db = None
    assert (await anon_client.get("/api/watch/x")).status_code == 503
