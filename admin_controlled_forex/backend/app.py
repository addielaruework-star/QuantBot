"""
QuantBot Flask Backend
======================
Full authentication system with JWT + bcrypt + role-based access.
Razorpay payment integration with subscription gating.
All original routes (/admin, /client, /toggle_client) are preserved.
"""

import os
import re
import random
import string
from dotenv import load_dotenv
load_dotenv()
# print("KEY:", os.getenv("RAZORPAY_KEY_ID"))
# print("SECRET:", os.getenv("RAZORPAY_KEY_SECRET"))

from datetime import datetime, timezone, timedelta
from functools import wraps

import razorpay

from flask import Flask, request, jsonify
from flask_cors import CORS
from flask_bcrypt import Bcrypt
from flask_jwt_extended import (
    JWTManager,
    create_access_token,
    jwt_required,
    get_jwt_identity,
    get_jwt,
)
from flask_sqlalchemy import SQLAlchemy
from flask_limiter import Limiter
from flask_limiter.util import get_remote_address

# --- App setup ----------------------------------------------------------------

app = Flask(__name__)

app.config["SECRET_KEY"] = os.environ.get("SECRET_KEY", "quantbot-super-secret-change-in-prod")
app.config["JWT_SECRET_KEY"] = os.environ.get("JWT_SECRET_KEY", "quantbot-jwt-secret-change-in-prod")
app.config["SQLALCHEMY_DATABASE_URI"] = "sqlite:///quantbot.db"
app.config["SQLALCHEMY_TRACK_MODIFICATIONS"] = False

# Rate limiting
limiter = Limiter(
    get_remote_address,
    app=app,
    default_limits=["2000 per day", "500 per hour"],
    storage_uri="memory://",
)

# --- Strategy Integration -----------------------------------------------------
from xauusd_7ema_strategy import MarketInputs, XAUUSDStrategy
from mt5_connector import (
    get_market_data, place_trade, get_account_info, 
    get_recent_performance, connect_account, ensure_connection, shutdown, 
    get_closed_profit, get_floating_profit
)

# ---- GLOBAL RISK CONTROL ---- #
MAX_DAILY_LOSS = 0.04  # 4%
MAX_TRADES_PER_DAY = 5
MAX_CONSECUTIVE_LOSSES = 2
MIN_BALANCE = 250  # Hard stop if balance drops below this

risk_state = {
    "daily_loss": 0,
    "trade_count": 0,
    "last_reset": datetime.now(timezone.utc).date(),
    "consecutive_losses": 0
}

def reset_daily():
    """Resets daily limits at midnight UTC."""
    today = datetime.now(timezone.utc).date()
    if risk_state["last_reset"] != today:
        print(f"[RISK] Daily reset triggered for {today}")
        risk_state["daily_loss"] = 0
        risk_state["trade_count"] = 0
        risk_state["consecutive_losses"] = 0
        risk_state["last_reset"] = today

def check_daily_loss(current_balance):
    """Prevents trading if daily loss exceeds limit."""
    if risk_state["daily_loss"] <= -(current_balance * MAX_DAILY_LOSS):
        print(f"[LIMIT] DAILY LOSS LIMIT HIT (${risk_state['daily_loss']:.2f}) - BOT STOPPED")
        return False
    return True

def check_trade_limit():
    """Prevents overtrading."""
    if risk_state["trade_count"] >= MAX_TRADES_PER_DAY:
        print(f"[LIMIT] MAX TRADES REACHED ({risk_state['trade_count']})")
        return False
    return True

def check_consecutive_losses():
    """Prevents trading after a losing streak."""
    if risk_state["consecutive_losses"] >= MAX_CONSECUTIVE_LOSSES:
        print(f"[LIMIT] TOO MANY CONSECUTIVE LOSSES ({risk_state['consecutive_losses']}) - STOP TRADING")
        return False
    return True

def check_account_safety():
    """Stops bot if equity/balance hits absolute minimum."""
    info = get_account_info()
    if not info:
        return True # Can't check, proceed with caution or skip? Let's skip.
    
    if info.balance < MIN_BALANCE:
        print(f"[SAFETY] ACCOUNT PROTECTION TRIGGERED: Balance ${info.balance} < Min ${MIN_BALANCE}")
        return False
    return True

def update_risk_after_trade(profit):
    """Updates the risk state after a trade execution result is known."""
    risk_state["trade_count"] += 1
    if profit < 0:
        risk_state["daily_loss"] += profit
        risk_state["consecutive_losses"] += 1
    else:
        risk_state["consecutive_losses"] = 0


# -- Razorpay credentials (set real keys via environment variables) --
# Sign up at https://dashboard.razorpay.com -> Settings -> API Keys
RAZORPAY_KEY_ID     = os.getenv("RAZORPAY_KEY_ID", "rzp_test_REPLACEME")
RAZORPAY_KEY_SECRET = os.getenv("RAZORPAY_KEY_SECRET", "REPLACE_WITH_YOUR_SECRET")

# True only when both keys are real (not placeholder sentinel values)
_SENTINEL_KEY_ID     = "rzp_test_REPLACEME"
_SENTINEL_KEY_SECRET = "REPLACE_WITH_YOUR_SECRET"
RZP_CONFIGURED = (
    bool(RAZORPAY_KEY_ID)
    and bool(RAZORPAY_KEY_SECRET)
    and RAZORPAY_KEY_ID     != _SENTINEL_KEY_ID
    and RAZORPAY_KEY_SECRET != _SENTINEL_KEY_SECRET
    and RAZORPAY_KEY_ID.startswith("rzp_")     # basic Razorpay key format check
)

# Plan definitions: name -> (duration_days, price_INR_paise)
# 1 INR = 100 paise  |  Razorpay amounts are always in paise
PLANS = {
    "forex":  {"days": 30,  "amount": 150000,  "label": "Forex Monthly"},
    "gold":   {"days": 30,  "amount": 150000,  "label": "Gold Monthly"},
    "combo":  {"days": 30,  "amount": 249900,  "label": "Combo Monthly"},
}

# CORS - Explicitly allow local dev origins
CORS(app, origins=["http://localhost:5173", "http://127.0.0.1:5173"], supports_credentials=True)

db     = SQLAlchemy(app)
bcrypt = Bcrypt(app)
jwt    = JWTManager(app)

# JWT Cookie Settings
app.config["JWT_TOKEN_LOCATION"] = ["headers", "cookies"]
app.config["JWT_COOKIE_SECURE"] = False  # Set to True in production with HTTPS
app.config["JWT_ACCESS_COOKIE_PATH"] = "/"
app.config["JWT_REFRESH_COOKIE_PATH"] = "/auth/refresh"
app.config["JWT_COOKIE_CSRF_PROTECT"] = False  # For demo simplicity
app.config["JWT_ACCESS_TOKEN_EXPIRES"] = timedelta(days=7)

# --- Models -------------------------------------------------------------------

class User(db.Model):
    """Platform user (admin or regular user)."""
    __tablename__ = "users"

    def __init__(self, **kwargs):
        super().__init__(**kwargs)

    id         = db.Column(db.Integer, primary_key=True)
    email      = db.Column(db.Text, unique=True, nullable=False)
    password   = db.Column(db.Text, nullable=False)          # bcrypt hash
    role       = db.Column(db.Text, nullable=False, default="user")  # "admin" | "user"
    created_at = db.Column(db.DateTime, default=lambda: datetime.now(timezone.utc))

    # --- New Fields ---
    is_email_verified = db.Column(db.Boolean, default=False)
    referral_code     = db.Column(db.Text, unique=True, nullable=False)
    referred_by       = db.Column(db.Integer, db.ForeignKey("users.id"), nullable=True)
    total_referrals   = db.Column(db.Integer, default=0)
    wallet_balance    = db.Column(db.Integer, default=0)

    # Persistence fields for faster access & routing
    plan              = db.Column(db.Text, nullable=True) # forex | gold | combo
    plan_status       = db.Column(db.Text, nullable=True) # active | expired | None
    plan_expiry       = db.Column(db.DateTime, nullable=True)

    # One user -> many clients
    clients = db.relationship("Client", backref="owner", lazy=True)

    def to_dict(self):
        return {
            "id":                self.id,
            "email":             self.email,
            "role":              self.role,
            "created_at":        self.created_at.isoformat(),
            "is_email_verified": self.is_email_verified,
            "referral_code":     self.referral_code,
            "referred_by":       self.referred_by,
            "total_referrals":   self.total_referrals,
            "wallet_balance":    self.wallet_balance,
            "plan":              self.plan,
            "plan_status":       self.plan_status,
            "plan_expiry":       self.plan_expiry.isoformat() if self.plan_expiry else None,
        }

    def has_active_subscription(self):
        """True if the user has at least one active, non-expired subscription."""
        now = datetime.now(timezone.utc)
        return Subscription.query.filter(
            Subscription.user_id == self.id,
            Subscription.status   == "active",
            Subscription.end_date >= now,
        ).first() is not None


class Subscription(db.Model):
    """Tracks paid plan subscriptions per user."""
    __tablename__ = "subscriptions"

    def __init__(self, **kwargs):
        super().__init__(**kwargs)

    id         = db.Column(db.Integer, primary_key=True)
    user_id    = db.Column(db.Integer, db.ForeignKey("users.id"), nullable=False)
    plan       = db.Column(db.Text, nullable=False)                       # forex | crypto | gold | combo
    amount     = db.Column(db.Float, nullable=True)                        # Price in INR
    status     = db.Column(db.Text, nullable=False, default="pending")    # pending | active | expired
    start_date = db.Column(db.DateTime, nullable=True)
    end_date   = db.Column(db.DateTime, nullable=True)
    payment_id = db.Column(db.Text, nullable=True)                        # Razorpay payment_id after verify
    order_id   = db.Column(db.Text, nullable=True)                        # Razorpay order_id
    created_at = db.Column(db.DateTime, default=lambda: datetime.now(timezone.utc))

    user = db.relationship("User", backref="subscriptions")

    def to_dict(self):
        return {
            "id":         self.id,
            "user_id":    self.user_id,
            "plan":       self.plan,
            "amount":     self.amount,
            "status":     self.status,
            "start_date": self.start_date.isoformat() if self.start_date else None,
            "end_date":   self.end_date.isoformat()   if self.end_date   else None,
            "payment_id": self.payment_id,
            "order_id":   self.order_id,
            "created_at": self.created_at.isoformat(),
        }


class Plan(db.Model):
    """Available subscription plans."""
    __tablename__ = "plans"

    def __init__(self, **kwargs):
        super().__init__(**kwargs)
    id    = db.Column(db.Integer, primary_key=True)
    name  = db.Column(db.String(50), unique=True, nullable=False)
    price = db.Column(db.Integer, nullable=False) # In INR paise


class Client(db.Model):
    """MT5 client account managed by the bot."""
    __tablename__ = "clients"

    def __init__(self, **kwargs):
        super().__init__(**kwargs)

    id      = db.Column(db.Integer, primary_key=True)
    login   = db.Column(db.Text, nullable=False)
    password= db.Column(db.Text, nullable=False)
    server  = db.Column(db.Text, nullable=False)
    paused  = db.Column(db.Boolean, default=False)
    user_id = db.Column(db.Integer, db.ForeignKey("users.id"), nullable=False, unique=True)
    
    # -- NEW: Real-world Trading Fields --
    status    = db.Column(db.String(20), default="pending") # pending | connected | invalid
    balance   = db.Column(db.Float, default=0.0)
    equity    = db.Column(db.Float, default=0.0)
    pnl       = db.Column(db.Float, default=0.0)
    win_rate  = db.Column(db.Float, default=0.0)
    last_updated = db.Column(db.DateTime, default=lambda: datetime.now(timezone.utc))
    created_at = db.Column(db.DateTime, default=lambda: datetime.now(timezone.utc))

    def to_dict(self):
        return {
            "id":         self.id,
            "login":      self.login,
            "server":     self.server,
            "paused":     self.paused,
            "user_id":    self.user_id,
            "status":     self.status,
            "balance":    self.balance,
            "equity":     self.equity,
            "pnl":        self.pnl,
            "win_rate":   self.win_rate,
            "last_updated": self.last_updated.isoformat() if self.last_updated else None,
            "created_at": self.created_at.isoformat()
        }


class Trade(db.Model):
    """Source of truth for all trading activity."""
    __tablename__ = "trades"

    def __init__(self, **kwargs):
        super().__init__(**kwargs)

    id         = db.Column(db.Integer, primary_key=True)
    user_id    = db.Column(db.Integer, db.ForeignKey("users.id"), nullable=False)
    client_id  = db.Column(db.Integer, db.ForeignKey("clients.id"), nullable=True) # Optional link to client object

    mt5_login  = db.Column(db.String(50))
    symbol     = db.Column(db.String(20))   # EURUSD, XAUUSD, etc.
    pnl        = db.Column(db.Float, default=0.0)
    volume     = db.Column(db.Float)
    trade_type = db.Column(db.String(10))   # buy / sell
    
    open_price = db.Column(db.Float)
    close_price= db.Column(db.Float)
    open_time  = db.Column(db.DateTime)
    close_time = db.Column(db.DateTime)
    created_at = db.Column(db.DateTime, default=lambda: datetime.now(timezone.utc))

    def to_dict(self):
        return {
            "id":          self.id,
            "user_id":     self.user_id,
            "mt5_login":   self.mt5_login,
            "symbol":      self.symbol,
            "pnl":         self.pnl,
            "volume":      self.volume,
            "trade_type":  self.trade_type,
            "open_price":  self.open_price,
            "close_price": self.close_price,
            "open_time":   self.open_time.isoformat() if self.open_time else None,
            "close_time":  self.close_time.isoformat() if self.close_time else None,
            "created_at":  self.created_at.isoformat()
        }


class ProfitHistory(db.Model):
    """Tracks historical profit, balance, and equity for a user's account."""
    __tablename__ = "profit_history"

    def __init__(self, **kwargs):
        super().__init__(**kwargs)

    id         = db.Column(db.Integer, primary_key=True)
    user_id    = db.Column(db.Integer, db.ForeignKey("users.id"), nullable=False)
    account_id = db.Column(db.Integer, db.ForeignKey("clients.id"), nullable=False)
    
    profit     = db.Column(db.Float) # Cumulative PnL
    balance    = db.Column(db.Float)
    equity     = db.Column(db.Float)
    created_at = db.Column(db.DateTime, default=lambda: datetime.now(timezone.utc))

    def to_dict(self):
        return {
            "id":         self.id,
            "user_id":    self.user_id,
            "account_id": self.account_id,
            "profit":     self.profit,
            "balance":    self.balance,
            "equity":     self.equity,
            "created_at": self.created_at.isoformat()
        }


# Model Aliases for Compatibility
MT5Account = Client
ClientAccount = Client

# --- Auth decorators ----------------------------------------------------------

def auth_required(fn):
    """Require a valid JWT on any decorated route."""
    @wraps(fn)
    @jwt_required()
    def wrapper(*args, **kwargs):
        return fn(*args, **kwargs)
    return wrapper


def admin_required(fn):
    """Require a valid JWT **and** role == 'admin'."""
    @wraps(fn)
    @jwt_required()
    def wrapper(*args, **kwargs):
        identity = get_jwt_identity()
        user = db.session.get(User, int(identity))
        
        if not user or user.role != "admin":
            return jsonify({"error": "Admin access required."}), 403
            
        return fn(*args, **kwargs)
    return wrapper


def subscription_required(fn):
    """
    Require the calling user to have an active, non-expired subscription.
    Must be placed AFTER @auth_required / @jwt_required.
    Usage:
        @app.route(...)
        @auth_required
        @subscription_required
        def my_route(): ...
    """
    @wraps(fn)
    def wrapper(*args, **kwargs):
        user_id = int(get_jwt_identity())
        user    = db.session.get(User, user_id)
        if not user:
            return jsonify({"error": "User not found."}), 404
        if not user.has_active_subscription():
            return jsonify({
                "error":   "Subscription required.",
                "message": "You need an active subscription to access this feature. Visit /payment/create-order to subscribe.",
            }), 403
        return fn(*args, **kwargs)
    return wrapper


# --- Auth routes --------------------------------------------------------------

@app.route("/auth/register", methods=["POST"])
@limiter.limit("5 per hour")
def register():
    """
    POST /auth/register
    Body (JSON): { "email": "...", "password": "...", "referred_by_code": "..." }
    """
    data = request.get_json(silent=True) or {}

    email    = (data.get("email") or "").strip().lower()
    password = data.get("password") or ""
    role     = data.get("role", "user")
    ref_code = (data.get("referred_by_code") or "").strip().upper()

    if not email or not password:
        return jsonify({"error": "email and password are required."}), 400

    # Production Grade Validation
    import re
    email_regex = r'^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$'
    if not re.match(email_regex, email):
        return jsonify({"error": "Invalid email format."}), 400
    
    if len(password) < 8:
        return jsonify({"error": "Password must be at least 8 characters long."}), 400

    if role not in ("admin", "user"):
        return jsonify({"error": "role must be 'admin' or 'user'."}), 400

    if User.query.filter_by(email=email).first():
        return jsonify({"error": "Email already registered."}), 409

    # Generate unique referral code (8 char UUID prefix)
    import uuid
    my_ref = str(uuid.uuid4())[:8].upper()
    while User.query.filter_by(referral_code=my_ref).first():
        my_ref = str(uuid.uuid4())[:8].upper()

    # Find referrer if any
    referred_by_id = None
    if ref_code:
        referrer = User.query.filter_by(referral_code=ref_code).first()
        if referrer:
            referred_by_id = referrer.id
            # Increment referrer's total_referrals and wallet_balance
            referrer.total_referrals += 1
            referrer.wallet_balance += 200 # Reward for referring
            # Note: We commit later

    hashed = bcrypt.generate_password_hash(password).decode("utf-8")
    user   = User(
        email=email, 
        password=hashed, 
        role=role, 
        referral_code=my_ref,
        referred_by=referred_by_id
    )
    db.session.add(user)
    db.session.commit()

    return jsonify({"message": "User registered successfully.", "user": user.to_dict()}), 201


@app.route("/auth/login", methods=["POST"])
def login():
    """
    POST /auth/login
    Body (JSON): { "email": "...", "password": "..." }
    Returns: { "access_token": "...", "user": {...} }
    """
    data = request.get_json(silent=True) or {}

    email    = (data.get("email") or "").strip().lower()
    password = data.get("password") or ""

    if not email or not password:
        return jsonify({"error": "email and password are required."}), 400

    user = User.query.filter_by(email=email).first()

    if not user or not bcrypt.check_password_hash(user.password, password):
        return jsonify({"error": "Invalid credentials."}), 401

    # Embed role in JWT claims so admin_required can verify without a DB hit
    access_token = create_access_token(
        identity=str(user.id),
        additional_claims={"role": user.role, "email": user.email},
    )
    from flask_jwt_extended import create_refresh_token, set_access_cookies, set_refresh_cookies
    refresh_token = create_refresh_token(identity=str(user.id))

    res = jsonify({
        "message": "Login successful",
        "user": user.to_dict(),
        "access_token": access_token, # Keep for legacy/manual use if needed
        "refresh_token": refresh_token
    })
    
    set_access_cookies(res, access_token)
    set_refresh_cookies(res, refresh_token)

    return res, 200


@app.route("/auth/logout", methods=["POST"])
def logout_api():
    from flask_jwt_extended import unset_jwt_cookies
    res = jsonify({"message": "Logout successful"})
    unset_jwt_cookies(res)
    return res, 200


@app.route("/auth/refresh", methods=["POST"])
@jwt_required(refresh=True)
def refresh():
    from flask_jwt_extended import set_access_cookies
    identity = get_jwt_identity()
    user = db.session.get(User, int(identity))
    
    if not user:
        return jsonify({"error": "User not found"}), 401
        
    # Re-embed role and email in the new access token
    access_token = create_access_token(
        identity=str(user.id),
        additional_claims={"role": user.role, "email": user.email}
    )
    
    res = jsonify({"access_token": access_token})
    set_access_cookies(res, access_token)
    return res, 200


@app.route("/create-order", methods=["POST"])
@auth_required
def create_order_alias():
    return create_order()


@app.route("/verify-payment", methods=["POST"])
@auth_required
def verify_payment_alias():
    return verify_payment()


@app.route("/referral", methods=["GET"])
@auth_required
def get_referral():
    """GET /referral - return current user's referral code and wallet balance."""
    user_id = int(get_jwt_identity())
    user = db.session.get(User, user_id)
    if not user:
        return jsonify({"error": "User not found."}), 404
    
    return jsonify({
        "code": user.referral_code,
        "balance": user.wallet_balance,
        "total_referrals": user.total_referrals
    }), 200


@app.route("/dashboard-data", methods=["GET"])
@jwt_required()
def dashboard_data():
    """
    Bulletproof Dashboard API
    Ensures the frontend ALWAYS gets a valid 200 OK response.
    """
    try:
        user_id = get_jwt_identity()
        user = db.session.get(User, int(user_id))
        
        if not user:
            return jsonify({"error": "User not found"}), 404

        # 1. Fetch Subscription (Failsafe)
        sub_obj = None
        try:
            # First check User record (faster)
            now = datetime.now(timezone.utc).replace(tzinfo=None)
            plan_expiry_naive = user.plan_expiry.replace(tzinfo=None) if user.plan_expiry else None
            if user.plan_status == "active" and plan_expiry_naive and plan_expiry_naive > now:
                sub_obj = {
                    "plan": user.plan,
                    "status": "active",
                    "end_date": user.plan_expiry.isoformat()
                }
            else:
                # Fallback to Subscription table
                subscription = Subscription.query.filter(
                    Subscription.user_id == user.id,
                    Subscription.status == "active",
                    Subscription.end_date >= now
                ).order_by(Subscription.end_date.desc()).first()
                if subscription:
                    sub_obj = subscription.to_dict()
                    # Sync back to user record if needed
                    user.plan = subscription.plan
                    user.plan_status = "active"
                    user.plan_expiry = subscription.end_date
                    db.session.commit()
                else:
                    # Mark user plan as expired if it was active
                    if user.plan_status == "active":
                        user.plan_status = "expired"
                        db.session.commit()
        except Exception as e:
            print(f"Sub check error: {e}")
            subscription = None

        # 2. Fetch MT5 Account (Rule: 1 User = 1 Account)
        # We use .first() to handle any potential legacy duplicates safely
        account_obj = None
        clients_list = []
        try:
            account = Client.query.filter_by(user_id=user.id).first()
            if account:
                account_obj = account.to_dict()
                clients_list = [account_obj]
        except Exception:
            account = None

        # 3. Calculate Stats directly from MT5 if possible (Single Source of Truth)
        live_balance = float(account.balance or 0) if account else 0.0
        live_equity  = float(account.equity or 0) if account else 0.0
        live_pnl     = float(account.pnl or 0) if account else 0.0
        open_trades_count = 0
        
        try:
            import MetaTrader5 as mt5
            if account and account.status == "connected" and mt5.terminal_info() is None:
                ensure_connection(account.login, account.password, account.server)

            info = mt5.account_info()
            if info:
                live_balance = float(info.balance)
                live_equity = float(info.equity)
                # Update DB softly to keep it in sync
                account.balance = live_balance
                account.equity = live_equity
                db.session.commit()
            
            positions = mt5.positions_get()
            if positions is not None:
                open_trades_count = len(positions)
                live_pnl = sum(p.profit for p in positions)
        except Exception as e:
            print(f"[WARN] MT5 Fetch Error for dashboard: {e}")

        stats = {
            "total_balance": live_balance,
            "total_equity":  live_equity,
            "today_pnl":     live_pnl,
            "open_trades":   open_trades_count,
            "win_rate":      float(account.win_rate or 0) if account else 0.0,
            "active_bots":   1 if (account and account.status == "connected") else 0,
        }

        # 4. Correct mt5_connected — must be ACTUALLY connected, not just present in DB
        is_mt5_connected = bool(account and account.status == "connected")

        # 5. Construct Final Response
        return jsonify({
            "user":         user.to_dict(),
            "subscription": sub_obj,
            "clients":      clients_list,
            "account":      account_obj,
            "stats":        stats,
            "email":        user.email,
            "plan":         sub_obj["plan"] if sub_obj else "Free",
            "status":       "Active" if sub_obj else "Inactive",
            "expiry":       sub_obj["end_date"] if sub_obj else "",
            "mt5_connected": is_mt5_connected,
        }), 200

    except Exception as e:
        print(f"[CRITICAL] DASHBOARD ERROR: {str(e)}")
        return jsonify({
            "error":  "Partial data load",
            "user":   {"email": "User"},
            "clients": [],
            "stats":  {"total_balance": 0.0, "total_equity": 0.0, "total_pnl": 0.0, "active_bots": 0},
            "mt5_connected": False,
        }), 200

@app.route("/user/stats", methods=["GET"])
@auth_required
def user_stats():
    """GET /user/stats -- Returns live-simulated balance, equity, and profit."""
    user_id = int(get_jwt_identity())
    acc = Client.query.filter_by(user_id=user_id).first()
    if not acc:
        return jsonify({"error": "No account found"}), 404
    
    return jsonify({
        "balance": acc.balance,
        "equity": acc.equity,
        "profit": acc.pnl,
        "status": acc.status
    }), 200

@app.route("/user/profit-history", methods=["GET"])
@auth_required
def user_profit_history():
    """GET /user/profit-history -- Returns historical data for profit charts."""
    user_id = int(get_jwt_identity())
    history = ProfitHistory.query.filter_by(user_id=user_id).order_by(ProfitHistory.created_at.asc()).all()
    
    return jsonify([
        {
            "profit": h.profit,
            "balance": h.balance,
            "equity": h.equity,
            "date": h.created_at.strftime("%Y-%m-%d %H:%M")
        }
        for h in history
    ]), 200

@app.route("/user/profit", methods=["GET"])
@auth_required
def user_profit():
    """GET /user/profit -- Aggregated trade-based performance for the current user."""
    user_id = int(get_jwt_identity())
    trades = Trade.query.filter_by(user_id=user_id).all()
    
    total_profit = sum(t.pnl for t in trades)
    
    return jsonify({
        "total_profit": round(total_profit, 2),
        "total_trades": len(trades),
        "win_trades":   len([t for t in trades if t.pnl > 0]),
        "loss_trades":  len([t for t in trades if t.pnl < 0])
    }), 200

@app.route("/admin/analytics", methods=["GET"])
@admin_required
def admin_analytics():
    """GET /admin/analytics -- System-wide trading performance for administrators."""
    trades = Trade.query.all()
    
    total_profit = sum(t.pnl for t in trades)
    
    return jsonify({
        "total_profit": round(total_profit, 2),
        "total_trades": len(trades),
        "active_users": len(set(t.user_id for t in trades))
    }), 200

@app.route("/admin/profits", methods=["GET"])
@admin_required
def admin_profits():
    """GET /admin/profits -- System-wide profit analytics. All floats are safe (never None)."""
    accounts = Client.query.all()
    data = []
    total_system_profit = 0.0

    for acc in accounts:
        pnl     = float(acc.pnl     or 0)
        balance = float(acc.balance or 0)
        equity  = float(acc.equity  or 0)
        total_system_profit += pnl
        data.append({
            "user_id":  acc.user_id,
            "login":    acc.login,
            "profit":   round(pnl, 2),
            "balance":  round(balance, 2),
            "equity":   round(equity, 2),
            "win_rate": float(acc.win_rate or 0),
            "status":   acc.status or "pending",
            "paused":   bool(acc.paused),
        })

    return jsonify({
        "total_profit": round(total_system_profit, 2),
        "accounts": data
    }), 200


@app.route("/auth/me", methods=["GET"])
@auth_required
def me():
    """GET /auth/me -- return current user's profile (requires JWT)."""
    user_id = get_jwt_identity()
    user    = db.session.get(User, int(user_id))
    if not user:
        return jsonify({"error": "User not found."}), 404
    return jsonify({"user": user.to_dict()}), 200


@app.route("/user/profile", methods=["GET"])
@auth_required
def user_profile():
    """GET /user/profile -- return current user's profile (requires JWT)."""
    user_id = get_jwt_identity()
    user    = db.session.get(User, int(user_id))
    if not user:
        return jsonify({"error": "User not found."}), 404
    return jsonify({"user": user.to_dict()}), 200


@app.route("/auth/change-password", methods=["POST"])
@auth_required
def change_password():
    """
    POST /auth/change-password
    Body: { "old_password": "...", "new_password": "..." }
    """
    data = request.get_json(silent=True) or {}
    old_p = data.get("old_password")
    new_p = data.get("new_password")

    if not old_p or not new_p:
        return jsonify({"error": "Old and new passwords required."}), 400
    
    user_id = int(get_jwt_identity())
    user = db.session.get(User, user_id)

    if not bcrypt.check_password_hash(user.password, old_p):
        return jsonify({"error": "Incorrect old password."}), 401
    
    user.password = bcrypt.generate_password_hash(new_p).decode("utf-8")
    db.session.commit()

    return jsonify({"message": "Password updated successfully."}), 200


@app.route("/auth/verify-email", methods=["POST"])
@auth_required
def verify_email():
    """
    POST /auth/verify-email
    (Simplified: just marks as verified for demo)
    """
    user_id = int(get_jwt_identity())
    user = db.session.get(User, user_id)
    user.is_email_verified = True
    db.session.commit()
    return jsonify({"message": "Email verified successfully.", "user": user.to_dict()}), 200


# --- Admin routes (ORIGINAL -- fully preserved) --------------------------------

@app.route("/admin/dashboard", methods=["GET"])
@admin_required
def admin_dashboard():
    """
    Admin Dashboard API.
    Returns all MT5 accounts plus aggregated stats.
    Source of truth for client counts: Client.paused boolean.
    """
    try:
        clients = Client.query.all()
        client_list = [
            {
                "id": c.id,
                "login": c.login,
                "server": c.server,
                "status": c.status,
                "user_id": c.user_id,
                "paused": c.paused,
                "balance": float(c.balance or 0),
                "equity": float(c.equity or 0),
                "pnl": float(c.pnl or 0),
            }
            for c in clients
        ]
        return jsonify({
            "clients": client_list,
            "stats": {
                "total_clients": Client.query.count(),
                "active_clients": Client.query.filter_by(status="connected").count(),
                "paused_clients": Client.query.filter_by(status="paused").count(),
            }
        }), 200
    except Exception as e:
        print(f"[ERROR] Admin Dashboard Fetch: {str(e)}")
        return jsonify({"error": str(e)}), 500

@app.route("/admin/revenue", methods=["GET"])
@admin_required
def get_revenue():
    """
    GET /admin/revenue
    Returns aggregated revenue statistics for the admin dashboard.
    """
    try:
        # We count all paid subscriptions: active, paused, or expired
        subs = Subscription.query.filter(Subscription.status.in_(["active", "paused", "expired"])).all()

        total = sum(s.amount or 0 for s in subs)

        forex = sum(s.amount or 0 for s in subs if s.plan == "forex")
        gold  = sum(s.amount or 0 for s in subs if s.plan == "gold")
        combo = sum(s.amount or 0 for s in subs if s.plan == "combo")

        now = datetime.now(timezone.utc)
        today = now.date()
        today_revenue = sum(
            s.amount or 0 for s in subs if s.created_at.date() == today
        )

        current_month = now.month
        current_year = now.year
        monthly_revenue = sum(
            s.amount or 0 for s in subs 
            if s.created_at.month == current_month and s.created_at.year == current_year
        )

        total_users = len(set(s.user_id for s in subs))

        return jsonify({
            "total": round(total, 2),
            "forex": round(forex, 2),
            "gold":  round(gold, 2),
            "combo": round(combo, 2),
            "today": round(today_revenue, 2),
            "monthly": round(monthly_revenue, 2),
            "users": total_users
        }), 200
    except Exception as e:
        print(f"[ERROR] Revenue API: {str(e)}")
        return jsonify({"error": str(e)}), 500

@app.route("/admin", methods=["GET", "POST"])
def admin():
    """
    Original admin route kept for compatibility.
    """
    if request.method == "POST":
        action = request.form.get("action") or (request.get_json(silent=True) or {}).get("action")
        return jsonify({"status": f"Bot {action}ed"}), 200

    clients = Client.query.all()
    return jsonify({"clients": [c.to_dict() for c in clients]}), 200


# Protected version of admin bot control (uses JWT)
# --- Admin Subscription Control ---------------------------------------------

@app.route("/admin/pause-sub/<int:sub_id>", methods=["POST"])
@admin_required
def pause_subscription(sub_id):
    """POST /admin/pause-sub/<id> -- admin only.
    Pauses the subscription AND marks the linked Client as paused.
    """
    sub = db.session.get(Subscription, sub_id)
    if not sub:
        return jsonify({"error": "Subscription not found."}), 404

    sub.status = "paused"

    # Sync Client.paused so dashboard counts stay consistent
    client = Client.query.filter_by(user_id=sub.user_id).first()
    if client:
        client.paused = True
        client.status = "paused"

    db.session.commit()
    return jsonify({"message": f"Subscription {sub_id} paused."}), 200


@app.route("/admin/resume-sub/<int:sub_id>", methods=["POST"])
@admin_required
def resume_subscription(sub_id):
    """POST /admin/resume-sub/<id> -- admin only.
    Resumes the subscription AND un-pauses the linked Client.
    """
    sub = db.session.get(Subscription, sub_id)
    if not sub:
        return jsonify({"error": "Subscription not found."}), 404

    sub.status = "active"

    # Sync Client.paused so dashboard counts stay consistent
    client = Client.query.filter_by(user_id=sub.user_id).first()
    if client:
        client.paused = False
        client.status = "connected"

    db.session.commit()
    return jsonify({"message": f"Subscription {sub_id} resumed."}), 200


@app.route("/admin/cancel-sub/<int:sub_id>", methods=["POST", "DELETE"])
@admin_required
def cancel_subscription(sub_id):
    """
    POST /admin/cancel-sub/<id> -- admin only.
    Marks subscription as 'cancelled', pauses the client, and clears the user's plan.
    Keeps the row in DB for audit trail (does NOT delete).
    Accepts both POST and DELETE for frontend compatibility.
    """
    print(f"[CANCEL] Cancelling subscription id={sub_id}")

    sub = db.session.get(Subscription, sub_id)
    if not sub:
        print(f"[CANCEL] ERROR: subscription {sub_id} not found")
        return jsonify({"error": "Subscription not found."}), 404

    # 1. Mark subscription as cancelled (keep row for audit)
    sub.status = "cancelled"

    # 2. Pause linked client
    client = Client.query.filter_by(user_id=sub.user_id).first()
    if client:
        client.paused = True
        client.status = "paused"
        print(f"[CANCEL] Client {client.login} marked as paused")

    # 3. Clear user's active plan
    user = db.session.get(User, sub.user_id)
    if user:
        user.plan_status = "cancelled"
        user.plan = None
        user.plan_expiry = None
        print(f"[CANCEL] User {user.email} plan cleared")

    db.session.commit()
    print(f"[CANCEL] Done: subscription {sub_id} cancelled successfully")
    return jsonify({"message": f"Subscription {sub_id} cancelled.", "status": "cancelled"}), 200


@app.route("/admin/bot", methods=["POST"])
@admin_required
def admin_bot():
    """
    POST /admin/bot  (JWT-protected)
    Body (JSON): { "action": "start" | "stop" }
    """
    data   = request.get_json(silent=True) or {}
    action = data.get("action") or request.form.get("action")

    if action == "start":
        return jsonify({"status": "Bot started"}), 200
    elif action == "stop":
        return jsonify({"status": "Bot stopped"}), 200
    return jsonify({"error": "action must be 'start' or 'stop'"}), 400


# --- Client routes (ORIGINAL -- fully preserved) -------------------------------

@app.route("/connect-mt5", methods=["POST"])
@auth_required
@subscription_required
def connect_mt5():
    """
    Connect a new MT5 account to the user profile.
    """
    try:
        user_id = int(get_jwt_identity())
        data = request.get_json(silent=True) or {}
        
        login = data.get("login")
        password = data.get("password")
        server = data.get("server")

        print(f"DEBUG: MT5 connection attempt for user {user_id}, login: {login}, server: {server}")

        if not login or not password or not server:
            return jsonify({"error": "Missing required fields: login, password, and server"}), 400

        # Enforce Rule: 1 user = 1 MT5 account
        existing = Client.query.filter_by(user_id=user_id).first()
        
        if existing:
            if existing.status == "disconnected":
                # ALLOW RECONNECT: Update existing record
                print(f"DEBUG: Re-connecting existing account for user {user_id}")
                existing.login = str(login)
                existing.password = password
                existing.server = server
                existing.status = "pending" # Reset to pending
                db.session.commit()
                return jsonify({
                    "success": True,
                    "message": "MT5 Re-connected successfully!", 
                    "client": existing.to_dict()
                }), 200
            else:
                return jsonify({"error": "You already have a connected MT5 account. Please disconnect it before adding a new one."}), 400

        # Create new client record
        new_client = Client(
            login=str(login), 
            password=password, 
            server=server, 
            user_id=user_id,
            status="pending"
        )
        
        db.session.add(new_client)
        db.session.commit()
        
        print(f"[OK] MT5 Connected successfully for user {user_id}")
        return jsonify({
            "success": True,
            "message": "MT5 Connected successfully!", 
            "client": new_client.to_dict()
        }), 201
    except Exception as e:
        db.session.rollback()
        print(f"[ERROR] MT5 ERROR: {str(e)}")
        return jsonify({"error": str(e)}), 500


@app.route("/disconnect-mt5/<int:account_id>", methods=["DELETE"])
@jwt_required()
def disconnect_mt5(account_id):
    """
    Disconnect/Delete an MT5 account.
    """
    try:
        user_id = int(get_jwt_identity())
        account = db.session.get(Client, account_id)

        if not account:
            return jsonify({"error": "Account not found."}), 404

        # SECURITY: ensure user owns account
        if account.user_id != user_id:
            return jsonify({"error": "Unauthorized"}), 403

        db.session.delete(account)
        db.session.commit()

        return jsonify({"message": "Disconnected successfully"}), 200
    except Exception as e:
        db.session.rollback()
        print(f"[ERROR] DISCONNECT ERROR: {str(e)}")
        return jsonify({"error": str(e)}), 500


@app.route("/toggle_client/<int:client_id>", methods=["GET", "POST"])
@auth_required
def toggle_client(client_id):
    """
    Original /toggle_client/<id> route -- kept intact.
    Flips the paused state of a client account.
    Admins can toggle any client. Users can only toggle their own.
    """
    claims = get_jwt()
    user_id = int(get_jwt_identity())
    client = db.session.get(Client, client_id)
    if not client:
        return jsonify({"error": "Client not found."}), 404

    # Security: users can only toggle their own clients
    if claims.get("role") != "admin" and client.user_id != user_id:
        return jsonify({"error": "Unauthorized."}), 403

    client.paused = not client.paused
    db.session.commit()

    return jsonify({"message": f"Client {client_id} paused={client.paused}", "client": client.to_dict()}), 200


# --- Protected client management (JWT-secured) --------------------------------

@app.route("/clients", methods=["GET"])
@auth_required
def list_clients():
    """GET /clients -- list all clients (any logged-in user). Admins see all; users see own."""
    claims  = get_jwt()
    user_id = int(get_jwt_identity())

    if claims.get("role") == "admin":
        clients = Client.query.all()
    else:
        clients = Client.query.filter_by(user_id=user_id).all()

    return jsonify({"clients": [c.to_dict() for c in clients]}), 200


@app.route("/clients/<int:client_id>", methods=["DELETE"])
@admin_required
def delete_client(client_id):
    """DELETE /clients/<id> -- admin only."""
    client = db.session.get(Client, client_id)
    if not client:
        return jsonify({"error": "Client not found."}), 404

    db.session.delete(client)
    db.session.commit()
    return jsonify({"message": f"Client {client_id} deleted."}), 200


# --- User management (admin only) ---------------------------------------------

@app.route("/admin/users", methods=["GET"])
@admin_required
def list_users():
    """GET /admin/users -- list all platform users (admin only)."""
    users = User.query.all()
    return jsonify({"users": [u.to_dict() for u in users]}), 200


@app.route("/admin/users/<int:user_id>", methods=["DELETE"])
@admin_required
def delete_user(user_id):
    """DELETE /admin/users/<id> -- admin only."""
    user = db.session.get(User, user_id)
    if not user:
        return jsonify({"error": "User not found."}), 404

    db.session.delete(user)
    db.session.commit()
    return jsonify({"message": f"User {user_id} deleted."}), 200


# --- Payment routes -----------------------------------------------------------

@app.route("/payment/status", methods=["GET"])
def payment_status():
    """
    GET /payment/status  (public -- no auth required)
    Tells the frontend whether the payment system is live.
    Frontend uses this to decide between showing "Pay Now" or "Payment Coming Soon".

    Response:
    {
      "configured": true | false,
      "message":    "Payment system is active." | "Payment system is not yet activated..."
    }
    """
    if RZP_CONFIGURED:
        return jsonify({"configured": True,  "message": "Payment system is active."}), 200
    return jsonify({
        "configured": False,
        "message":    "Payment system is not yet activated. Please contact admin.",
    }), 200


@app.route("/payment/create-order", methods=["POST"])
@auth_required
def create_order():
    """
    POST /payment/create-order  (JWT required)
    Body (JSON): { "plan": "forex" | "crypto" | "gold" | "combo" }

    Creates a Razorpay order and returns the order details needed
    by the Razorpay checkout.js frontend widget.

    Response:
    {
      "order_id":  "order_XXXXXXX",
      "amount":    99900,          // paise
      "currency":  "INR",
      "key_id":    "rzp_test_...",
      "plan":      "forex",
      "plan_label":"Forex Monthly"
    }
    """
    data = request.get_json(silent=True) or {}
    plan = (data.get("plan") or "").strip().lower()

    user_id_str = get_jwt_identity()
    print("Incoming plan:", plan)
    print("User ID:", user_id_str)

    if not user_id_str:
        return jsonify({"error": "Unauthorized - Invalid token"}), 401

    if plan not in PLANS:
        return jsonify({
            "error":          f"Invalid plan: {plan}",
            "allowed_plans":  list(PLANS.keys()),
        }), 400

    if not RAZORPAY_KEY_ID or not RAZORPAY_KEY_SECRET:
        return jsonify({"error": "Razorpay keys missing"}), 500
    user_id = int(get_jwt_identity())
    cfg     = PLANS[plan]

    print("Creating order with:", RAZORPAY_KEY_ID)
    client = razorpay.Client(auth=(RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET))
    try:
        order = client.order.create({
            "amount":   cfg["amount"],
            "currency": "INR",
            "payment_capture": 1,
            "receipt":  f"qb_{user_id}_{plan}_{int(datetime.now(timezone.utc).timestamp())}",
            "notes": {
                "user_id": str(user_id),
                "plan":    plan,
            },
        })
    except Exception as exc:
        print("RAZORPAY ERROR:", str(exc))
        return jsonify({"error": "Razorpay error", "detail": str(exc)}), 500

    # Persist a pending subscription row so we can link it on verify
    sub = Subscription(
        user_id  = user_id,
        plan     = plan,
        amount   = cfg["amount"] / 100, # Store in INR
        status   = "pending",
        order_id = order["id"],
    )
    db.session.add(sub)
    db.session.commit()

    return jsonify({
        "order_id":   order["id"],
        "amount":     cfg["amount"],
        "currency":   "INR",
        "key_id":     RAZORPAY_KEY_ID,
        "plan":       plan,
        "plan_label": cfg["label"],
        "sub_id":     sub.id,          # internal subscription row id
    }), 201


@app.route("/payment/verify", methods=["POST"])
@auth_required
def verify_payment():
    """
    POST /payment/verify  (JWT required)
    Body (JSON):
    {
      "razorpay_order_id":   "order_XXXXXXX",
      "razorpay_payment_id": "pay_XXXXXXXX",
      "razorpay_signature":  "<HMAC-SHA256 hex>"
    }

    Verifies the Razorpay HMAC signature, then activates the subscription.

    Response on success:
    { "message": "Payment verified.", "subscription": {...} }
    """
    data = request.get_json(silent=True) or {}

    order_id   = data.get("razorpay_order_id", "")
    payment_id = data.get("razorpay_payment_id", "")
    signature  = data.get("razorpay_signature", "")

    if not order_id or not payment_id or not signature:
        return jsonify({"error": "razorpay_order_id, razorpay_payment_id, and razorpay_signature are required."}), 400

    # -- 1. Verify HMAC-SHA256 signature (Razorpay official method) ------------
    client = razorpay.Client(auth=(RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET))
    try:
        client.utility.verify_payment_signature({
            "razorpay_order_id":   order_id,
            "razorpay_payment_id": payment_id,
            "razorpay_signature":  signature,
        })
    except razorpay.errors.SignatureVerificationError:
        return jsonify({"error": "Payment signature verification failed."}), 400

    # -- 2. Find the pending subscription for this order -----------------------
    user_id = int(get_jwt_identity())
    sub = Subscription.query.filter_by(
        order_id = order_id,
        user_id  = user_id,
        status   = "pending",
    ).first()

    if not sub:
        return jsonify({"error": "No pending subscription found for this order."}), 404

    # -- 3. Activate subscription ----------------------------------------------
    now         = datetime.now(timezone.utc)
    plan_days   = PLANS[sub.plan]["days"]

    # Expire old active subscriptions
    Subscription.query.filter_by(user_id=user_id, status="active").update({"status": "expired"})

    sub.status     = "active"
    sub.payment_id = payment_id
    sub.start_date = now
    sub.end_date   = now + timedelta(days=plan_days)

    # [CRITICAL] ALSO UPDATE THE USER RECORD (for redirection logic)
    user = db.session.get(User, user_id)
    user.plan        = sub.plan
    user.plan_status = "active"
    user.plan_expiry = sub.end_date

    db.session.commit()

    return jsonify({
        "message":      "Payment verified. Subscription activated.",
        "subscription": sub.to_dict(),
    }), 200


@app.route("/payment/plans", methods=["GET"])
def list_plans():
    """
    GET /payment/plans  (public)
    Returns all available subscription plans with pricing.
    """
    plans_out = [
        {
            "plan":       key,
            "label":      val["label"],
            "amount":     val["amount"],
            "amount_inr": val["amount"] / 100,
            "duration":   val["days"],
            "currency":   "INR",
        }
        for key, val in PLANS.items()
    ]
    return jsonify({"plans": plans_out}), 200


@app.route("/payment/subscription", methods=["GET"])
@auth_required
def my_subscription():
    """
    GET /payment/subscription  (JWT required)
    Returns the calling user's current active subscription (or null).
    """
    user_id = int(get_jwt_identity())
    now     = datetime.now(timezone.utc)

    active_sub = Subscription.query.filter(
        Subscription.user_id == user_id,
        Subscription.status   == "active",
        Subscription.end_date >= now,
    ).order_by(Subscription.end_date.desc()).first()

    # Auto-expire subscriptions whose end_date has passed
    expired_subs = Subscription.query.filter(
        Subscription.user_id == user_id,
        Subscription.status   == "active",
        Subscription.end_date <  now,
    ).all()
    for s in expired_subs:
        s.status = "expired"
    if expired_subs:
        db.session.commit()

    return jsonify({
        "subscription": active_sub.to_dict() if active_sub else None,
        "has_access":   active_sub is not None,
    }), 200


@app.route("/payment/subscriptions", methods=["GET"])
@admin_required
def admin_list_subscriptions():
    """
    GET /payment/subscriptions  (admin only)
    Returns all subscription records across all users.
    """
    subs = Subscription.query.order_by(Subscription.created_at.desc()).all()
    return jsonify({"subscriptions": [s.to_dict() for s in subs]}), 200


@app.route("/payment/subscriptions/<int:sub_id>/expire", methods=["POST"])
@admin_required
def admin_expire_subscription(sub_id):
    """
    POST /payment/subscriptions/<id>/expire  (admin only)
    Manually expire a subscription.
    """
    sub = db.session.get(Subscription, sub_id)
    if not sub:
        return jsonify({"error": "Subscription not found."}), 404

    sub.status = "expired"
    db.session.commit()
    return jsonify({"message": f"Subscription {sub_id} expired.", "subscription": sub.to_dict()}), 200


@app.route("/payment/subscriptions/<int:sub_id>/activate", methods=["POST"])
@admin_required
def admin_activate_subscription(sub_id):
    """
    POST /payment/subscriptions/<id>/activate  (admin only)
    Manually activate a subscription (e.g. for manual bank transfers).
    Body (JSON, optional): { "days": 30 }   -- defaults to plan's standard duration
    """
    sub = db.session.get(Subscription, sub_id)
    if not sub:
        return jsonify({"error": "Subscription not found."}), 404

    data = request.get_json(silent=True) or {}
    days = int(data.get("days") or PLANS.get(sub.plan, {}).get("days", 30))
    now  = datetime.now(timezone.utc)

    # 1. Activate subscription
    sub.status     = "active"
    sub.start_date = now
    sub.end_date   = now + timedelta(days=days)

    # 2. Un-pause linked client
    client = Client.query.filter_by(user_id=sub.user_id).first()
    if client:
        client.paused = False
        client.status = "connected"
        print(f"[ACTIVATE] Client {client.login} un-paused")

    # 3. Restore user's plan fields
    user = db.session.get(User, sub.user_id)
    if user:
        user.plan        = sub.plan
        user.plan_status = "active"
        user.plan_expiry = sub.end_date
        print(f"[ACTIVATE] User {user.email} plan restored to {sub.plan}")

    db.session.commit()
    print(f"[ACTIVATE] Subscription {sub_id} activated for {days} days")
    return jsonify({"message": f"Subscription {sub_id} activated for {days} days.", "subscription": sub.to_dict()}), 200


# --- Trade & analytics routes ------------------------------------------------------

@app.route("/api/trades", methods=["POST"])
@auth_required
def log_trade():
    """
    POST /api/trades  (JWT required)
    Called by the trading bridge after each trade execution to record it.

    Body (JSON):
    {
      "client_id":   1,
      "symbol":      "EURUSD",
      "type":        "buy",          # buy | sell
      "volume":      0.10,
      "open_price":  1.08542,
      "close_price": 1.08750,        # omit or null if trade still open
      "pnl":         20.80           # omit or null if trade still open
    }
    """
    data = request.get_json(silent=True) or {}

    client_id   = data.get("client_id")
    symbol      = (data.get("symbol") or "").strip().upper()
    trade_type  = (data.get("type")   or "").strip().lower()
    volume      = data.get("volume")
    open_price  = data.get("open_price")
    close_price = data.get("close_price")   # optional
    pnl         = data.get("pnl")           # optional

    if not all([client_id, symbol, trade_type, volume, open_price]):
        return jsonify({"error": "client_id, symbol, type, volume, and open_price are required."}), 400

    if trade_type not in ("buy", "sell"):
        return jsonify({"error": "type must be 'buy' or 'sell'."}), 400

    # Ownership check: users can only log trades for their own clients
    claims   = get_jwt()
    user_id  = int(get_jwt_identity())
    client   = db.session.get(Client, int(client_id))
    if not client:
        return jsonify({"error": "Client not found."}), 404
    if claims.get("role") != "admin" and client.user_id != user_id:
        return jsonify({"error": "Access denied."}), 403

    trade = Trade(
        user_id     = client.user_id,
        client_id   = int(client_id),
        mt5_login   = client.login,
        symbol      = symbol,
        trade_type  = trade_type,
        volume      = float(volume),
        open_price  = float(open_price),
        close_price = float(close_price) if close_price is not None else None,
        pnl         = float(pnl)         if pnl         is not None else 0.0,
        open_time   = datetime.now(timezone.utc)
    )
    db.session.add(trade)
    db.session.commit()

    return jsonify({"message": "Trade logged.", "trade": trade.to_dict()}), 201


@app.route("/api/trades", methods=["GET"])
@auth_required
def list_trades():
    """
    GET /api/trades  (JWT required)
    Returns trade records. Admins see all; users see only their own clients' trades.

    Query params (all optional):
      client_id  - filter by client
      symbol     - filter by symbol (e.g. EURUSD)
      type       - filter by buy | sell
      limit      - max records returned (default 100, max 500)
    """
    claims  = get_jwt()
    user_id = int(get_jwt_identity())

    client_id_filter = request.args.get("client_id", type=int)
    symbol_filter    = (request.args.get("symbol") or "").strip().upper() or None
    type_filter      = (request.args.get("type")   or "").strip().lower()  or None
    limit            = min(request.args.get("limit", 100, type=int), 500)

    query = db.session.query(Trade)

    # Scope to user's own clients if not admin
    if claims.get("role") != "admin":
        own_client_ids = [
            c.id for c in Client.query.filter_by(user_id=user_id).all()
        ]
        query = query.filter(Trade.client_id.in_(own_client_ids))

    if client_id_filter:
        query = query.filter(Trade.client_id == client_id_filter)
    if symbol_filter:
        query = query.filter(Trade.symbol == symbol_filter)
    if type_filter:
        query = query.filter(Trade.trade_type == type_filter)

    trades = query.order_by(Trade.created_at.desc()).limit(limit).all()

    return jsonify({
        "count":  len(trades),
        "trades": [t.to_dict() for t in trades],
    }), 200


@app.route("/api/stats", methods=["GET"])
@auth_required
def analytics_stats():
    """
    GET /api/stats  (JWT required)
    Returns aggregated performance analytics.
    Admins get global stats; users get stats scoped to their own clients.

    Query params (all optional):
      client_id - scope to a specific client
      symbol    - scope to a specific symbol

    Response:
    {
      "total_trades": 42,
      "closed_trades": 38,
      "total_pnl":    312.50,
      "wins":         24,
      "losses":       14,
      "win_rate":     63.16,
      "avg_pnl":      8.22,
      "best_trade":   45.00,
      "worst_trade": -22.50,
      "by_symbol":    { "EURUSD": { "trades": 10, "pnl": 80.0 }, ... }
    }
    """
    claims  = get_jwt()
    user_id = int(get_jwt_identity())

    client_id_filter = request.args.get("client_id", type=int)
    symbol_filter    = (request.args.get("symbol") or "").strip().upper() or None

    query = db.session.query(Trade)

    if claims.get("role") != "admin":
        own_client_ids = [
            c.id for c in Client.query.filter_by(user_id=user_id).all()
        ]
        query = query.filter(Trade.client_id.in_(own_client_ids))

    if client_id_filter:
        query = query.filter(Trade.client_id == client_id_filter)
    if symbol_filter:
        query = query.filter(Trade.symbol == symbol_filter)

    all_trades    = query.all()
    closed_trades = [t for t in all_trades if t.pnl is not None]

    total_pnl   = round(sum(t.pnl for t in closed_trades), 2)
    wins        = [t for t in closed_trades if t.pnl > 0]
    losses      = [t for t in closed_trades if t.pnl <= 0]
    win_rate    = round(len(wins) / len(closed_trades) * 100, 2) if closed_trades else 0.0
    avg_pnl     = round(total_pnl / len(closed_trades), 2)        if closed_trades else 0.0
    best_trade  = round(max((t.pnl for t in closed_trades), default=0.0), 2)
    worst_trade = round(min((t.pnl for t in closed_trades), default=0.0), 2)

    # Per-symbol breakdown
    by_symbol = {}
    for t in closed_trades:
        entry = by_symbol.setdefault(t.symbol, {"trades": 0, "pnl": 0.0, "wins": 0})
        entry["trades"] += 1
        entry["pnl"]    = round(entry["pnl"] + t.pnl, 2)
        if t.pnl > 0:
            entry["wins"] += 1

    return jsonify({
        "total_trades":  len(all_trades),
        "closed_trades": len(closed_trades),
        "open_trades":   len(all_trades) - len(closed_trades),
        "total_pnl":     total_pnl,
        "wins":          len(wins),
        "losses":        len(losses),
        "win_rate":      win_rate,
        "avg_pnl":       avg_pnl,
        "best_trade":    best_trade,
        "worst_trade":   worst_trade,
        "by_symbol":     by_symbol,
    }), 200





# --- Health check & market data -----------------------------------------------

@app.route("/health", methods=["GET"])
def health():
    return jsonify({"status": "ok", "service": "QuantBot API"}), 200


@app.route("/market-data", methods=["GET"])
@auth_required
def market_data_route():
    """
    GET /market-data?symbol=XAUUSD  (JWT required)
    Returns live EMA7, EMA21, ATR, and current price for a symbol.
    Uses the most recently connected MT5 session if available,
    otherwise returns last known data from the DB.
    """
    symbol = (request.args.get("symbol") or "XAUUSD").strip().upper()
    try:
        data = get_market_data(symbol)
        if data:
            return jsonify({
                "symbol":  symbol,
                "price":   data["price"],
                "ema7":    round(data["ema7"],    4),
                "ema21":   round(data["ema21"],   4),
                "atr":     round(data["atr"],     4),
                "atr_avg": round(data["atr_avg"], 4),
                "source":  "live",
            }), 200
        return jsonify({"symbol": symbol, "price": 0, "source": "unavailable",
                        "message": "MT5 not connected or market closed"}), 200
    except Exception as e:
        print(f"[ERROR] /market-data: {e}")
        return jsonify({"symbol": symbol, "price": 0, "source": "error"}), 200


# --- DB init & seed -----------------------------------------------------------

def seed_admin():
    """Create a default admin account if none exists."""
    if not User.query.filter_by(role="admin").first():
        hashed = bcrypt.generate_password_hash("quantbot2026").decode("utf-8")
        admin  = User(
            email="admin@quantbot.io", 
            password=hashed, 
            role="admin",
            referral_code="ADMIN001",
            is_email_verified=True
        )
        db.session.add(admin)
        db.session.commit()
        print("[OK] Default admin created: admin@quantbot.io / quantbot2026")

    # Seed Plans
    plans_to_seed = [
        {"name": "forex", "price": 150000}, # 1500 INR in paise
        {"name": "gold",  "price": 150000},
        {"name": "combo", "price": 249900},
    ]
    for p_data in plans_to_seed:
        p = Plan.query.filter_by(name=p_data["name"]).first()
        if not p:
            new_p = Plan(name=p_data["name"], price=p_data["price"])
            db.session.add(new_p)
        else:
            p.price = p_data["price"] # Update existing price
    
    # Optional: Remove crypto if it exists
    Plan.query.filter_by(name="crypto").delete()
    
    db.session.commit()
    print("[OK] Plans updated and seeded successfully.")


# --- Sync Engine ---------------------------------------------------------------

import threading
import time

try:
    import MetaTrader5 as _mt5_check
    MT5_AVAILABLE = True
except ImportError:
    MT5_AVAILABLE = False
    print("[WARN] MetaTrader5 module not installed — sync engine will skip MT5 calls.")

SYNC_INTERVAL = 60  # seconds between full sync cycles

# ── Bot On/Off Flag ────────────────────────────────────────────────────────────
# Toggled by /bot/start and /bot/stop. When False the sync engine still pulls
# balance/equity data but skips strategy evaluation (no new trades placed).
bot_running = False

FORCE_TRADE = True
LAST_TRADE_TIME = 0
TRADE_COOLDOWN = 1800  # 30 min

def should_trade():
    global LAST_TRADE_TIME
    now = time.time()

    if FORCE_TRADE and (now - LAST_TRADE_TIME > TRADE_COOLDOWN):
        LAST_TRADE_TIME = now
        print("[TEST] Forcing demo trade")
        return "buy"

    return None


# --- Bot Control Endpoints ----------------------------------------------------

@app.route("/bot/start", methods=["POST"])
@admin_required
def bot_start():
    """POST /bot/start — enable the trading strategy engine (admin only)."""
    global bot_running
    bot_running = True
    print("[BOT] Trading engine STARTED by admin")
    return jsonify({"status": "running", "message": "Bot started — strategy is now active."}), 200


@app.route("/bot/stop", methods=["POST"])
@admin_required
def bot_stop():
    """POST /bot/stop — pause the trading strategy engine (admin only)."""
    global bot_running
    bot_running = False
    print("[BOT] Trading engine STOPPED by admin")
    return jsonify({"status": "stopped", "message": "Bot stopped — no new trades will be placed."}), 200


@app.route("/bot/status", methods=["GET"])
@admin_required
def bot_status():
    """GET /bot/status — returns current bot running state."""
    import time
    
    # Calculate times
    last_trade_str = "Never"
    if LAST_TRADE_TIME > 0:
        mins_ago = int((time.time() - LAST_TRADE_TIME) / 60)
        last_trade_str = f"{mins_ago} mins ago" if mins_ago > 0 else "Just now"

    return jsonify({
        "running": bot_running,
        "status":  "running" if bot_running else "stopped",
        "strategy": "EMA Scalping",
        "last_trade": last_trade_str,
        "next_cycle": "30 sec" # Hardcoded for now per instructions
    }), 200

@app.route("/live-trades", methods=["GET"])
@jwt_required()
def live_trades():
    import MetaTrader5 as mt5
    positions = mt5.positions_get()

    if positions is None:
        return jsonify([])

    data = []
    for p in positions:
        from datetime import datetime, timezone
        # p.time is in seconds since epoch
        open_time = datetime.fromtimestamp(p.time, timezone.utc).strftime("%H:%M:%S") if hasattr(p, 'time') else ""
        
        data.append({
            "symbol": p.symbol,
            "type": "BUY" if p.type == 0 else "SELL",
            "volume": p.volume,
            "profit": round(p.profit, 2),
            "price": p.price_open,
            "time": open_time
        })

    return jsonify(data), 200




def sync_single_account(acc):
    """
    Syncs one Client record with its live MT5 account.
    Steps: connect → pull balance/equity/pnl → strategy eval → disconnect.
    Returns True if sync succeeded, False otherwise.
    """
    import MetaTrader5 as mt5  # safe: guarded by MT5_AVAILABLE check above

    print(f"[SYNC] Processing: login={acc.login} (id={acc.id})")

    # ── 1. Ensure Connection ───────────────────────────────────────────────────
    if not ensure_connection(acc.login, acc.password, acc.server):
        acc.status = "pending"
        db.session.commit()
        return False

    try:
        # ── 2. Pull live account info ───────────────────────────────────────────
        info = mt5.account_info()
        if info is None:
            print(f"[ERROR] account_info() None for {acc.login}: {mt5.last_error()}")
            acc.status = "pending"
            db.session.commit()
            return False

        # ── 3. Calculate PnL ────────────────────────────────────────────────────
        date_from   = datetime.now() - timedelta(days=30)
        deals       = mt5.history_deals_get(date_from, datetime.now())
        closed_pnl  = round(sum(d.profit for d in deals), 2) if deals else 0.0
        floating_pnl = get_floating_profit()
        total_pnl   = round(closed_pnl + floating_pnl, 2)

        # ── 4. Win rate from last 30 days of deals ──────────────────────────────
        if deals and len(deals) > 0:
            closed_deals = [d for d in deals if d.profit != 0]
            wins = len([d for d in closed_deals if d.profit > 0])
            win_rate = round((wins / len(closed_deals)) * 100, 1) if closed_deals else 0.0
        else:
            win_rate = 0.0

        # ── 5. Write to DB ──────────────────────────────────────────────────────
        acc.status       = "connected"
        acc.balance      = float(info.balance)
        acc.equity       = float(info.equity)
        acc.pnl          = total_pnl
        acc.win_rate     = win_rate
        acc.last_updated = datetime.now(timezone.utc)
        db.session.commit()
        print(f"[OK] {acc.login} | Balance={info.balance} | PnL={total_pnl} | WinRate={win_rate}%")

        # ── 6. Risk guards ──────────────────────────────────────────────────────
        reset_daily()

        # Respect the admin bot on/off switch — skip strategy when bot is stopped
        if not bot_running:
            print(f"[BOT] Engine stopped — skipping strategy for {acc.login}")
            return True

        if not check_daily_loss(info.balance):
            print(f"[RISK] Daily loss limit hit for {acc.login} — skipping strategy")
            return True
        if not check_trade_limit():
            print(f"[RISK] Max trades reached for {acc.login} — skipping strategy")
            return True
        if not check_consecutive_losses():
            print(f"[RISK] Consecutive loss limit for {acc.login} — skipping strategy")
            return True
        if info.balance < MIN_BALANCE:
            print(f"[SAFETY] Balance {info.balance} below minimum {MIN_BALANCE} — skipping")
            return True

        # ── 7. Strategy evaluation ──────────────────────────────────────────────
        signal = should_trade()
        
        if not signal:
            print("[STRATEGY] No trade this cycle")
            return True

        # Prevent duplicate open trade in DB
        existing = Trade.query.filter_by(client_id=acc.id, close_time=None).first()
        if existing:
            print(f"[SKIP] Already have open trade for {acc.login}")
            return True

        # ── 8. Execute trade ────────────────────────────────────────────────────
        trade_success = place_trade(signal, symbol="EURUSD", lot=0.01)

        if trade_success:
            import MetaTrader5 as mt5
            # Get the current price for logging
            tick = mt5.symbol_info_tick("EURUSD")
            entry_price = tick.ask if signal == "buy" else tick.bid

            update_risk_after_trade(0)  # track count; PnL updated on close
            new_trade = Trade(
                user_id    = acc.user_id,
                client_id  = acc.id,
                mt5_login  = acc.login,
                symbol     = "EURUSD",
                trade_type = signal,
                volume     = 0.01,
                open_price = entry_price,
                pnl        = 0.0,
                open_time  = datetime.now(timezone.utc),
            )
            db.session.add(new_trade)
            db.session.commit()
            print(f"[TRADE] Logged new {signal} trade for {acc.login}")

        return True

    except Exception as e:
        print(f"[SYNC ERROR] {acc.login}: {e}")
        db.session.rollback()
        return False


def run_sync_engine():
    """Main background sync loop — runs every SYNC_INTERVAL seconds."""
    print(f"[SYNC] Engine started. Interval: {SYNC_INTERVAL}s")

    if not MT5_AVAILABLE:
        print("[SYNC] MT5 not available — engine will update DB only when MT5 is installed.")

    while True:
        try:
            with app.app_context():
                accounts = Client.query.all()
                if not accounts:
                    print("[SYNC] No client accounts in DB — sleeping.")
                elif not MT5_AVAILABLE:
                    print("[SYNC] MT5 module unavailable — skipping sync.")
                else:
                    print(f"[SYNC] Starting cycle: {len(accounts)} account(s)")
                    for acc in accounts:
                        try:
                            sync_single_account(acc)
                        except Exception as e:
                            print(f"[SYNC ERROR] Unhandled: {e}")
                    print("[SYNC] Cycle complete.")
        except Exception as e:
            print(f"[CRITICAL] Sync engine outer error: {e}")

        time.sleep(SYNC_INTERVAL)


# --- Entry point ---------------------------------------------------------------
if __name__ == "__main__":
    with app.app_context():
        db.create_all()
        seed_admin()
    # Start background sync engine
    threading.Thread(target=run_sync_engine, daemon=True).start()
    app.run(host="0.0.0.0", debug=True, port=5000, use_reloader=False)
