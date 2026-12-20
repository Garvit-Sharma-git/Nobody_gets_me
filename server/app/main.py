import hmac
import logging
import traceback
import uuid
from contextlib import asynccontextmanager
from typing import Annotated, Any

from fastapi import Body, Depends, FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from redis.asyncio import Redis
from sqlalchemy import text

from app import limits
from app.ai import AiClient
from app.auth import current_user, issue_token
from app.config import Settings, get_settings
from app.db import create_engine
from app.errors import ApiError
from app.reflect import Reflect
from app.schemas import ReflectRequest
from app.webhooks import apply_event

log = logging.getLogger("ngm")
MAX_BODY_BYTES = 256 * 1024


class QuietErrors:
    """
    Turns an unexpected error into a plain 500 and logs where it happened, never its message:
    messages can contain what someone wrote.
    """

    def __init__(self, app):
        self.app = app

    async def __call__(self, scope, receive, send):
        started = False

        async def watch(message):
            nonlocal started
            started = True
            await send(message)

        try:
            await self.app(scope, receive, watch)
        except Exception as error:
            if scope["type"] != "http":
                raise
            where = "".join(traceback.format_tb(error.__traceback__))
            log.error("%s in %s\n%s", type(error).__name__, scope["path"], where)
            if not started:
                body = ApiError(500, "server_error", "Something went wrong. Try again.").body
                await JSONResponse(body, 500)(scope, receive, send)


def create_app(settings: Settings | None = None, ai: AiClient | None = None) -> FastAPI:
    settings = settings or get_settings()

    @asynccontextmanager
    async def lifespan(app: FastAPI):
        engine = create_engine(settings.database_url)
        redis = Redis.from_url(
            settings.redis_url, socket_timeout=2, socket_connect_timeout=2, decode_responses=True
        )
        client = ai or AiClient(settings)
        app.state.settings = settings
        app.state.engine = engine
        app.state.redis = redis
        app.state.reflect = Reflect(engine, redis, client)
        yield
        await client.close()
        await redis.aclose()
        await engine.dispose()

    app = FastAPI(title="Nobody Gets Me", lifespan=lifespan)
    if settings.cors_origins:
        app.add_middleware(
            CORSMiddleware,
            allow_origins=settings.cors_origins,
            allow_methods=["GET", "POST"],
            allow_headers=["*"],
        )
    app.add_middleware(QuietErrors)

    @app.exception_handler(ApiError)
    async def api_error(_: Request, error: ApiError):
        return JSONResponse(error.body, error.status)

    @app.exception_handler(RequestValidationError)
    async def invalid(_: Request, error: RequestValidationError):
        # FastAPI's own version sends back the input, which is what the person wrote.
        fields = [".".join(map(str, item["loc"])) for item in error.errors()]
        body = ApiError(422, "invalid_request", "Check the request.", fields=fields).body
        return JSONResponse(body, 422)

    async def small_body(request: Request) -> None:
        size = request.headers.get("content-length", "")
        if not size.isdigit() or int(size) > MAX_BODY_BYTES:
            raise ApiError(413, "too_long", "That's too long to read at once.")

    @app.get("/health")
    async def health(request: Request):
        """Whether the server can reach its database and Redis."""
        async with request.app.state.engine.connect() as db:
            await db.execute(text("select 1"))
        await request.app.state.redis.ping()
        return {"ok": True}

    @app.post("/v1/anonymous")
    async def anonymous(request: Request):
        """A random id for this phone, and the token that goes with every request."""
        address = request.client.host if request.client else "unknown"
        await limits.limit_new_ids(request.app.state.redis, settings, address)
        user_id = uuid.uuid4()
        return {"userId": str(user_id), "token": issue_token(user_id, settings)}

    # The second path is the one supabase-js calls for the app's `functions.invoke('reflect')`.
    @app.post("/v1/reflect", dependencies=[Depends(small_body)])
    @app.post("/functions/v1/reflect", dependencies=[Depends(small_body)], include_in_schema=False)
    async def reflect(
        request: Request,
        body: Annotated[ReflectRequest, Body()],
        user_id: Annotated[uuid.UUID, Depends(current_user)],
    ):
        result = await request.app.state.reflect.handle(user_id, body)
        return JSONResponse(result.model_dump(by_alias=True))

    @app.post("/v1/webhooks/revenuecat", dependencies=[Depends(small_body)])
    async def revenuecat(request: Request, payload: Annotated[dict[str, Any], Body()]):
        expected = settings.revenuecat_webhook_auth.get_secret_value()
        given = request.headers.get("authorization", "")
        if not expected or not hmac.compare_digest(given.encode(), expected.encode()):
            raise ApiError(401, "not_allowed", "Wrong or missing Authorization header.")
        event = payload.get("event")
        if isinstance(event, dict):
            await apply_event(request.app.state.engine, settings, event)
        return {"ok": True}

    return app
