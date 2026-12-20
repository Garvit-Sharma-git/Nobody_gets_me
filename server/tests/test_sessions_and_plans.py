import logging
import uuid
from concurrent.futures import ThreadPoolExecutor

import pytest
from conftest import CLARITY, SHARED, Phone

from app.usage import month_key


def clarify(phone: Phone, **extra) -> int:
    return phone.reflect("clarify", text=SHARED, answers=[], **extra).status_code


def test_three_free_sessions_then_the_next_one_cant_start(phone, provider):
    provider.will_say(CLARITY)
    assert [clarify(phone) for _ in range(4)] == [200, 200, 200, 402]

    sent = len(provider.requests)
    answer = phone.reflect("follow-ups", text=SHARED)
    assert answer.status_code == 402
    assert answer.json()["error"] | {"message": "", "resetsOn": ""} == {
        "code": "free_limit_reached",
        "message": "",
        "limit": 3,
        "resetsOn": "",
    }
    assert len(provider.requests) == sent


def test_help_with_a_message_still_works_after_the_limit(phone, provider):
    provider.will_say(CLARITY)
    for _ in range(3):
        clarify(phone)
    provider.will_say({"safety": "none", "message": "Hey.", "tip": ""})
    assert phone.reflect("draft", style="calm", draft="hey").status_code == 200


def test_sessions_come_back_next_month(phone, provider, db):
    db.execute("insert into users (id, month, used) values (%s, '2020-01', 3)", [phone.id])
    provider.will_say(CLARITY)
    assert clarify(phone) == 200
    assert db.execute("select month, used from users").fetchone() == (month_key(), 1)


def test_requests_at_the_same_moment_cant_share_the_last_session(phone, provider, db):
    provider.will_say(CLARITY)
    with ThreadPoolExecutor(8) as pool:
        results = list(pool.map(lambda _: clarify(phone), range(8)))
    assert sorted(results) == [200] * 3 + [402] * 5
    assert db.execute("select used from users").fetchone() == (3,)


def test_laying_the_same_session_out_again_counts_once(phone, provider, db):
    provider.will_say(CLARITY)
    session = str(uuid.uuid4())
    assert [clarify(phone, sessionId=session) for _ in range(4)] == [200] * 4
    assert db.execute("select used from users").fetchone() == (1,)
    # But one id can't be reused forever.
    for _ in range(3):
        clarify(phone, sessionId=session)
    assert db.execute("select used from users").fetchone()[0] > 1


@pytest.mark.parametrize("broken", [500, 400, 429, {"safety": "none"}])
def test_a_session_the_ai_couldnt_read_isnt_counted(phone, provider, db, broken):
    provider.will_say(broken)
    assert clarify(phone) == 502
    assert db.execute("select used from users").fetchone() == (0,)


def test_a_refusal_is_a_friendly_retry(phone, provider):
    provider.will_say(CLARITY)
    provider.stop_reason = "refusal"
    assert clarify(phone) == 502


def test_tokens_cant_be_made_up(client, phone):
    other = str(uuid.uuid4())
    signature = phone.headers["Authorization"].split(".")[1]
    for token in ["", "nonsense", other, f"{other}.{signature}", f"{phone.id}.", "é.é"]:
        answer = client.post(
            "/v1/reflect",
            json={"action": "follow-ups", "text": "hi"},
            headers={"Authorization": f"Bearer {token}".encode()},
        )
        assert answer.status_code == 401


def test_too_many_requests_are_slowed_down(phone, provider):
    provider.will_say({"safety": "none", "questions": []})
    codes = [phone.reflect("follow-ups", text="hi").status_code for _ in range(21)]
    assert codes == [200] * 20 + [429]


def hook(client, auth="Bearer hook", **event):
    event = {
        "type": "INITIAL_PURCHASE",
        "event_timestamp_ms": 1000,
        "environment": "PRODUCTION",
        "entitlement_ids": ["plus"],
        "price": 5.99,
        "country_code": "US",
    } | event
    return client.post(
        "/v1/webhooks/revenuecat", json={"event": event}, headers={"Authorization": auth}
    ).status_code


def plan(db, user_id):
    row = db.execute("select plan from users where id = %s", [user_id]).fetchone()
    return row and row[0]


def test_plus_is_unlimited_until_it_expires(client, phone, provider, db):
    provider.will_say(CLARITY)
    assert hook(client, app_user_id=phone.id) == 200
    assert [clarify(phone) for _ in range(5)] == [200] * 5
    hook(client, type="CANCELLATION", app_user_id=phone.id, event_timestamp_ms=2000)
    assert plan(db, phone.id) == "plus"
    hook(client, type="EXPIRATION", app_user_id=phone.id, event_timestamp_ms=3000)
    assert plan(db, phone.id) == "free"
    assert clarify(phone) == 402


def test_late_and_repeated_events_dont_undo_newer_ones(client, phone, db):
    hook(client, app_user_id=phone.id, event_timestamp_ms=3000)
    hook(client, type="EXPIRATION", app_user_id=phone.id, event_timestamp_ms=2000)
    hook(client, app_user_id=phone.id, event_timestamp_ms=3000)
    assert plan(db, phone.id) == "plus"


def test_events_that_change_nothing(client, phone, db):
    hook(client, app_user_id=phone.id, environment="SANDBOX")
    hook(client, app_user_id=phone.id, entitlement_ids=None)
    hook(client, app_user_id=phone.id, entitlement_ids=["something"])
    hook(client, app_user_id=phone.id, type="TEST")
    hook(client, app_user_id="$RCAnonymousID:abc")
    assert db.execute("select count(*) from users").fetchone() == (0,)


def test_the_id_is_found_among_aliases(client, phone, db):
    hook(client, app_user_id="$RCAnonymousID:abc", aliases=["$RCAnonymousID:abc", phone.id])
    assert plan(db, phone.id) == "plus"


def test_transfer_moves_plus(client, phone, db):
    new = Phone(client)
    hook(client, app_user_id=phone.id)
    moved = {"transferred_from": [phone.id], "transferred_to": [new.id]}
    hook(client, type="TRANSFER", event_timestamp_ms=2000, **moved)
    assert (plan(db, phone.id), plan(db, new.id)) == ("free", "plus")


def test_the_webhook_needs_its_secret(client, phone, db):
    assert hook(client, auth="Bearer wrong", app_user_id=phone.id) == 401
    assert hook(client, auth="", app_user_id=phone.id) == 401
    assert plan(db, phone.id) is None


def test_only_the_id_plan_and_count_are_stored(phone, provider, db):
    provider.will_say(CLARITY)
    clarify(phone)
    columns = db.execute(
        "select column_name from information_schema.columns where table_name = 'users'"
    ).fetchall()
    assert {name for (name,) in columns} == {"id", "plan", "plan_event_ms", "month", "used"}


def test_what_someone_writes_is_never_logged_or_sent_back(phone, provider, caplog, monkeypatch):
    caplog.set_level(logging.DEBUG)
    secret = "zebrafinch"
    said = {"text": f"{SHARED} {secret}", "answers": []}

    provider.will_say(CLARITY | {"title": secret, "topic": secret})  # breaks the schema
    assert secret not in phone.reflect("clarify", **said).text
    provider.will_say(500)
    assert secret not in phone.reflect("clarify", **said).text
    assert secret not in phone.reflect("clarify", text=secret, answers=secret).text
    assert secret not in phone.reflect(secret, text=secret).text

    def crash(*_):
        raise RuntimeError(secret)

    monkeypatch.setattr("app.reflect.detect_safety_concern", crash)
    answer = phone.reflect("clarify", **said)
    assert answer.status_code == 500
    assert secret not in answer.text
    assert "RuntimeError" in caplog.text
    assert secret not in caplog.text


def test_health_and_cors(client):
    assert client.get("/health").json() == {"ok": True}
    allowed = client.options(
        "/functions/v1/reflect",
        headers={
            "Origin": "http://localhost:8081",
            "Access-Control-Request-Method": "POST",
            "Access-Control-Request-Headers": "authorization,apikey,content-type",
        },
    )
    assert allowed.headers["access-control-allow-origin"] == "http://localhost:8081"


def test_a_huge_body_is_turned_away(phone):
    assert phone.reflect("follow-ups", text="a" * 300_000).status_code == 413
