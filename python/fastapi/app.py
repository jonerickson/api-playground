import json
import os
import time
from contextlib import asynccontextmanager
from datetime import UTC, datetime, timedelta
from math import ceil
from typing import Annotated, Literal

import aiohttp
import jwt
from fastapi import APIRouter, Depends, FastAPI, Request, Response
from fastapi.responses import JSONResponse, StreamingResponse
from fastapi.security import HTTPAuthorizationCredentials, HTTPBasic, HTTPBasicCredentials, HTTPBearer
from limits import RateLimitItemPerMinute
from limits.storage import MemoryStorage
from limits.strategies import FixedWindowRateLimiter
from pydantic import BaseModel, StringConstraints, ValidationError
from pydantic_core import from_json
from sqlalchemy import String, create_engine, event, select
from sqlalchemy.orm import DeclarativeBase, Mapped, Session, mapped_column
from starlette.exceptions import HTTPException

JWT_SECRET = os.environ["JWT_SECRET"]
TOKEN_LIFETIME = timedelta(hours=1)
UPSTREAM_URL = os.environ["UPSTREAM_URL"]
PRIMES_BELOW = 100_000
READ = ["GET", "HEAD"]

engine = create_engine(
    os.getenv("DATABASE_URL", "sqlite:///database.sqlite"),
    connect_args={"check_same_thread": False},
)


@event.listens_for(engine, "connect")
def set_pragmas(connection, _):
    connection.execute("PRAGMA journal_mode = WAL")
    connection.execute("PRAGMA synchronous = NORMAL")
    connection.execute("PRAGMA busy_timeout = 5000")


class Base(DeclarativeBase):
    pass


class Book(Base):
    __tablename__ = "books"
    # Without this, SQLite gives a deleted book's id to the next one.
    __table_args__ = {"sqlite_autoincrement": True}

    id: Mapped[int] = mapped_column(primary_key=True)
    title: Mapped[str] = mapped_column(String(255))
    author: Mapped[str] = mapped_column(String(255))


Base.metadata.create_all(engine)

Text = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=255)]


class NewBook(BaseModel):
    title: Text
    author: Text


class BookChanges(BaseModel):
    title: Text = ""
    author: Text = ""


class BookOut(BaseModel):
    id: int
    title: str
    author: str


class Okay[T](BaseModel):
    status: Literal["okay"] = "okay"
    data: T


class ApiError(Exception):
    def __init__(self, message, status, details=None):
        super().__init__(message)
        self.message = message
        self.status = status
        self.details = details


def fail(message, status, details=None, headers=None):
    body = {"status": "error", "message": message}
    if details:
        body["details"] = details
    return JSONResponse(body, status, headers)


@asynccontextmanager
async def lifespan(app):
    # Shared, so that requests reuse its connections. Its usual cap of 100 would leave callers queueing for one.
    connector = aiohttp.TCPConnector(limit=0)
    async with aiohttp.ClientSession(connector=connector, timeout=aiohttp.ClientTimeout(total=5)) as upstream:
        yield {"upstream": upstream}


# The contract is in openapi.yaml, so FastAPI's own pages about it are off.
app = FastAPI(openapi_url=None, lifespan=lifespan, redirect_slashes=False)
limiter = FixedWindowRateLimiter(MemoryStorage())
limit = RateLimitItemPerMinute(int(os.getenv("RATE_LIMIT", "100")))


def refusal(request: Request):
    accepted = [kind.partition(";")[0].strip().lower() for kind in request.headers.get("accept", "*/*").split(",")]
    if not {"*/*", "application/*", "application/json"}.intersection(accepted):
        return fail("This API only responds with application/json.", 406)

    has_body = request.headers.get("content-length", "0") != "0" or "transfer-encoding" in request.headers
    kind = request.headers.get("content-type", "").partition(";")[0].strip().lower()
    if has_body and kind != "application/json":
        return fail("Request bodies must be application/json.", 415)


@app.middleware("http")
async def limit_and_negotiate(request: Request, call_next):
    client = request.client.host
    allowed = limiter.hit(limit, client)
    window = limiter.get_window_stats(limit, client)
    headers = {"X-RateLimit-Limit": str(limit.amount), "X-RateLimit-Remaining": str(max(window.remaining, 0))}
    if not allowed:
        headers["Retry-After"] = str(max(ceil(window.reset_time - time.time()), 1))
        return fail("Too many requests.", 429, headers=headers)

    response = refusal(request) or await call_next(request)
    response.headers.update(headers)
    return response


def signed_in(credentials: Annotated[HTTPAuthorizationCredentials | None, Depends(HTTPBearer(auto_error=False))]):
    try:
        token = credentials.credentials if credentials else ""
        return jwt.decode(token, JWT_SECRET, algorithms=["HS256"], options={"require": ["exp"]}).get("sub")
    except jwt.InvalidTokenError:
        raise ApiError("Unauthenticated.", 401)


# Only read here. Whether it makes sense is checked after finding the book, as a missing one matters more.
async def read_body(request: Request):
    return await request.body()


Username = Annotated[str, Depends(signed_in)]
Body = Annotated[bytes, Depends(read_body)]


def find_book(session: Session, id: str):
    number = int(id) if id.isascii() and id.isdigit() and len(id) < 20 else 0
    # SQLite cannot hold a larger number, and raises rather than finding nothing.
    book = session.get(Book, number) if number < 2**63 else None
    if book is None:
        raise ApiError("The book could not be found.", 404)
    return book


def validated(model: type[BaseModel], body: bytes):
    try:
        data = from_json(body, allow_inf_nan=False)
    except ValueError:
        raise ApiError("The request body is not valid JSON.", 400)

    try:
        return model.model_validate(data if isinstance(data, dict) else {}).model_dump(exclude_unset=True)
    except ValidationError as err:
        details = {}
        for error in err.errors():
            details.setdefault(error["loc"][0], []).append(error["msg"])
        raise ApiError("The request validation failed.", 422, details)


@app.api_route("/", methods=READ)
def index():
    return {"status": "okay", "data": {
        "message": "Okay",
        "language": "Python",
        "framework": "FastAPI",
        "packages": ["SQLAlchemy", "Pydantic", "PyJWT", "limits"],
    }}


@app.post("/login")
def login(credentials: Annotated[HTTPBasicCredentials | None, Depends(HTTPBasic(auto_error=False))]):
    if not credentials or (credentials.username, credentials.password) != ("test", "test"):
        raise ApiError("Bad username or password.", 401)

    claims = {"sub": credentials.username, "exp": datetime.now(UTC) + TOKEN_LIFETIME}
    return {"status": "okay", "data": {
        "access_token": jwt.encode(claims, JWT_SECRET, algorithm="HS256"),
        "type": "bearer",
        "expires_in": int(TOKEN_LIFETIME.total_seconds()),
    }}


@app.api_route("/me", methods=READ)
def me(username: Username):
    return {"status": "okay", "data": {"logged_in_as": username}}


# Each of these closes its session itself. A session from Depends() stays open until the answer is ready, and
# under load, answers waiting for a thread would hold every connection that the busy threads are waiting for.
books = APIRouter(prefix="/books", dependencies=[Depends(signed_in)])


@books.api_route("", methods=READ, response_model=Okay[list[BookOut]])
def get_books():
    with Session(engine) as session:
        return {"data": session.scalars(select(Book).order_by(Book.id)).all()}


@books.api_route("/{id}", methods=READ, response_model=Okay[BookOut])
def get_book(id: str):
    with Session(engine) as session:
        return {"data": find_book(session, id)}


@books.post("", status_code=201, response_model=Okay[BookOut])
def create_book(body: Body):
    book = Book(**validated(NewBook, body))
    with Session(engine) as session:
        session.add(book)
        session.commit()
        session.refresh(book)

    return {"data": book}


@books.put("/{id}", response_model=Okay[BookOut])
def update_book(id: str, body: Body):
    with Session(engine) as session:
        book = find_book(session, id)
        for name, value in validated(BookChanges, body).items():
            setattr(book, name, value)
        session.commit()
        session.refresh(book)

    return {"data": book}


@books.delete("/{id}", status_code=204, response_class=Response)
def delete_book(id: str):
    with Session(engine) as session:
        session.delete(find_book(session, id))
        session.commit()


app.include_router(books)


@app.api_route("/wait", methods=READ)
async def wait(request: Request, username: Username):
    try:
        async with request.state.upstream.get(UPSTREAM_URL, allow_redirects=False) as response:
            body = await response.json(content_type=None) if response.status == 200 else None
    except (aiohttp.ClientError, TimeoutError, ValueError):
        body = None

    message = body.get("message") if isinstance(body, dict) else None
    if not isinstance(message, str):
        raise ApiError("The slow service did not answer.", 502)
    return {"status": "okay", "data": {"message": message}}


# Not async, so that it runs in a thread and the event loop can go on answering others.
@app.api_route("/primes", methods=READ)
def count_primes(username: Username):
    marked = [False] * PRIMES_BELOW
    i = 2
    while i * i < PRIMES_BELOW:
        if not marked[i]:
            for multiple in range(i * i, PRIMES_BELOW, i):
                marked[multiple] = True
        i += 1

    count = 0
    for number in range(2, PRIMES_BELOW):
        if not marked[number]:
            count += 1

    return {"status": "okay", "data": {"below": PRIMES_BELOW, "count": count}}


class NdjsonResponse(StreamingResponse):
    media_type = "application/x-ndjson"


@app.api_route("/stream", methods=READ, response_class=NdjsonResponse)
async def stream_books(username: Username):
    for number in range(1, 1001):
        book = {"id": number, "title": f"Book {number}", "author": f"Author {number}"}
        yield json.dumps(book, separators=(",", ":")) + "\n"


@app.exception_handler(ApiError)
async def handle_api_error(request, err):
    return fail(err.message, err.status, err.details)


@app.exception_handler(HTTPException)
async def handle_http_exception(request, err):
    messages = {
        401: "Bad username or password.",
        404: "The page could not be found.",
        405: "The method is not allowed.",
    }
    return fail(messages.get(err.status_code, err.detail), err.status_code)


# Uvicorn logs the exception itself.
@app.exception_handler(Exception)
async def handle_exception(request, err):
    return fail("Something went wrong.", 500)
