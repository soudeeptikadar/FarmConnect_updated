"""FarmConnect API: OTP sign-in and per-account SQLite state persistence."""

from __future__ import annotations

import hashlib
import hmac
import base64
from datetime import date
import json
import os
import re
import secrets
import sqlite3
import time
from urllib.parse import urlencode
from urllib.request import urlopen
from contextlib import contextmanager
from pathlib import Path
from typing import Any

from dotenv import load_dotenv
from fastapi import Depends, FastAPI, Header, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

ROOT = Path(__file__).resolve().parent
load_dotenv(ROOT.parent / ".env")
DB_PATH = Path(os.getenv("DATABASE_PATH", str(ROOT / "farmconnect.db")))
if not DB_PATH.is_absolute():
    DB_PATH = ROOT.parent / DB_PATH
SECRET_KEY = os.getenv("SECRET_KEY", "")
OTP_DEV_MODE = os.getenv("OTP_DEV_MODE", "false").lower() == "true"
DEV_OTP = os.getenv("DEV_OTP", "4829")
TOKEN_TTL_SECONDS = int(os.getenv("TOKEN_TTL_SECONDS", "604800"))
AGMARKNET_API_KEY = os.getenv("AGMARKNET_API_KEY", "").strip()
FRONTEND_ORIGINS = [
    origin.strip()
    for origin in os.getenv("FRONTEND_ORIGIN", "http://localhost:3000").split(",")
    if origin.strip()
]

if len(SECRET_KEY) < 32 or SECRET_KEY == "replace-with-a-long-random-secret":
    raise RuntimeError("Set SECRET_KEY to at least 32 random characters in .env before starting the API.")


@contextmanager
def database():
    DB_PATH.parent.mkdir(parents=True, exist_ok=True)
    connection = sqlite3.connect(DB_PATH, timeout=10)
    connection.row_factory = sqlite3.Row
    try:
        yield connection
        connection.commit()
    except Exception:
        connection.rollback()
        raise
    finally:
        connection.close()


def init_db() -> None:
    with database() as db:
        db.executescript(
            """
            CREATE TABLE IF NOT EXISTS users (
                id TEXT PRIMARY KEY,
                phone TEXT NOT NULL UNIQUE,
                role TEXT NOT NULL CHECK(role IN ('farmer', 'buyer', 'admin')),
                full_name TEXT NOT NULL DEFAULT '',
                created_at INTEGER NOT NULL
            );
            CREATE TABLE IF NOT EXISTS otp_codes (
                phone TEXT PRIMARY KEY,
                code_hash TEXT NOT NULL,
                expires_at INTEGER NOT NULL,
                attempts INTEGER NOT NULL DEFAULT 0
            );
            CREATE TABLE IF NOT EXISTS app_states (
                user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
                state_json TEXT NOT NULL,
                updated_at INTEGER NOT NULL
            );
            CREATE TABLE IF NOT EXISTS listing_offers (
                id TEXT PRIMARY KEY,
                listing_id TEXT NOT NULL,
                buyer_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
                offer_json TEXT NOT NULL,
                status TEXT NOT NULL CHECK(status IN ('pending', 'accepted', 'rejected')),
                created_at INTEGER NOT NULL
            );
            CREATE TABLE IF NOT EXISTS marketplace_listings (
                id TEXT PRIMARY KEY,
                farmer_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
                listing_json TEXT NOT NULL,
                created_at INTEGER NOT NULL
            );
            CREATE INDEX IF NOT EXISTS idx_marketplace_listings_created ON marketplace_listings(created_at DESC);
            CREATE INDEX IF NOT EXISTS idx_listing_offers_listing ON listing_offers(listing_id, created_at DESC);
            CREATE TABLE IF NOT EXISTS buyer_demands (
                id TEXT PRIMARY KEY,
                buyer_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
                demand_json TEXT NOT NULL,
                created_at INTEGER NOT NULL
            );
            CREATE TABLE IF NOT EXISTS demand_responses (
                demand_id TEXT NOT NULL REFERENCES buyer_demands(id) ON DELETE CASCADE,
                farmer_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
                status TEXT NOT NULL CHECK(status IN ('sent', 'skipped')),
                response_json TEXT NOT NULL DEFAULT '{}',
                updated_at INTEGER NOT NULL,
                PRIMARY KEY(demand_id, farmer_id)
            );
            CREATE TABLE IF NOT EXISTS match_requests (
                demand_id TEXT NOT NULL REFERENCES buyer_demands(id) ON DELETE CASCADE,
                farmer_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
                requested_by TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
                created_at INTEGER NOT NULL,
                PRIMARY KEY(demand_id, farmer_id)
            );
            CREATE TABLE IF NOT EXISTS delivery_codes (
                demand_id TEXT PRIMARY KEY REFERENCES buyer_demands(id) ON DELETE CASCADE,
                code_hash TEXT NOT NULL,
                expires_at INTEGER NOT NULL,
                attempts INTEGER NOT NULL DEFAULT 0,
                used_at INTEGER,
                created_at INTEGER NOT NULL
            );
            CREATE INDEX IF NOT EXISTS idx_buyer_demands_created ON buyer_demands(created_at DESC);
            """
        )
        columns = {row[1] for row in db.execute("PRAGMA table_info(demand_responses)").fetchall()}
        if "response_json" not in columns:
            db.execute("ALTER TABLE demand_responses ADD COLUMN response_json TEXT NOT NULL DEFAULT '{}'")


app = FastAPI(title="FarmConnect API", version="1.0.0", description="Persistent API for the FarmConnect React app")
app.add_middleware(
    CORSMiddleware,
    allow_origins=FRONTEND_ORIGINS,
    allow_credentials=True,
    allow_methods=["GET", "POST", "PUT", "PATCH", "OPTIONS"],
    allow_headers=["Authorization", "Content-Type"],
)

_mandi_cache: dict[str, tuple[float, dict[str, Any]]] = {}


class OtpRequest(BaseModel):
    phone: str = Field(min_length=10, max_length=16)


class VerifyRequest(BaseModel):
    phone: str = Field(min_length=10, max_length=16)
    otp: str = Field(pattern=r"^\d{4,8}$")
    role: str = Field(pattern=r"^(farmer|buyer|admin)$")
    mode: str = Field(default="signin", pattern=r"^(signin|register)$")
    full_name: str = Field(default="", max_length=120)
    org_location: str = Field(default="", max_length=180)
    pincode: str = Field(default="", pattern=r"^$|^\d{6}$")


class DemoFarmerLoginRequest(BaseModel):
    account: str = Field(pattern=r"^farmer-[abc]$")


class ListingOfferRequest(BaseModel):
    listing_id: str = Field(min_length=1, max_length=120)
    crop: str = Field(min_length=1, max_length=120)
    farmer_name: str = Field(default="", max_length=120)
    buyer_name: str = Field(default="Buyer", max_length=120)
    quantity_qtl: float = Field(gt=0, le=100000)
    price_per_qtl: float = Field(gt=0, le=100000000)


class ListingOfferStatusRequest(BaseModel):
    status: str = Field(pattern=r"^(accepted|rejected)$")


class ListingPriceRequest(BaseModel):
    price_per_qtl: float = Field(gt=0, le=100000000)


class BuyerDemandRequest(BaseModel):
    crop: str = Field(min_length=1, max_length=120)
    quantity_qtl: float = Field(gt=0, le=100000)
    buyer_name: str = Field(default="FreshMart Retail", max_length=120)
    city: str = Field(min_length=1, max_length=180)
    price_per_qtl: float = Field(gt=0, le=100000000)
    pickup_timing: str = Field(default="Pickup in 3 Days", max_length=80)
    delivery_deadline: str | None = Field(default=None, pattern=r"^\d{4}-\d{2}-\d{2}$")


class BuyerDemandResponseRequest(BaseModel):
    status: str = Field(pattern=r"^(sent|skipped|approved|rejected)$")
    farmer_id: str | None = Field(default=None, max_length=120)
    quantity_qtl: float | None = Field(default=None, gt=0, le=100000)
    price_per_qtl: float | None = Field(default=None, gt=0, le=100000000)
    available_date: str | None = Field(default=None, max_length=40)
    location: str = Field(default="", max_length=180)
    notes: str = Field(default="", max_length=1000)


def owned_listing_ids(db: sqlite3.Connection, user_id: str) -> set[str]:
    row = db.execute("SELECT state_json FROM app_states WHERE user_id = ?", (user_id,)).fetchone()
    if not row:
        return set()
    try:
        state = json.loads(row["state_json"])
        return {
            str(listing["id"])
            for listing in state.get("listings", [])
            if isinstance(listing, dict) and listing.get("isOwnedByCurrentFarmer") and listing.get("id")
        }
    except (TypeError, ValueError, json.JSONDecodeError):
        return set()


def offer_payload(row: sqlite3.Row) -> dict[str, Any]:
    payload = json.loads(row["offer_json"])
    payload["status"] = row["status"]
    return payload


def normalize_phone(value: str) -> str:
    digits = re.sub(r"\D", "", value)
    if len(digits) == 12 and digits.startswith("91"):
        digits = digits[2:]
    if len(digits) != 10:
        raise HTTPException(status_code=422, detail="Enter a valid 10-digit mobile number")
    return digits


ADMIN_PHONES = {
    re.sub(r"\D", "", value)[-10:]
    for value in os.getenv("ADMIN_PHONES", "").split(",")
    if len(re.sub(r"\D", "", value)) >= 10
}


def make_token(user_id: str, role: str) -> str:
    payload = {"sub": user_id, "role": role, "exp": int(time.time()) + TOKEN_TTL_SECONDS}
    encoded = base64.urlsafe_b64encode(json.dumps(payload, separators=(",", ":")).encode()).rstrip(b"=")
    signature = hmac.new(SECRET_KEY.encode(), encoded, hashlib.sha256).digest()
    return encoded.decode() + "." + base64.urlsafe_b64encode(signature).rstrip(b"=").decode()


def require_user(authorization: str | None = Header(default=None)) -> dict[str, str]:
    if not authorization or not authorization.startswith("Bearer "):
        raise HTTPException(status_code=401, detail="Sign in to access FarmConnect data")
    try:
        payload_part, signature_part = authorization[7:].split(".", 1)
        payload_bytes = payload_part.encode()
        expected = hmac.new(SECRET_KEY.encode(), payload_bytes, hashlib.sha256).digest()
        padded = signature_part + "=" * (-len(signature_part) % 4)
        supplied = base64.urlsafe_b64decode(padded)
        if not hmac.compare_digest(expected, supplied):
            raise ValueError("invalid signature")
        payload_padded = payload_part + "=" * (-len(payload_part) % 4)
        payload = json.loads(base64.urlsafe_b64decode(payload_padded))
        if int(payload["exp"]) < int(time.time()):
            raise ValueError("expired token")
        with database() as db:
            user = db.execute("SELECT id, phone, role, full_name FROM users WHERE id = ?", (payload["sub"],)).fetchone()
        if not user:
            raise ValueError("unknown user")
        return dict(user)
    except (ValueError, KeyError, TypeError, json.JSONDecodeError):
        raise HTTPException(status_code=401, detail="Session is invalid or expired") from None


@app.on_event("startup")
def startup() -> None:
    init_db()


@app.get("/api/health")
def health() -> dict[str, str]:
    return {"status": "ok", "service": "FarmConnect API"}


@app.post("/api/listing-offers")
def create_listing_offer(body: ListingOfferRequest, user: dict[str, str] = Depends(require_user)) -> dict[str, Any]:
    if user["role"] != "buyer":
        raise HTTPException(status_code=403, detail="Sign in as a buyer to send a listing offer")
    now = int(time.time() * 1000)
    offer_id = secrets.token_hex(16)
    payload = {
        "id": offer_id,
        "listingId": body.listing_id,
        "crop": body.crop,
        "farmerName": body.farmer_name,
        "buyerName": body.buyer_name,
        "quantityQtl": body.quantity_qtl,
        "pricePerQtl": body.price_per_qtl,
        "status": "pending",
        "createdAt": now,
    }
    with database() as db:
        db.execute(
            "INSERT INTO listing_offers(id, listing_id, buyer_id, offer_json, status, created_at) VALUES(?, ?, ?, ?, 'pending', ?)",
            (offer_id, body.listing_id, user["id"], json.dumps(payload, ensure_ascii=False), now),
        )
    return payload


@app.get("/api/listing-offers")
def get_listing_offers(listing_ids: str = "", user: dict[str, str] = Depends(require_user)) -> list[dict[str, Any]]:
    if user["role"] == "admin":
        with database() as db:
            rows = db.execute(
                "SELECT o.offer_json, o.status, o.buyer_id, l.farmer_id, l.listing_json, "
                "b.full_name AS buyer_full_name, f.full_name AS farmer_full_name "
                "FROM listing_offers o "
                "LEFT JOIN marketplace_listings l ON l.id = o.listing_id "
                "LEFT JOIN users b ON b.id = o.buyer_id "
                "LEFT JOIN users f ON f.id = l.farmer_id "
                "ORDER BY o.created_at DESC"
            ).fetchall()
        offers = []
        for row in rows:
            offer = json.loads(row["offer_json"])
            listing = json.loads(row["listing_json"]) if row["listing_json"] else {}
            offer.update({
                "status": row["status"], "buyerId": row["buyer_id"],
                "buyerName": row["buyer_full_name"] or offer.get("buyerName", "Buyer"),
                "farmerId": row["farmer_id"],
                "farmerName": row["farmer_full_name"] or offer.get("farmerName", "Farmer"),
                "location": listing.get("location", ""),
            })
            offers.append(offer)
        return offers
    if user["role"] != "farmer":
        raise HTTPException(status_code=403, detail="Sign in as a farmer or admin to view listing offers")
    requested_ids = {value.strip() for value in listing_ids.split(",") if value.strip()}
    if not requested_ids:
        return []
    with database() as db:
        valid_ids = requested_ids.intersection(owned_listing_ids(db, user["id"]))
        if not valid_ids:
            return []
        placeholders = ",".join("?" for _ in valid_ids)
        rows = db.execute(
            f"SELECT offer_json, status FROM listing_offers WHERE listing_id IN ({placeholders}) ORDER BY created_at DESC",
            tuple(valid_ids),
        ).fetchall()
    return [offer_payload(row) for row in rows]


@app.patch("/api/listing-offers/{offer_id}")
def update_listing_offer(offer_id: str, body: ListingOfferStatusRequest, user: dict[str, str] = Depends(require_user)) -> dict[str, Any]:
    if user["role"] not in {"farmer", "admin"}:
        raise HTTPException(status_code=403, detail="Sign in as a farmer or admin to respond to listing offers")
    with database() as db:
        row = db.execute("SELECT offer_json, status, listing_id FROM listing_offers WHERE id = ?", (offer_id,)).fetchone()
        listing_owner = db.execute("SELECT farmer_id FROM marketplace_listings WHERE id = ?", (row["listing_id"],)).fetchone() if row else None
        if not row or (user["role"] == "farmer" and (
            (listing_owner and listing_owner["farmer_id"] != user["id"])
            or (not listing_owner and row["listing_id"] not in owned_listing_ids(db, user["id"]))
        )):
            raise HTTPException(status_code=404, detail="Offer not found for your listings")
        db.execute("UPDATE listing_offers SET status = ? WHERE id = ?", (body.status, offer_id))
        updated = db.execute("SELECT offer_json, status FROM listing_offers WHERE id = ?", (offer_id,)).fetchone()
    return offer_payload(updated)


@app.post("/api/buyer-demands")
def create_buyer_demand(body: BuyerDemandRequest, user: dict[str, str] = Depends(require_user)) -> dict[str, Any]:
    if user["role"] != "buyer":
        raise HTTPException(status_code=403, detail="Sign in as a buyer to post crop demand")
    if body.delivery_deadline:
        try:
            if date.fromisoformat(body.delivery_deadline) < date.today():
                raise HTTPException(status_code=422, detail="Delivery deadline must be today or later")
        except ValueError:
            raise HTTPException(status_code=422, detail="Enter a valid delivery deadline") from None
    demand_id = f"dmd-{secrets.token_hex(12)}"
    created_at = int(time.time() * 1000)
    demand = {
        "id": demand_id,
        "crop": body.crop,
        "quantityQtl": body.quantity_qtl,
        "buyerName": body.buyer_name,
        "city": body.city,
        "pricePerQtl": body.price_per_qtl,
        "pickupTiming": body.pickup_timing,
        "deliveryDeadline": body.delivery_deadline,
        "status": "open",
        "createdAt": created_at,
    }
    with database() as db:
        db.execute(
            "INSERT INTO buyer_demands(id, buyer_id, demand_json, created_at) VALUES(?, ?, ?, ?)",
            (demand_id, user["id"], json.dumps(demand, ensure_ascii=False), created_at),
        )
    return demand


@app.get("/api/buyer-demands")
def get_buyer_demands(user: dict[str, str] = Depends(require_user)) -> list[dict[str, Any]]:
    if user["role"] in {"buyer", "admin"}:
        with database() as db:
            if user["role"] == "admin":
                rows = db.execute(
                    "SELECT d.id, d.demand_json, d.created_at FROM buyer_demands d ORDER BY d.created_at DESC"
                ).fetchall()
            else:
                rows = db.execute(
                    "SELECT d.id, d.demand_json, d.created_at FROM buyer_demands d "
                    "WHERE d.buyer_id = ? ORDER BY d.created_at DESC", (user["id"],)
                ).fetchall()
            demands = []
            for row in rows:
                demand = json.loads(row["demand_json"])
                offer_rows = db.execute(
                    "SELECT r.farmer_id, r.status, r.response_json FROM demand_responses r "
                    "WHERE r.demand_id = ? AND r.status = 'sent' "
                    "AND json_extract(r.response_json, '$.quantityQtl') IS NOT NULL "
                    "ORDER BY r.updated_at DESC", (row["id"],)
                ).fetchall()
                demand["offers"] = [json.loads(offer["response_json"]) | {"farmerId": offer["farmer_id"]} for offer in offer_rows]
                request_rows = db.execute(
                    "SELECT farmer_id FROM match_requests WHERE demand_id = ?", (row["id"],)
                ).fetchall()
                demand["matchRequests"] = [request["farmer_id"] for request in request_rows]
                demands.append(demand)
        return demands
    if user["role"] != "farmer":
        raise HTTPException(status_code=403, detail="Sign in as a buyer, farmer, or admin to view demands")
    with database() as db:
        rows = db.execute(
            "SELECT d.id, d.demand_json, "
            "CASE WHEN r.status = 'sent' AND json_extract(r.response_json, '$.quantityQtl') IS NULL "
            "THEN 'open' ELSE COALESCE(r.status, 'open') END AS farmer_status, "
            "EXISTS(SELECT 1 FROM match_requests m WHERE m.demand_id = d.id AND m.farmer_id = ?) AS match_requested "
            "FROM buyer_demands d LEFT JOIN demand_responses r "
            "ON r.demand_id = d.id AND r.farmer_id = ? ORDER BY d.created_at DESC",
            (user["id"], user["id"]),
        ).fetchall()
    demands: list[dict[str, Any]] = []
    for row in rows:
        demand = json.loads(row["demand_json"])
        demand["status"] = row["farmer_status"]
        demand["matchRequested"] = bool(row["match_requested"])
        demands.append(demand)
    return demands


class MatchRequestBody(BaseModel):
    farmer_id: str = Field(min_length=1, max_length=120)


@app.post("/api/buyer-demands/{demand_id}/match-requests")
def request_demand_match(
    demand_id: str,
    body: MatchRequestBody,
    user: dict[str, str] = Depends(require_user),
) -> dict[str, str]:
    if user["role"] != "admin":
        raise HTTPException(status_code=403, detail="Only an administrator can send a match request")
    with database() as db:
        demand_row = db.execute("SELECT demand_json FROM buyer_demands WHERE id = ?", (demand_id,)).fetchone()
        farmer = db.execute("SELECT id, role FROM users WHERE id = ?", (body.farmer_id,)).fetchone()
        if not demand_row:
            raise HTTPException(status_code=404, detail="Buyer demand not found")
        if not farmer or farmer["role"] != "farmer":
            raise HTTPException(status_code=404, detail="Farmer account not found")
        demand = json.loads(demand_row["demand_json"])
        listing_rows = db.execute(
            "SELECT listing_json FROM marketplace_listings WHERE farmer_id = ?", (body.farmer_id,)
        ).fetchall()
        if not any(json.loads(row["listing_json"]).get("crop") == demand.get("crop") for row in listing_rows):
            raise HTTPException(status_code=422, detail="This farmer has no active listing for the requested crop")
        db.execute(
            "INSERT INTO match_requests(demand_id, farmer_id, requested_by, created_at) VALUES(?, ?, ?, ?) "
            "ON CONFLICT(demand_id, farmer_id) DO NOTHING",
            (demand_id, body.farmer_id, user["id"], int(time.time() * 1000)),
        )
    return {"demandId": demand_id, "farmerId": body.farmer_id, "status": "requested"}


@app.post("/api/buyer-demands/{demand_id}/dispatch")
def dispatch_buyer_demand(demand_id: str, user: dict[str, str] = Depends(require_user)) -> dict[str, str]:
    if user["role"] != "admin":
        raise HTTPException(status_code=403, detail="Only an administrator can dispatch an order")
    with database() as db:
        row = db.execute("SELECT demand_json FROM buyer_demands WHERE id = ?", (demand_id,)).fetchone()
        if not row:
            raise HTTPException(status_code=404, detail="Buyer demand not found")
        demand = json.loads(row["demand_json"])
        approved_rows = db.execute(
            "SELECT response_json FROM demand_responses WHERE demand_id = ? AND status = 'sent'",
            (demand_id,),
        ).fetchall()
        approved_qtl = sum(
            float(offer.get("quantityQtl") or 0)
            for offer in (json.loads(item["response_json"]) for item in approved_rows)
            if offer.get("status") == "approved"
        )
        if approved_qtl <= 0:
            raise HTTPException(status_code=409, detail="Approve at least one farmer offer before dispatch")
        demand["status"] = "transit"
        demand["dispatchedAt"] = int(time.time() * 1000)
        db.execute(
            "UPDATE buyer_demands SET demand_json = ? WHERE id = ?",
            (json.dumps(demand, ensure_ascii=False), demand_id),
        )
    return {"id": demand_id, "status": "transit"}


@app.post("/api/buyer-demands/{demand_id}/delivery-code")
def issue_delivery_code(demand_id: str, user: dict[str, str] = Depends(require_user)) -> dict[str, Any]:
    if user["role"] != "buyer":
        raise HTTPException(status_code=403, detail="Only the buyer can request the delivery code")
    if not OTP_DEV_MODE:
        raise HTTPException(status_code=503, detail="Delivery code SMS is not configured")
    now = int(time.time())
    code = f"{secrets.randbelow(10000):04d}"
    code_hash = hashlib.sha256(f"{demand_id}:{code}:{SECRET_KEY}".encode()).hexdigest()
    with database() as db:
        row = db.execute("SELECT buyer_id, demand_json FROM buyer_demands WHERE id = ?", (demand_id,)).fetchone()
        if not row or row["buyer_id"] != user["id"]:
            raise HTTPException(status_code=404, detail="Order not found for this buyer")
        demand = json.loads(row["demand_json"])
        if demand.get("status") != "transit":
            raise HTTPException(status_code=409, detail="The delivery code is available after dispatch")
        db.execute(
            "INSERT INTO delivery_codes(demand_id, code_hash, expires_at, attempts, used_at, created_at) "
            "VALUES(?, ?, ?, 0, NULL, ?) ON CONFLICT(demand_id) DO UPDATE SET "
            "code_hash=excluded.code_hash, expires_at=excluded.expires_at, attempts=0, used_at=NULL, created_at=excluded.created_at",
            (demand_id, code_hash, now + 900, now),
        )
    return {"id": demand_id, "deliveryCode": code, "expiresInSeconds": 900}


class DeliveryConfirmationRequest(BaseModel):
    code: str = Field(pattern=r"^\d{4}$")


@app.post("/api/buyer-demands/{demand_id}/confirm-delivery")
def confirm_buyer_demand_delivery(
    demand_id: str,
    body: DeliveryConfirmationRequest,
    user: dict[str, str] = Depends(require_user),
) -> dict[str, str]:
    if user["role"] != "admin":
        raise HTTPException(status_code=403, detail="Only an administrator can confirm delivery")
    error: tuple[int, str] | None = None
    with database() as db:
        code_row = db.execute("SELECT code_hash, expires_at, attempts, used_at FROM delivery_codes WHERE demand_id = ?", (demand_id,)).fetchone()
        demand_row = db.execute("SELECT demand_json FROM buyer_demands WHERE id = ?", (demand_id,)).fetchone()
        if not demand_row:
            raise HTTPException(status_code=404, detail="Buyer demand not found")
        if not code_row or code_row["used_at"] is not None or int(code_row["expires_at"]) < int(time.time()):
            error = (400, "Delivery code is missing, expired, or already used")
        elif int(code_row["attempts"]) >= 5:
            error = (429, "Too many incorrect delivery code attempts")
        else:
            expected = hashlib.sha256(f"{demand_id}:{body.code}:{SECRET_KEY}".encode()).hexdigest()
            if not hmac.compare_digest(str(code_row["code_hash"]), expected):
                db.execute("UPDATE delivery_codes SET attempts = attempts + 1 WHERE demand_id = ?", (demand_id,))
                error = (400, "Incorrect delivery code")
            else:
                demand = json.loads(demand_row["demand_json"])
                if demand.get("status") != "transit":
                    error = (409, "Only dispatched orders can be marked delivered")
                else:
                    demand["status"] = "completed"
                    demand["deliveredViaOtp"] = True
                    demand["deliveredAt"] = int(time.time() * 1000)
                    demand["escrowStatus"] = "Payment integration not configured"
                    db.execute("UPDATE buyer_demands SET demand_json = ? WHERE id = ?", (json.dumps(demand, ensure_ascii=False), demand_id))
                    db.execute("UPDATE delivery_codes SET used_at = ? WHERE demand_id = ?", (int(time.time()), demand_id))
    if error:
        raise HTTPException(status_code=error[0], detail=error[1])
    return {"id": demand_id, "status": "completed", "paymentStatus": "not_configured"}


@app.patch("/api/buyer-demands/{demand_id}")
def respond_to_buyer_demand(
    demand_id: str,
    body: BuyerDemandResponseRequest,
    user: dict[str, str] = Depends(require_user),
) -> dict[str, str]:
    if body.status in {"sent", "skipped"} and user["role"] != "farmer":
        raise HTTPException(status_code=403, detail="Sign in as a farmer to respond to buyer demand")
    if body.status in {"approved", "rejected"} and user["role"] not in {"buyer", "admin"}:
        raise HTTPException(status_code=403, detail="Only the buyer or an admin can decide on an offer")
    if body.status == "sent" and (body.quantity_qtl is None or body.price_per_qtl is None or not body.available_date):
        raise HTTPException(status_code=422, detail="Quantity, price, and available date are required for an offer")
    if body.status in {"approved", "rejected"} and not body.farmer_id:
        raise HTTPException(status_code=422, detail="Select the farmer offer to update")
    response = {
        "farmerName": user.get("full_name", "Farmer"),
        "quantityQtl": body.quantity_qtl,
        "pricePerQtl": body.price_per_qtl,
        "availableDate": body.available_date,
        "location": body.location,
        "notes": body.notes,
        "status": body.status,
    }
    with database() as db:
        demand = db.execute("SELECT buyer_id FROM buyer_demands WHERE id = ?", (demand_id,)).fetchone()
        if not demand:
            raise HTTPException(status_code=404, detail="Buyer demand not found")
        if body.status in {"approved", "rejected"} and user["role"] != "admin" and demand["buyer_id"] != user["id"]:
            raise HTTPException(status_code=403, detail="You can only decide on offers for your own demand")
        farmer_id = body.farmer_id if body.status in {"approved", "rejected"} else user["id"]
        existing = db.execute(
            "SELECT response_json FROM demand_responses WHERE demand_id = ? AND farmer_id = ?",
            (demand_id, farmer_id),
        ).fetchone()
        if body.status in {"approved", "rejected"} and not existing:
            raise HTTPException(status_code=404, detail="Farmer offer not found")
        if existing and body.status in {"approved", "rejected"}:
            response = json.loads(existing["response_json"])
        if body.status == "approved":
            demand_json = db.execute("SELECT demand_json FROM buyer_demands WHERE id = ?", (demand_id,)).fetchone()
            approved_rows = db.execute(
                "SELECT farmer_id, response_json FROM demand_responses "
                "WHERE demand_id = ? AND status = 'sent' AND farmer_id != ?", (demand_id, farmer_id)
            ).fetchall()
            approved_qtl = sum(
                float(json.loads(row["response_json"]).get("quantityQtl") or 0)
                for row in approved_rows
                if json.loads(row["response_json"]).get("status") == "approved"
            )
            demand_qtl = float(json.loads(demand_json["demand_json"])["quantityQtl"])
            if approved_qtl + float(response.get("quantityQtl") or 0) > demand_qtl:
                raise HTTPException(status_code=409, detail="This approval would exceed the buyer's requested quantity")
        response["status"] = body.status
        stored_status = body.status if body.status in {"sent", "skipped"} else "sent"
        db.execute(
            "INSERT INTO demand_responses(demand_id, farmer_id, status, response_json, updated_at) VALUES(?, ?, ?, ?, ?) "
            "ON CONFLICT(demand_id, farmer_id) DO UPDATE SET status=excluded.status, response_json=excluded.response_json, updated_at=excluded.updated_at",
            (demand_id, farmer_id, stored_status, json.dumps(response, ensure_ascii=False), int(time.time() * 1000)),
        )
    return {"id": demand_id, "status": body.status}


@app.post("/api/auth/request-otp")
def request_otp(body: OtpRequest) -> dict[str, Any]:
    phone = normalize_phone(body.phone)
    if not OTP_DEV_MODE:
        raise HTTPException(status_code=503, detail="OTP delivery is not configured. Set up an SMS provider to enable production sign-in.")
    code = DEV_OTP
    code_hash = hashlib.sha256(f"{phone}:{code}:{SECRET_KEY}".encode()).hexdigest()
    with database() as db:
        db.execute(
            "INSERT INTO otp_codes(phone, code_hash, expires_at, attempts) VALUES(?, ?, ?, 0) "
            "ON CONFLICT(phone) DO UPDATE SET code_hash=excluded.code_hash, expires_at=excluded.expires_at, attempts=0",
            (phone, code_hash, int(time.time()) + 600),
        )
    response: dict[str, Any] = {"message": "Demo OTP created. It expires in 10 minutes."}
    if OTP_DEV_MODE:
        response["devOtp"] = code
    return response


@app.post("/api/auth/demo-farmer-login")
def demo_farmer_login(body: DemoFarmerLoginRequest) -> dict[str, Any]:
    if not OTP_DEV_MODE:
        raise HTTPException(status_code=404, detail="Demo farmer accounts are disabled")
    demo_accounts = {
        "farmer-a": {
            "id": "demo-farmer-a", "phone": "0000000001", "name": "Rishikesh Dev",
            "village": "Sanwer", "district": "Indore, Madhya Pradesh", "area": "12 Acres (Irrigated)",
            "location": "Sanwer Road, Indore, MP (PIN 453551)", "crops": ["Desi Potato (Jyoti)", "Sharbati Wheat"],
            "crop": "Desi Potato (Jyoti)", "quantity": 32, "price": 2150,
            "pincode": "453551",
            "avatar": "/images/profile-rishikesh-dev.svg",
        },
        "farmer-b": {
            "id": "demo-farmer-b", "phone": "0000000002", "name": "Samir Patel",
            "village": "Dewas", "district": "Dewas, Madhya Pradesh", "area": "9 Acres (Irrigated)",
            "location": "Dewas, MP", "crops": ["Soybean", "Yellow Mustard (Sarson)"],
            "crop": "Soybean", "quantity": 25, "price": 4650,
            "pincode": "455001",
            "avatar": "/images/profile-samir-patel.svg",
        },
        "farmer-c": {
            "id": "demo-farmer-c", "phone": "0000000003", "name": "Meena Devi",
            "village": "Ujjain", "district": "Ujjain, Madhya Pradesh", "area": "7 Acres (Irrigated)",
            "location": "Ujjain, MP", "crops": ["Red Nashik Onion", "Sharbati Wheat"],
            "crop": "Red Nashik Onion", "quantity": 18, "price": 2550,
            "pincode": "456001",
            "avatar": "/images/profile-meena-devi.svg",
        },
    }
    account = demo_accounts[body.account]
    user_id = account["id"]
    with database() as db:
        db.execute(
            "INSERT INTO users(id, phone, role, full_name, created_at) VALUES(?, ?, 'farmer', ?, ?) "
            "ON CONFLICT(id) DO UPDATE SET role='farmer', full_name=excluded.full_name",
            (user_id, account["phone"], account["name"], int(time.time())),
        )
        crop = account["crop"]
        price = account["price"]
        listing = {
            "id": f"{user_id}-listing-1", "crop": crop, "farmerName": account["name"],
            "location": account["location"], "grade": "Grade A", "quantityQtl": account["quantity"],
            "pricePerQtl": price, "mandiPricePerQtl": int(price * 1.08),
            "ratingText": "New demo account", "tagText": "Demo Farmer Listing",
            "harvestDate": "2026-12-28", "imageUrl": "/images/potatoes.jpg",
            "isOwnedByCurrentFarmer": True,
        }
        state = {
            "language": "en", "currentRole": "farmer", "listings": [listing],
            "buyerRequests": [], "buyerListingOffers": [], "orders": [], "transactions": [],
            "profile": {
                "fullName": account["name"], "phone": f"Demo account {body.account[-1].upper()}",
                "district": account["district"], "village": account["village"],
                "pincode": account["pincode"],
                "avatarUrl": account["avatar"], "farmLocation": account["location"],
                "farmArea": account["area"], "primaryCrops": account["crops"],
                "businessName": f"{account['name']} Farm", "deliveryLocations": account["district"],
                "upiId": "", "bankLabel": "Demo farmer account", "notifOrderAlerts": True,
                "notifMandiAlerts": True, "devices": [{"id": "demo-device", "label": "Demo login session", "isCurrent": True}],
            },
        }
        db.execute(
            "INSERT OR IGNORE INTO app_states(user_id, state_json, updated_at) VALUES(?, ?, ?)",
            (user_id, json.dumps(state, ensure_ascii=False), int(time.time() * 1000)),
        )
        listing["farmerId"] = user_id
        db.execute(
            "INSERT OR IGNORE INTO marketplace_listings(id, farmer_id, listing_json, created_at) VALUES(?, ?, ?, ?)",
            (listing["id"], user_id, json.dumps(listing, ensure_ascii=False), int(time.time() * 1000)),
        )
        saved = db.execute("SELECT state_json FROM app_states WHERE user_id = ?", (user_id,)).fetchone()
        saved_state = json.loads(saved["state_json"])
        saved_profile = saved_state.setdefault("profile", {})
        saved_profile["fullName"] = account["name"]
        saved_profile["avatarUrl"] = account["avatar"]
        saved_profile["pincode"] = account["pincode"]
        saved_profile["phone"] = f"Demo account {body.account[-1].upper()}"
        if saved_profile.get("businessName") in {"Ramesh Kumar Farm", "Rishikesh Dev Farm"}:
            saved_profile["businessName"] = f"{account['name']} Farm"
        for saved_listing in saved_state.get("listings", []):
            if isinstance(saved_listing, dict) and saved_listing.get("isOwnedByCurrentFarmer"):
                saved_listing["farmerName"] = account["name"]
        db.execute(
            "UPDATE app_states SET state_json = ?, updated_at = ? WHERE user_id = ?",
            (json.dumps(saved_state, ensure_ascii=False), int(time.time() * 1000), user_id),
        )
        for saved_listing in saved_state.get("listings", []):
            if isinstance(saved_listing, dict) and saved_listing.get("isOwnedByCurrentFarmer"):
                row = db.execute(
                    "SELECT listing_json FROM marketplace_listings WHERE id = ? AND farmer_id = ?",
                    (saved_listing.get("id"), user_id),
                ).fetchone()
                if row:
                    market_listing = json.loads(row["listing_json"])
                    market_listing["farmerName"] = account["name"]
                    db.execute(
                        "UPDATE marketplace_listings SET listing_json = ? WHERE id = ? AND farmer_id = ?",
                        (json.dumps(market_listing, ensure_ascii=False), saved_listing["id"], user_id),
                    )
        user = db.execute("SELECT id, phone, role, full_name FROM users WHERE id = ?", (user_id,)).fetchone()
    return {
        "accessToken": make_token(user_id, "farmer"),
        "tokenType": "bearer",
        "user": {
            "id": user["id"], "phone": user["phone"], "role": user["role"],
            "fullName": user["full_name"],
        },
    }


@app.post("/api/auth/verify-otp")
def verify_otp(body: VerifyRequest) -> dict[str, Any]:
    phone = normalize_phone(body.phone)
    code_hash = hashlib.sha256(f"{phone}:{body.otp}:{SECRET_KEY}".encode()).hexdigest()
    otp_error: tuple[int, str] | None = None
    user_id = ""
    full_name = ""
    role = body.role
    with database() as db:
        row = db.execute("SELECT code_hash, expires_at, attempts FROM otp_codes WHERE phone = ?", (phone,)).fetchone()
        if OTP_DEV_MODE and body.otp == DEV_OTP and not row:
            row = {"code_hash": code_hash, "expires_at": int(time.time()) + 600, "attempts": 0}
        if not row or int(row["expires_at"]) < int(time.time()):
            otp_error = (400, "OTP expired. Request a new code.")
        elif int(row["attempts"]) >= 5:
            otp_error = (429, "Too many incorrect OTP attempts. Request a new code.")
        elif not hmac.compare_digest(str(row["code_hash"]), code_hash):
            db.execute("UPDATE otp_codes SET attempts = attempts + 1 WHERE phone = ?", (phone,))
            otp_error = (400, "Incorrect OTP")
        else:
            user = db.execute("SELECT id, phone, role, full_name FROM users WHERE phone = ?", (phone,)).fetchone()
            if user and body.mode == "register":
                otp_error = (409, "This phone number already has an account. Sign in instead.")
            elif user:
                user_id = user["id"]
                full_name = body.full_name.strip() or user["full_name"]
                if phone in ADMIN_PHONES:
                    role = "admin"
                elif user["role"] != role:
                    otp_error = (403, "This phone number is already registered with a different account type.")
                else:
                    role = user["role"]
                if not otp_error:
                    db.execute("UPDATE users SET role = ?, full_name = ? WHERE id = ?", (role, full_name, user_id))
            elif body.mode != "register":
                otp_error = (404, "No account was found for this phone number. Register first.")
            else:
                if role == "admin" and phone not in ADMIN_PHONES:
                    otp_error = (403, "Admin accounts must be provisioned by FarmConnect.")
                elif phone in ADMIN_PHONES:
                    role = "admin"
                if not otp_error:
                    user_id = secrets.token_hex(16)
                    full_name = body.full_name.strip()
                    db.execute(
                        "INSERT INTO users(id, phone, role, full_name, created_at) VALUES(?, ?, ?, ?, ?)",
                        (user_id, phone, role, full_name, int(time.time())),
                    )
            db.execute("DELETE FROM otp_codes WHERE phone = ?", (phone,))
    if otp_error:
        raise HTTPException(status_code=otp_error[0], detail=otp_error[1])
    return {
        "accessToken": make_token(user_id, role),
        "tokenType": "bearer",
        "user": {"id": user_id, "phone": f"+91 {phone[:5]} {phone[5:]}", "role": role, "fullName": full_name},
    }


@app.get("/api/auth/me")
def me(user: dict[str, str] = Depends(require_user)) -> dict[str, str]:
    return {"id": user["id"], "phone": f"+91 {user['phone'][:5]} {user['phone'][5:]}", "role": user["role"], "fullName": user["full_name"]}


@app.get("/api/state")
def get_state(user: dict[str, str] = Depends(require_user)) -> dict[str, Any]:
    with database() as db:
        row = db.execute("SELECT state_json, updated_at FROM app_states WHERE user_id = ?", (user["id"],)).fetchone()
    if not row:
        return {"initialized": False, "state": None}
    return {"initialized": True, "state": json.loads(row["state_json"]), "updatedAt": row["updated_at"]}


@app.get("/api/listings")
def get_marketplace_listings(user: dict[str, str] = Depends(require_user)) -> list[dict[str, Any]]:
    with database() as db:
        # Import listings saved by older versions in each farmer's private state.
        for row in db.execute("SELECT user_id, state_json FROM app_states").fetchall():
            try:
                old_state = json.loads(row["state_json"])
                for item in old_state.get("listings", []):
                    if isinstance(item, dict) and item.get("id") and item.get("isOwnedByCurrentFarmer"):
                        db.execute(
                            "INSERT OR IGNORE INTO marketplace_listings(id, farmer_id, listing_json, created_at) VALUES(?, ?, ?, ?)",
                            (str(item["id"]), row["user_id"], json.dumps(item, ensure_ascii=False), int(time.time() * 1000)),
                        )
            except (TypeError, ValueError, json.JSONDecodeError):
                continue
        rows = db.execute("SELECT farmer_id, listing_json FROM marketplace_listings ORDER BY created_at DESC").fetchall()
    result = []
    for row in rows:
        listing = json.loads(row["listing_json"])
        listing["farmerId"] = row["farmer_id"]
        listing["isOwnedByCurrentFarmer"] = row["farmer_id"] == user["id"]
        result.append(listing)
    return result


@app.get("/api/mandi-prices")
def get_mandi_prices(crop: str, location: str = "") -> dict[str, Any]:
    crop_lookup = {
        "Desi Potato (Jyoti)": "Potato", "Red Nashik Onion": "Onion",
        "Sharbati Wheat": "Wheat", "Basmati Rice (1121)": "Rice",
        "Hybrid Red Tomato": "Tomato", "Yellow Mustard (Sarson)": "Mustard",
        "Maize (Corn)": "Maize", "Soybean": "Soybean",
    }
    commodity = crop_lookup.get(crop, crop)
    location_parts = [part.strip() for part in location.split(",") if part.strip()]
    state_name = location_parts[-1] if len(location_parts) > 1 else ""
    district_name = location_parts[-2] if len(location_parts) > 2 else (location_parts[0] if len(location_parts) == 2 else "")
    if state_name.lower().startswith("mp"):
        state_name = "Madhya Pradesh"
    cache_key = f"{commodity.lower()}|{state_name.lower()}"
    cached = _mandi_cache.get(cache_key)
    if cached and time.time() - cached[0] < 900:
        return cached[1]
    try:
        if AGMARKNET_API_KEY:
            params: dict[str, str] = {
                "api-key": AGMARKNET_API_KEY, "format": "json", "limit": "100",
                "filters[commodity]": commodity,
            }
            if state_name:
                params["filters[state.keyword]"] = state_name
            if district_name:
                params["filters[district]"] = district_name
            url = "https://api.data.gov.in/resource/9ef84268-d588-465a-a308-a864a43d0070?" + urlencode(params)
            source = "AGMARKNET / Government of India Open Government Data"
        else:
            params = {"commodity": commodity, "limit": "100"}
            if state_name:
                params["state"] = state_name
            if district_name:
                params["district"] = district_name
            url = "https://api.dharun.dev/v1/mandi?" + urlencode(params)
            source = "AGMARKNET via India API (data.gov.in source)"
        with urlopen(url, timeout=10) as response:
            payload = json.loads(response.read().decode("utf-8"))
        records = payload.get("records", []) if AGMARKNET_API_KEY else payload.get("data", [])
        prices = []
        for row in records:
            try:
                modal_value = row.get("modal_price", row.get("modalPrice"))
                min_value = row.get("min_price", row.get("minPrice"))
                max_value = row.get("max_price", row.get("maxPrice"))
                price = float(str(modal_value).replace(",", ""))
                if price > 0:
                    prices.append((price, row, min_value, max_value))
            except (TypeError, ValueError):
                continue
        if not prices:
            return {"available": False, "reason": f"No recent {commodity} prices were reported for {district_name or state_name or 'the selected area'}"}
        modal = round(sum(price for price, _, _, _ in prices) / len(prices))
        min_prices = [float(str(value).replace(",", "")) for _, _, value, _ in prices if value not in (None, "", "NA", "N/A")]
        max_prices = [float(str(value).replace(",", "")) for _, _, _, value in prices if value not in (None, "", "NA", "N/A")]
        result = {
            "available": True, "commodity": commodity, "modalPrice": modal,
            "minPrice": round(min(min_prices or [price for price, _, _, _ in prices])),
            "maxPrice": round(max(max_prices or [price for price, _, _, _ in prices])),
            "marketCount": len(prices),
            "reportedDate": max(str(row.get("arrival_date", row.get("arrivalDate", row.get("date", "")))) for _, row, _, _ in prices),
            "source": source,
        }
        _mandi_cache[cache_key] = (time.time(), result)
        return result
    except Exception:
        return {"available": False, "reason": "The AGMARKNET price service could not be reached"}


@app.post("/api/listings")
def create_marketplace_listing(listing: dict[str, Any], user: dict[str, str] = Depends(require_user)) -> dict[str, Any]:
    if user["role"] != "farmer":
        raise HTTPException(status_code=403, detail="Sign in as a farmer to publish a listing")
    required = ("id", "crop", "farmerName", "location", "quantityQtl", "pricePerQtl")
    if any(key not in listing for key in required):
        raise HTTPException(status_code=422, detail="Listing details are incomplete")
    payload = {**listing, "farmerName": user["full_name"] or listing["farmerName"]}
    with database() as db:
        db.execute(
            "INSERT INTO marketplace_listings(id, farmer_id, listing_json, created_at) VALUES(?, ?, ?, ?)",
            (str(payload["id"]), user["id"], json.dumps(payload, ensure_ascii=False), int(time.time() * 1000)),
        )
    payload["farmerId"] = user["id"]
    payload["isOwnedByCurrentFarmer"] = True
    return payload


@app.patch("/api/listings/{listing_id}/price")
def update_marketplace_listing_price(
    listing_id: str,
    body: ListingPriceRequest,
    user: dict[str, str] = Depends(require_user),
) -> dict[str, Any]:
    if user["role"] != "farmer":
        raise HTTPException(status_code=403, detail="Sign in as a farmer to update a listing")
    with database() as db:
        row = db.execute(
            "SELECT farmer_id, listing_json FROM marketplace_listings WHERE id = ?", (listing_id,)
        ).fetchone()
        if not row or row["farmer_id"] != user["id"]:
            raise HTTPException(status_code=404, detail="Listing not found for this farmer")
        listing = json.loads(row["listing_json"])
        listing["pricePerQtl"] = body.price_per_qtl
        db.execute("UPDATE marketplace_listings SET listing_json = ? WHERE id = ?", (json.dumps(listing, ensure_ascii=False), listing_id))
        state_row = db.execute("SELECT state_json FROM app_states WHERE user_id = ?", (user["id"],)).fetchone()
        if state_row:
            state = json.loads(state_row["state_json"])
            for saved_listing in state.get("listings", []):
                if isinstance(saved_listing, dict) and saved_listing.get("id") == listing_id:
                    saved_listing["pricePerQtl"] = body.price_per_qtl
            db.execute(
                "UPDATE app_states SET state_json = ?, updated_at = ? WHERE user_id = ?",
                (json.dumps(state, ensure_ascii=False), int(time.time() * 1000), user["id"]),
            )
    return {**listing, "isOwnedByCurrentFarmer": True}


@app.put("/api/state")
def put_state(state: dict[str, Any], user: dict[str, str] = Depends(require_user)) -> dict[str, Any]:
    required = {"language", "currentRole", "listings", "buyerRequests", "orders", "profile", "transactions"}
    missing = required.difference(state)
    if missing:
        raise HTTPException(status_code=422, detail=f"Missing state fields: {', '.join(sorted(missing))}")
    if not all(isinstance(state[key], list) for key in ("listings", "buyerRequests", "orders", "transactions")):
        raise HTTPException(status_code=422, detail="Listings, requests, orders, and transactions must be arrays")
    if not isinstance(state["profile"], dict):
        raise HTTPException(status_code=422, detail="Profile must be an object")
    serialized = json.dumps(state, ensure_ascii=False, separators=(",", ":"))
    now = int(time.time())
    with database() as db:
        db.execute(
            "INSERT INTO app_states(user_id, state_json, updated_at) VALUES(?, ?, ?) "
            "ON CONFLICT(user_id) DO UPDATE SET state_json=excluded.state_json, updated_at=excluded.updated_at",
            (user["id"], serialized, now),
        )
    return {"initialized": True, "updatedAt": now}


from pathlib import Path
from fastapi.staticfiles import StaticFiles

dist = Path(__file__).resolve().parent.parent / "dist"
if dist.is_dir():
    app.mount("/", StaticFiles(directory=dist, html=True), name="frontend")
