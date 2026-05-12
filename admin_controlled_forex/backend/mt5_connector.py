import MetaTrader5 as mt5
import numpy as np
import time
from datetime import datetime, timedelta

# ── MT5 Terminal Path ─────────────────────────────────────────────────────────
MT5_PATH = r"C:\Program Files\MetaTrader 5\terminal64.exe"

# ── Shared State ──────────────────────────────────────────────────────────────
last_trade_time = 0

# Tracks which login is currently active so we know if we need to switch accounts
_active_login = None


def ensure_connection(login, password, server):
    """
    Persistent connection guard.
    - If MT5 is already initialised AND the correct account is loaded → do nothing.
    - Only (re)connect when the connection is broken or the account changed.
    Returns True if connected, False on failure.
    """
    global _active_login

    info = mt5.account_info()
    if info is not None and str(info.login) == str(login):
        # Already connected to the right account — no-op
        return True

    # Connection is absent or points to a different account — reconnect
    return connect_account(login, password, server)


def connect_account(login, password, server, retries=2):
    """
    Initialise MT5 for a specific account.
    Credentials MUST be passed to mt5.initialize() in a single call.
    Shuts down first ONLY if already initialised (avoids unnecessary restarts).
    Retries up to `retries` times on failure.
    """
    global _active_login

    for attempt in range(1, retries + 1):
        # Shut down only if MT5 is currently running (avoid terminal restart noise)
        if mt5.account_info() is not None or attempt > 1:
            mt5.shutdown()
            time.sleep(1)

        print(f"[MT5] Connecting (attempt {attempt}/{retries}): login={login}, server={server}")

        ok = mt5.initialize(
            path=MT5_PATH,
            login=int(login),
            password=str(password),
            server=str(server),
            timeout=15000,  # 15 s — prevents hanging on slow terminal start
        )

        if not ok:
            err = mt5.last_error()
            print(f"[ERROR] MT5 INIT FAILED | login={login} | error={err}")
            _active_login = None
            if attempt < retries:
                wait = attempt * 3  # 3 s, 6 s ... backoff
                print(f"[RETRY] Waiting {wait}s before retry...")
                time.sleep(wait)
            continue

        # Verify the correct account loaded
        info = mt5.account_info()
        if info is None:
            err = mt5.last_error()
            print(f"[ERROR] account_info() is None | error={err}")
            _active_login = None
            if attempt < retries:
                time.sleep(3)
            continue

        _active_login = str(login)
        print(f"[OK] MT5 CONNECTED: Account={info.login} | Server={info.server} | Balance={info.balance}")
        return True

    _active_login = None
    print(f"[FAIL] MT5 connection failed after {retries} attempts for login={login}")
    return False


def shutdown():
    """Gracefully shut down the MT5 terminal connection."""
    global _active_login
    _active_login = None
    mt5.shutdown()


# ── Profit Helpers ────────────────────────────────────────────────────────────

def get_closed_profit():
    """Fetches realized profit from the last 7 days of deal history."""
    date_from = datetime.now() - timedelta(days=7)
    date_to   = datetime.now()
    deals = mt5.history_deals_get(date_from, date_to)
    if deals is None:
        return 0.0
    return float(sum(d.profit for d in deals))


def get_floating_profit():
    """Returns total floating PnL across all currently open positions."""
    positions = mt5.positions_get()
    if positions is None:
        return 0.0
    return float(sum(p.profit for p in positions))


# ── Technical Indicator Helpers ───────────────────────────────────────────────

def calculate_ema(prices, period):
    if len(prices) < period:
        return float(np.mean(prices))
    ema = prices[0]
    k   = 2 / (period + 1)
    for price in prices[1:]:
        ema = price * k + ema * (1 - k)
    return float(ema)


def calculate_atr(rates, period=14):
    if rates is None or len(rates) < period + 1:
        return 0.0
    trs = []
    for i in range(1, len(rates)):
        high, low, prev_close = rates[i]['high'], rates[i]['low'], rates[i-1]['close']
        tr = max(high - low, abs(high - prev_close), abs(low - prev_close))
        trs.append(tr)
    return sum(trs[-period:]) / period


# ── Market Data ───────────────────────────────────────────────────────────────

def get_market_data(symbol="XAUUSD"):
    """Fetch OHLCV rates and compute EMA/ATR indicators. Assumes already connected."""
    mt5.symbol_select(symbol, True)
    rates = mt5.copy_rates_from_pos(symbol, mt5.TIMEFRAME_M15, 0, 100)
    if rates is None or len(rates) == 0:
        print(f"[WARN] No market data for {symbol}")
        return None

    closes  = np.array([r['close'] for r in rates])
    ema7    = calculate_ema(closes, 7)
    ema21   = calculate_ema(closes, 21)
    atr     = calculate_atr(rates, 14)
    atr_avg = calculate_atr(rates, 30)

    return {
        "price":   float(closes[-1]),
        "ema7":    ema7,
        "ema21":   ema21,
        "atr":     atr,
        "atr_avg": atr_avg,
    }


# ── Trade Execution ───────────────────────────────────────────────────────────

def place_trade(direction, symbol="EURUSD", lot=0.01, atr_value=None):
    """
    Execute a market order. Assumes MT5 is already connected.
    """
    tick = mt5.symbol_info_tick(symbol)
    if tick is None:
        return False

    price = tick.ask if direction == "buy" else tick.bid

    sl = price - 0.0010 if direction == "buy" else price + 0.0010
    tp = price + 0.0020 if direction == "buy" else price - 0.0020

    request = {
        "action": mt5.TRADE_ACTION_DEAL,
        "symbol": symbol,
        "volume": lot,
        "type": mt5.ORDER_TYPE_BUY if direction == "buy" else mt5.ORDER_TYPE_SELL,
        "price": price,
        "sl": round(sl, 5),
        "tp": round(tp, 5),
        "deviation": 10,
        "magic": 123456,
        "comment": "QuantBot Demo Trade",
        "type_time": mt5.ORDER_TIME_GTC,
        "type_filling": mt5.ORDER_FILLING_IOC,
    }

    result = mt5.order_send(request)

    if result is None or result.retcode != mt5.TRADE_RETCODE_DONE:
        err = mt5.last_error()
        retcode = result.retcode if result else "None"
        print(f"[ERROR] Trade failed: retcode={retcode}, error={err}")
        return False

    print(f"[OK] TRADE EXECUTED | Ticket={result.order}")
    return True


# ── Account Info ──────────────────────────────────────────────────────────────

def get_account_info():
    """Returns the current MT5 account_info() object, or None."""
    return mt5.account_info()


def get_recent_performance():
    """Returns (today_pnl, consecutive_losses) for today's session."""
    from datetime import time as dtime, timezone
    today_start = int(datetime.combine(
        datetime.now(timezone.utc).date(), dtime.min
    ).timestamp())
    deals = mt5.history_deals_get(today_start, int(time.time()))
    if not deals:
        return 0.0, 0
    pnl     = sum(d.profit for d in deals)
    streak  = 0
    for d in sorted(deals, key=lambda x: x.time, reverse=True):
        if d.profit < 0:
            streak += 1
        else:
            break
    return float(pnl), streak
