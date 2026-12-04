from __future__ import annotations

from fastapi import APIRouter, HTTPException
from motor.motor_asyncio import AsyncIOMotorDatabase

from app.db.mongo import mongo_manager
from app.schemas.game import BidOut, PublicGameSessionOut
from app.services import game_sessions as sessions
from app.services.game_sessions import SessionError

router = APIRouter(prefix="/watch", tags=["watch"])


def _db() -> AsyncIOMotorDatabase:
    db = mongo_manager.db
    if db is None:
        raise HTTPException(status_code=503, detail="Database not connected")
    return db


def _http(exc: SessionError) -> HTTPException:
    return HTTPException(status_code=exc.status_code, detail=exc.message)


@router.get("/{share_token}", response_model=PublicGameSessionOut)
async def watch_game(share_token: str) -> PublicGameSessionOut:
    db = _db()
    try:
        doc = await sessions.get_session_by_token(db, share_token)
    except SessionError as exc:
        raise _http(exc) from exc
    return sessions.to_public(await sessions.session_to_out(db, doc))


@router.get("/{share_token}/bids", response_model=list[BidOut])
async def watch_bids(share_token: str, lot_number: int | None = None) -> list[BidOut]:
    db = _db()
    try:
        doc = await sessions.get_session_by_token(db, share_token)
    except SessionError as exc:
        raise _http(exc) from exc
    return await sessions.list_bids_of(db, doc, lot_number)
