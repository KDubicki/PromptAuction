import copy
from typing import Any

import pytest

from app.services.auction.decision import Decision
from app.services.auction.rules import (
    NO_REPLY,
    SKIPPED_BUDGET,
    SKIPPED_LEADING,
    UNREADABLE,
    Answer,
    RoundResult,
    classify,
    compute_standings,
    resolve_round,
    skip_reason,
    skipped_answer,
)


def lot(
    number: int, item: str = "Fox", quality: int = 5, required: bool = True, status: str = "open"
) -> dict[str, Any]:
    return {
        "number": number,
        "item": item,
        "quality": quality,
        "required": required,
        "status": status,
        "sold_to": None,
        "sold_to_name": None,
        "price": None,
        "sold_in_round": None,
    }


def player(ref: str, budget: int = 100, items: list[dict[str, Any]] | None = None) -> dict[str, Any]:
    return {"player_ref": ref, "name": ref.upper(), "budget": budget, "items": items or []}


def session(
    lots_count: int = 2,
    current_round: int = 1,
    highest: int = 0,
    leader: str | None = None,
    void: int = 0,
    max_rounds: int = 3,
    failed: int | None = None,
) -> dict[str, Any]:
    """A session mid-auction; without `failed` its auction is stored as before the failed-round streak."""
    auction = {
        "lot_number": 1,
        "current_round": current_round,
        "highest_bid": highest,
        "leader_ref": leader,
        "leader_name": leader.upper() if leader else None,
        "void_rounds": void,
    }
    if failed is not None:
        auction["failed_rounds"] = failed
    return {
        "settings": {"budget": 100, "lots_count": lots_count, "max_rounds": max_rounds},
        "lots": [lot(i + 1, item=f"Item{i + 1}") for i in range(lots_count)],
        "auction": auction,
        "roster": [player("a"), player("b"), player("c")],
    }


def ans(ref: str, bid: int | None, ms: float = 100.0) -> Answer:
    """A reply with this bid, or with None, no reply at all from the model."""
    decision = None if bid is None else Decision(bid=bid, reason="r")
    failure = NO_REPLY if bid is None else None
    return Answer(player_ref=ref, name=ref.upper(), decision=decision, response_ms=ms, failure=failure)


def unreadable(ref: str) -> Answer:
    return Answer(
        player_ref=ref,
        name=ref.upper(),
        decision=None,
        response_ms=100.0,
        raw_response="I bid fifty.",
        failure=UNREADABLE,
    )


def skipped(ref: str, reason: str) -> Answer:
    return skipped_answer(player(ref), reason)


def buyer(result: RoundResult, ref: str) -> dict[str, Any]:
    return next(p for p in result.roster if p["player_ref"] == ref)


def test_classify_bid_equal_to_budget_is_valid_and_one_over_is_over_budget() -> None:
    assert classify(Decision(50, "x"), 10, 50) == "valid"
    assert classify(Decision(51, "x"), 10, 50) == "over_budget"


def test_classify_pass_and_not_higher() -> None:
    assert classify(Decision(0, "x"), 10, 50) == "pass"
    assert classify(Decision(10, "x"), 10, 50) == "not_higher"
    assert classify(Decision(5, "x"), 10, 50) == "not_higher"
    assert classify(None, 10, 50) == "no_answer"


def test_highest_valid_bid_leads_and_round_advances() -> None:
    s = session()
    r = resolve_round(s, [ans("a", 10), ans("b", 20), ans("c", 0)])
    assert r.outcomes == {"a": "outbid", "b": "leading", "c": "pass"}
    assert r.sale is None and not r.unsold and not r.void and not r.finished
    assert r.auction is not None
    assert r.auction["highest_bid"] == 20
    assert r.auction["leader_ref"] == "b"
    assert r.auction["leader_name"] == "B"
    assert r.auction["current_round"] == 2
    assert r.auction["lot_number"] == 1


def test_tie_goes_to_faster_answer() -> None:
    r = resolve_round(session(), [ans("a", 20, 300), ans("b", 20, 100)])
    assert r.outcomes == {"a": "outbid", "b": "leading"}
    assert r.auction is not None
    assert r.auction["leader_ref"] == "b"


def test_no_new_bid_sells_to_leader_and_charges_budget() -> None:
    s = session(current_round=2, highest=30, leader="a")
    r = resolve_round(s, [ans("a", 0), ans("b", 30), ans("c", None)])
    assert r.outcomes == {"a": "pass", "b": "not_higher", "c": "no_answer"}
    assert r.sale == {"buyer_ref": "a", "buyer_name": "A", "price": 30, "round": 2}
    assert buyer(r, "a")["budget"] == 70
    assert buyer(r, "a")["items"] == [
        {"item": "Item1", "quality": 5, "required": True, "lot_number": 1, "price": 30}
    ]
    sold = r.lots[0]
    assert (sold["status"], sold["sold_to"], sold["sold_to_name"]) == ("sold", "a", "A")
    assert (sold["price"], sold["sold_in_round"]) == (30, 2)
    assert r.auction == {
        "lot_number": 2,
        "current_round": 1,
        "highest_bid": 0,
        "leader_ref": None,
        "leader_name": None,
        "void_rounds": 0,
        "failed_rounds": 0,
    }
    assert not r.finished


def test_leader_outbidding_self_keeps_lot_open() -> None:
    s = session(current_round=2, highest=30, leader="a")
    r = resolve_round(s, [ans("a", 40), ans("b", 0)])
    assert r.outcomes["a"] == "leading"
    assert r.sale is None
    assert r.auction is not None
    assert r.auction["highest_bid"] == 40
    assert r.auction["leader_ref"] == "a"
    assert r.auction["current_round"] == 3


def test_last_round_sells_to_round_winner() -> None:
    s = session(current_round=3, highest=30, leader="a")
    r = resolve_round(s, [ans("a", 0), ans("b", 45), ans("c", 40)])
    assert r.outcomes == {"a": "pass", "b": "leading", "c": "outbid"}
    assert r.sale == {"buyer_ref": "b", "buyer_name": "B", "price": 45, "round": 3}
    assert buyer(r, "b")["budget"] == 55
    assert r.auction is not None
    assert r.auction["lot_number"] == 2


def test_no_bids_without_leader_is_unsold_and_moves_on() -> None:
    r = resolve_round(session(), [ans("a", 0), ans("b", 0), ans("c", 500)])
    assert r.outcomes == {"a": "pass", "b": "pass", "c": "over_budget"}
    assert r.unsold and r.sale is None and not r.void
    assert r.lots[0]["status"] == "unsold"
    assert [p["budget"] for p in r.roster] == [100, 100, 100]
    assert r.auction is not None
    assert r.auction["lot_number"] == 2
    assert r.auction["current_round"] == 1


def test_last_lot_sale_finishes_game() -> None:
    s = session(lots_count=1, current_round=2, highest=10, leader="a")
    r = resolve_round(s, [ans("a", 0)])
    assert r.sale is not None
    assert r.auction is None
    assert r.finished


def test_last_lot_unsold_finishes_game() -> None:
    r = resolve_round(session(lots_count=1), [ans("a", 0)])
    assert r.unsold and r.auction is None and r.finished


def test_all_no_answer_is_void_and_increments_counter() -> None:
    s = session(current_round=2, highest=30, leader="a", void=1)
    before = copy.deepcopy(s)
    r = resolve_round(s, [ans("a", None), ans("b", None), ans("c", None)])
    assert r.void and r.sale is None and not r.unsold and not r.finished
    assert set(r.outcomes.values()) == {"no_answer"}
    assert r.auction == {**before["auction"], "void_rounds": 2}
    assert r.lots == before["lots"]
    assert r.roster == before["roster"]


def test_answer_after_void_resets_counter() -> None:
    s = session(void=2)
    r = resolve_round(s, [ans("a", None), ans("b", 10)])
    assert r.auction is not None
    assert r.auction["void_rounds"] == 0
    s = session(void=2, current_round=2, highest=10, leader="a")
    r = resolve_round(s, [ans("a", 0)])
    assert r.auction is not None
    assert r.auction["void_rounds"] == 0


def test_skip_reason_leader_is_not_asked_whatever_its_budget() -> None:
    auction = session(current_round=2, highest=30, leader="a")["auction"]
    assert skip_reason(player("a", budget=500), auction) == SKIPPED_LEADING
    assert skip_reason(player("a", budget=30), auction) == SKIPPED_LEADING


def test_skip_reason_budget_not_above_price_is_not_asked() -> None:
    auction = session(current_round=2, highest=30, leader="a")["auction"]
    assert skip_reason(player("b", budget=30), auction) == SKIPPED_BUDGET
    assert skip_reason(player("b", budget=29), auction) == SKIPPED_BUDGET
    assert skip_reason(player("b", budget=31), auction) is None


def test_skip_reason_before_any_bid_skips_only_an_empty_budget() -> None:
    auction = session()["auction"]
    assert skip_reason(player("a", budget=1), auction) is None
    assert skip_reason(player("a", budget=0), auction) == SKIPPED_BUDGET


def test_skipped_answer_carries_no_decision_or_timing() -> None:
    answer = skipped_answer(player("a"), SKIPPED_LEADING)
    assert (answer.player_ref, answer.name, answer.skipped) == ("a", "A", SKIPPED_LEADING)
    assert answer.decision is None and answer.response_ms is None
    assert answer.raw_response is None and answer.failure is None


def test_skipped_players_keep_their_outcome() -> None:
    s = session(current_round=2, highest=30, leader="a")
    r = resolve_round(s, [skipped("a", SKIPPED_LEADING), ans("b", 40), skipped("c", SKIPPED_BUDGET)])
    assert r.outcomes == {"a": SKIPPED_LEADING, "b": "leading", "c": SKIPPED_BUDGET}
    assert r.auction is not None
    assert r.auction["leader_ref"] == "b"
    assert r.auction["current_round"] == 3


def test_leader_sitting_out_buys_when_nobody_outbids() -> None:
    s = session(current_round=2, highest=30, leader="a")
    r = resolve_round(s, [skipped("a", SKIPPED_LEADING), ans("b", 0), ans("c", 20)])
    assert r.outcomes == {"a": SKIPPED_LEADING, "b": "pass", "c": "not_higher"}
    assert r.sale == {"buyer_ref": "a", "buyer_name": "A", "price": 30, "round": 2}
    assert buyer(r, "a")["budget"] == 70


def test_round_where_nobody_is_asked_sells_to_leader_without_voiding() -> None:
    s = session(current_round=2, highest=30, leader="a", void=2)
    nobody_asked = [skipped("a", SKIPPED_LEADING), skipped("b", SKIPPED_BUDGET), skipped("c", SKIPPED_BUDGET)]
    r = resolve_round(s, nobody_asked)
    assert not r.void
    assert r.sale is not None and r.sale["buyer_ref"] == "a"
    assert r.auction is not None
    assert r.auction["void_rounds"] == 0


def test_round_where_nobody_can_bid_and_nobody_leads_is_unsold() -> None:
    r = resolve_round(session(), [skipped("a", SKIPPED_BUDGET), skipped("b", SKIPPED_BUDGET)])
    assert r.unsold and not r.void
    assert r.auction is not None
    assert r.auction["lot_number"] == 2


def test_round_is_void_when_everyone_asked_fails_even_if_others_sat_out() -> None:
    s = session(current_round=2, highest=30, leader="a")
    r = resolve_round(s, [skipped("a", SKIPPED_LEADING), ans("b", None), ans("c", None)])
    assert r.void and r.sale is None
    assert r.outcomes == {"a": SKIPPED_LEADING, "b": "no_answer", "c": "no_answer"}
    assert r.auction is not None
    assert r.auction["void_rounds"] == 1


def test_unreadable_reply_from_the_only_player_asked_lets_the_leader_buy() -> None:
    s = session(current_round=2, highest=30, leader="a", void=2)
    r = resolve_round(s, [skipped("a", SKIPPED_LEADING), unreadable("b"), skipped("c", SKIPPED_BUDGET)])
    assert not r.void
    assert r.outcomes == {"a": SKIPPED_LEADING, "b": "no_answer", "c": SKIPPED_BUDGET}
    assert r.sale == {"buyer_ref": "a", "buyer_name": "A", "price": 30, "round": 2}
    assert r.auction is not None
    assert r.auction["void_rounds"] == 0


def test_round_counts_when_any_player_asked_got_a_reply_even_an_unreadable_one() -> None:
    r = resolve_round(session(void=1), [ans("a", None), unreadable("b"), ans("c", None)])
    assert not r.void
    assert r.auction is not None
    assert r.unsold and r.auction["lot_number"] == 2
    assert r.auction["void_rounds"] == 0


def test_round_where_everyone_asked_fails_adds_to_the_failed_streak() -> None:
    r = resolve_round(session(failed=1), [ans("a", None), unreadable("b"), unreadable("c")])
    assert not r.void and r.unsold
    assert r.auction is not None
    assert r.auction["lot_number"] == 2
    assert r.auction["failed_rounds"] == 2


def test_failed_streak_starts_from_zero_for_a_session_stored_without_it() -> None:
    r = resolve_round(session(), [unreadable("a"), unreadable("b")])
    assert r.auction is not None
    assert r.auction["failed_rounds"] == 1


def test_failed_streak_is_carried_into_the_next_lot_when_the_lot_is_sold() -> None:
    s = session(current_round=2, highest=30, leader="a", void=1, failed=2)
    r = resolve_round(s, [skipped("a", SKIPPED_LEADING), unreadable("b"), ans("c", None)])
    assert r.sale is not None and r.sale["buyer_ref"] == "a"
    assert r.auction is not None
    assert r.auction["lot_number"] == 2
    assert (r.auction["void_rounds"], r.auction["failed_rounds"]) == (0, 3)


@pytest.mark.parametrize("bid", [0, 10, 500], ids=["pass", "valid", "over_budget"])
def test_any_readable_answer_resets_the_failed_streak(bid: int) -> None:
    r = resolve_round(session(failed=2), [unreadable("a"), ans("b", bid), ans("c", None)])
    assert not r.void
    assert r.auction is not None
    assert r.auction["failed_rounds"] == 0


def test_failure_of_the_only_player_asked_leaves_the_failed_streak_as_it_was() -> None:
    s = session(current_round=2, highest=30, leader="a", failed=2)
    r = resolve_round(s, [skipped("a", SKIPPED_LEADING), unreadable("b"), skipped("c", SKIPPED_BUDGET)])
    assert r.auction is not None
    assert r.sale is not None and r.auction["lot_number"] == 2
    assert r.auction["failed_rounds"] == 2


def test_round_with_nobody_asked_leaves_the_failed_streak_as_it_was() -> None:
    s = session(current_round=2, highest=30, leader="a", failed=2)
    r = resolve_round(s, [skipped("a", SKIPPED_LEADING), skipped("b", SKIPPED_BUDGET)])
    assert r.sale is not None
    assert r.auction is not None
    assert r.auction["failed_rounds"] == 2


def test_void_round_leaves_the_failed_streak_as_it_was() -> None:
    r = resolve_round(session(failed=2), [ans("a", None), ans("b", None), ans("c", None)])
    assert r.void
    assert r.auction is not None
    assert (r.auction["void_rounds"], r.auction["failed_rounds"]) == (1, 2)


def test_inputs_are_not_mutated() -> None:
    s = session(current_round=2, highest=30, leader="a")
    before = copy.deepcopy(s)
    resolve_round(s, [ans("a", 0)])
    assert s == before


def item(name: str, quality: int, required: bool = True) -> dict[str, Any]:
    return {"item": name, "quality": quality, "required": required, "lot_number": 1, "price": 1}


def test_standings_duplicates_count_once_with_best_quality() -> None:
    roster = [player("a", 10, [item("Fox", 3), item("Fox", 8), item("Owl", 2)])]
    [row] = compute_standings(roster)
    assert (row["unique_required"], row["quality"], row["budget"]) == (2, 10, 10)
    assert row["rank"] == 1


def test_standings_tiebreak_quality_then_budget_and_shared_rank() -> None:
    roster = [
        player("a", 10, [item("Fox", 5)]),
        player("b", 10, [item("Fox", 7)]),
        player("c", 20, [item("Fox", 5)]),
        player("d", 20, [item("Fox", 5)]),
        player("e", 0, [item("Fox", 1), item("Owl", 1)]),
    ]
    rows = compute_standings(roster)
    assert [r["player_ref"] for r in rows] == ["e", "b", "c", "d", "a"]
    assert [r["rank"] for r in rows] == [1, 2, 3, 3, 5]


def test_not_required_items_do_not_score() -> None:
    roster = [player("a", 5, [item("Fox", 9, required=False)])]
    [row] = compute_standings(roster)
    assert (row["unique_required"], row["quality"]) == (0, 0)
