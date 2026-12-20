from typing import Any


class ApiError(Exception):
    """An answer the app can act on. The message must never repeat what someone wrote."""

    def __init__(self, status: int, code: str, message: str, **extra: Any):
        super().__init__(code)
        self.status = status
        self.body = {"error": {"code": code, "message": message, **extra}}


def crisis_error() -> ApiError:
    """The app opens its support screen, with the help lines it keeps on the phone."""
    return ApiError(409, "crisis", "Show the support screen and its help lines.")
