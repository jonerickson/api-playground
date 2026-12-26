import json
import os
import threading
from datetime import timedelta

import requests
from flask import Flask, jsonify, request
from flask_jwt_extended import JWTManager, create_access_token, get_jwt_identity, jwt_required
from flask_limiter import Limiter
from flask_limiter.util import get_remote_address
from flask_marshmallow import Marshmallow
from flask_sqlalchemy import SQLAlchemy
from marshmallow import EXCLUDE, ValidationError, fields, pre_load, validate
from sqlalchemy import event
from sqlalchemy.engine import Engine
from werkzeug.exceptions import HTTPException

TOKEN_LIFETIME = timedelta(hours=1)
UPSTREAM_URL = os.environ["UPSTREAM_URL"]
PRIMES_BELOW = 100_000

# Alpine gives threads so little stack that deeply nested JSON would crash the process instead of raising an error.
threading.stack_size(8 * 1024 * 1024)

app = Flask(__name__)
app.config["JWT_SECRET_KEY"] = os.environ["JWT_SECRET"]
app.config["JWT_ACCESS_TOKEN_EXPIRES"] = TOKEN_LIFETIME
app.config["SQLALCHEMY_DATABASE_URI"] = os.getenv("DATABASE_URL", "sqlite:///../database.sqlite")

jwt = JWTManager(app)
db = SQLAlchemy(app)
ma = Marshmallow(app)
# Shared, so that requests reuse its connections.
upstream = requests.Session()


@event.listens_for(Engine, "connect")
def set_pragmas(connection, _):
    connection.execute("PRAGMA journal_mode = WAL")
    connection.execute("PRAGMA synchronous = NORMAL")
    connection.execute("PRAGMA busy_timeout = 5000")


limiter = Limiter(
    get_remote_address,
    app=app,
    application_limits=[f"{os.getenv('RATE_LIMIT', '100')} per minute"],
    headers_enabled=True,
    storage_uri="memory://",
)


class ApiException(Exception):
    def __init__(self, message, code, details=None):
        super().__init__(message)
        self.message = message
        self.code = code
        self.details = details


class Book(db.Model):
    __tablename__ = "books"
    # Without this, SQLite gives a deleted book's id to the next one.
    __table_args__ = {"sqlite_autoincrement": True}

    id = db.Column(db.Integer, primary_key=True)
    title = db.Column(db.String(255), nullable=False)
    author = db.Column(db.String(255), nullable=False)


class BookSchema(ma.Schema):
    class Meta:
        unknown = EXCLUDE

    id = fields.Integer(dump_only=True)
    title = fields.String(required=True, validate=validate.Length(min=1, max=255))
    author = fields.String(required=True, validate=validate.Length(min=1, max=255))

    @pre_load
    def trim(self, data, **kwargs):
        if not isinstance(data, dict):
            return {}
        return {key: value.strip() if isinstance(value, str) else value for key, value in data.items()}


def read_json():
    try:
        # Forced, because a request without a body has no content type to check.
        data = request.get_json(force=True)
        # Python also reads NaN, and text that is not valid Unicode, but neither is JSON.
        json.dumps(data, ensure_ascii=False, allow_nan=False).encode()
    except (ValueError, RecursionError):
        raise ApiException("The request body is not valid JSON.", 400)
    return data


book_schema = BookSchema()
books_schema = BookSchema(many=True)


def okay(data, code=200):
    return jsonify({"status": "okay", "data": data}), code


def fail(message, code, details=None):
    body = {"status": "error", "message": message}
    if details:
        body["details"] = details
    return jsonify(body), code


def find_book(id):
    id = int(id) if id.isascii() and id.isdigit() and len(id) < 20 else 0
    # SQLite cannot hold a larger number, and raises rather than finding nothing.
    book = db.session.get(Book, id) if id < 2**63 else None
    if book is None:
        raise ApiException("The book could not be found.", 404)
    return book


def validated(partial=False):
    try:
        return book_schema.load(read_json(), partial=partial)
    except ValidationError as err:
        raise ApiException("The request validation failed.", 422, err.messages)


@app.before_request
def negotiate():
    if not request.accept_mimetypes.accept_json and request.headers.get("Accept"):
        raise ApiException("This API only responds with application/json.", 406)
    if (request.content_length or "Transfer-Encoding" in request.headers) and request.mimetype != "application/json":
        raise ApiException("Request bodies must be application/json.", 415)


@app.before_request
def accept_any_case():
    # Flask-JWT-Extended only knows "Bearer", but schemes may be written in any case.
    scheme, _, token = request.headers.get("Authorization", "").partition(" ")
    if scheme.lower() == "bearer":
        request.environ["HTTP_AUTHORIZATION"] = f"Bearer {token}"


@app.get("/")
def index():
    return okay({
        "message": "Okay",
        "language": "Python",
        "framework": "Flask",
        "packages": ["Flask-JWT-Extended", "Flask-SQLAlchemy", "Flask-Marshmallow", "Flask-Limiter"],
    })


@app.post("/login")
def login():
    credentials = request.authorization
    if not credentials or (credentials.username, credentials.password) != ("test", "test"):
        raise ApiException("Bad username or password.", 401)

    return okay({
        "access_token": create_access_token(identity=credentials.username),
        "type": "bearer",
        "expires_in": int(TOKEN_LIFETIME.total_seconds()),
    })


@app.get("/me")
@jwt_required()
def me():
    return okay({"logged_in_as": get_jwt_identity()})


@app.get("/books")
@jwt_required()
def get_books():
    return okay(books_schema.dump(db.session.scalars(db.select(Book).order_by(Book.id))))


@app.get("/books/<id>")
@jwt_required()
def get_book_by_id(id):
    return okay(book_schema.dump(find_book(id)))


@app.post("/books")
@jwt_required()
def create_book():
    book = Book(**validated())
    db.session.add(book)
    db.session.commit()

    return okay(book_schema.dump(book), 201)


@app.put("/books/<id>")
@jwt_required()
def update_book(id):
    book = find_book(id)
    for name, value in validated(partial=True).items():
        setattr(book, name, value)
    db.session.commit()

    return okay(book_schema.dump(book))


@app.delete("/books/<id>")
@jwt_required()
def delete_book(id):
    db.session.delete(find_book(id))
    db.session.commit()

    return "", 204


@app.get("/wait")
@jwt_required()
def wait():
    try:
        response = upstream.get(UPSTREAM_URL, timeout=5, allow_redirects=False)
        body = response.json() if response.status_code == 200 else None
    except requests.RequestException:
        body = None

    message = body.get("message") if isinstance(body, dict) else None
    if not isinstance(message, str):
        raise ApiException("The slow service did not answer.", 502)
    return okay({"message": message})


@app.get("/primes")
@jwt_required()
def count_primes():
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

    return okay({"below": PRIMES_BELOW, "count": count})


def book_lines():
    for number in range(1, 1001):
        book = {"id": number, "title": f"Book {number}", "author": f"Author {number}"}
        yield json.dumps(book, separators=(",", ":")) + "\n"


@app.get("/stream")
@jwt_required()
def stream_books():
    return app.response_class(book_lines(), mimetype="application/x-ndjson")


@jwt.token_verification_loader
def has_an_end(header, payload):
    return "exp" in payload


@jwt.unauthorized_loader
@jwt.invalid_token_loader
def unauthenticated(reason):
    return fail("Unauthenticated.", 401)


@jwt.expired_token_loader
@jwt.token_verification_failed_loader
def refused(header, payload):
    return fail("Unauthenticated.", 401)


@app.errorhandler(ApiException)
def handle_api_exception(err):
    return fail(err.message, err.code, err.details)


@app.errorhandler(HTTPException)
def handle_http_exception(err):
    messages = {
        400: "The request body is not valid JSON.",
        404: "The page could not be found.",
        405: "The method is not allowed.",
        429: "Too many requests.",
    }
    return fail(messages.get(err.code, err.description), err.code)


@app.errorhandler(Exception)
def handle_exception(err):
    app.logger.exception("Unhandled exception")
    return fail("Something went wrong.", 500)
