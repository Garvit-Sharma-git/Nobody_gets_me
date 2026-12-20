"""
Anonymous ids. A phone asks once for a random id and a token that proves the server issued it.
No account, name or email is involved.
"""

import hashlib
import hmac
import uuid

from fastapi import Request

from app.config import Settings
from app.errors import ApiError


def _sign(user_id: uuid.UUID, settings: Settings) -> str:
    key = settings.token_secret.get_secret_value().encode()
    return hmac.new(key, f"user:{user_id}".encode(), hashlib.sha256).hexdigest()


def issue_token(user_id: uuid.UUID, settings: Settings) -> str:
    return f"{user_id}.{_sign(user_id, settings)}"


def current_user(request: Request) -> uuid.UUID:
    token = request.headers.get("authorization", "").removeprefix("Bearer ").strip()
    raw_id, _, signature = token.partition(".")
    try:
        user_id = uuid.UUID(raw_id)
    except ValueError:
        user_id = None
    if user_id is None or not hmac.compare_digest(
        signature.encode(), _sign(user_id, request.app.state.settings).encode()
    ):
        raise ApiError(401, "not_signed_in", "Ask for an anonymous id first.")
    return user_id
