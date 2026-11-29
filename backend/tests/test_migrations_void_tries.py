from __future__ import annotations

from datetime import UTC, datetime, timedelta

from motor.motor_asyncio import AsyncIOMotorDatabase

from app.services.migrations import mark_void_tries

T0 = datetime(2026, 1, 1, tzinfo=UTC)
PLAYERS = ("Aurelia", "Kestrel")


def _try(
    seconds: int,
    outcomes: tuple[str, ...] = ("no_answer", "no_answer"),
    *,
    session_id: str = "s1",
    lot_number: int = 1,
    round_: int = 1,
    **extra: object,
) -> list[dict]:
    """The docs one try of a round stores: one per player, all sharing the try's created_at."""
    return [
        {
            "session_id": session_id,
            "lot_number": lot_number,
            "item": f"Lot {lot_number}",
            "round": round_,
            "player_id": name,
            "player_ref": f"ref-{name}",
            "bid": 120 if outcome == "leading" else None,
            "outcome": outcome,
            "won": False,
            "created_at": T0 + timedelta(seconds=seconds),
            **extra,
        }
        for name, outcome in zip(PLAYERS, outcomes, strict=True)
    ]


async def _void_by_try(db: AsyncIOMotorDatabase, **query: object) -> list[tuple[int, object]]:
    docs = await db.player_bids.find(query).sort([("created_at", 1), ("player_id", 1)]).to_list(None)
    start = T0.replace(tzinfo=None)
    return [(int((d["created_at"] - start).total_seconds()), d.get("void", "unset")) for d in docs]


async def test_marks_the_first_of_two_tries_void(mock_db: AsyncIOMotorDatabase) -> None:
    await mock_db.player_bids.insert_many(_try(0) + _try(30, ("passed", "leading")))

    assert await mark_void_tries(mock_db) == 2

    assert await _void_by_try(mock_db) == [(0, True), (0, True), (30, False), (30, False)]


async def test_marks_all_but_the_last_of_three_tries_void(mock_db: AsyncIOMotorDatabase) -> None:
    await mock_db.player_bids.insert_many(_try(0) + _try(30) + _try(60, ("passed", "leading")))

    assert await mark_void_tries(mock_db) == 4

    assert await _void_by_try(mock_db) == [
        (0, True), (0, True), (30, True), (30, True), (60, False), (60, False),
    ]


async def test_marks_a_single_try_not_void_and_leaves_the_rest_alone(mock_db: AsyncIOMotorDatabase) -> None:
    await mock_db.player_bids.insert_many(_try(0, ("passed", "leading")))
    before = await mock_db.player_bids.find().sort("player_id", 1).to_list(None)

    assert await mark_void_tries(mock_db) == 0

    after = await mock_db.player_bids.find().sort("player_id", 1).to_list(None)
    assert after == [{**doc, "void": False} for doc in before]


async def test_leaves_marked_and_old_shape_docs_untouched(mock_db: AsyncIOMotorDatabase) -> None:
    old_shape = [
        {"player_id": name, "item_name": "Old Item", "bid_amount": 10.0, "won": False, "created_at": T0}
        for name in PLAYERS
    ]
    await mock_db.player_bids.insert_many(
        _try(0, void=True)
        + _try(30, void=False)
        + _try(60, lot_number=2, void=False)
        + _try(90, lot_number=2)
        + old_shape
    )
    before = await mock_db.player_bids.find({"void": {"$exists": True}}).to_list(None)

    await mark_void_tries(mock_db)

    for doc in before:
        assert await mock_db.player_bids.find_one({"_id": doc["_id"]}) == doc
    for doc in await mock_db.player_bids.find({"item_name": "Old Item"}).to_list(None):
        assert "void" not in doc


async def test_marks_an_unmarked_try_void_when_a_marked_try_followed_it(
    mock_db: AsyncIOMotorDatabase,
) -> None:
    await mock_db.player_bids.insert_many(_try(0) + _try(30, ("passed", "leading"), void=False))

    assert await mark_void_tries(mock_db) == 2

    assert await _void_by_try(mock_db) == [(0, True), (0, True), (30, False), (30, False)]


async def test_does_not_mix_tries_of_other_sessions_lots_or_rounds(mock_db: AsyncIOMotorDatabase) -> None:
    await mock_db.player_bids.insert_many(
        _try(0)
        + _try(10, session_id="s2")
        + _try(20, lot_number=2)
        + _try(30, round_=2)
        + _try(40, round_=2, outcomes=("passed", "leading"))
    )

    assert await mark_void_tries(mock_db) == 2

    assert await _void_by_try(mock_db, round=1) == [
        (0, False), (0, False), (10, False), (10, False), (20, False), (20, False),
    ]
    assert await _void_by_try(mock_db, round=2) == [(30, True), (30, True), (40, False), (40, False)]


async def test_second_run_marks_nothing_and_changes_nothing(mock_db: AsyncIOMotorDatabase) -> None:
    await mock_db.player_bids.insert_many(_try(0) + _try(30, ("passed", "leading")) + _try(60, round_=2))
    assert await mark_void_tries(mock_db) == 2
    before = await mock_db.player_bids.find().sort("_id", 1).to_list(None)

    assert await mark_void_tries(mock_db) == 0

    assert await mock_db.player_bids.find().sort("_id", 1).to_list(None) == before


async def test_does_nothing_without_bids(mock_db: AsyncIOMotorDatabase) -> None:
    assert await mark_void_tries(mock_db) == 0
    assert await mock_db.player_bids.count_documents({}) == 0
