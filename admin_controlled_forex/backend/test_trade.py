"""
=======================================================
  QuantBot — Safe Trade Test Script
  Usage: python test_trade.py
  
  Connects to MT5 demo account and places ONE 0.01 lot
  EURUSD BUY to verify the full execution pipeline.
=======================================================
"""
import MetaTrader5 as mt5
import time
import sys

# ── Credentials ──────────────────────────────────────
MT5_PATH = r"C:\Program Files\MetaTrader 5\terminal64.exe"
LOGIN    = 25186071
PASSWORD = "&r1rFz9x"
SERVER   = "VantageInternational-Demo"
SYMBOL   = "EURUSD"
LOT      = 0.01
# ─────────────────────────────────────────────────────

SEP = "=" * 55

def banner(msg):
    print(f"\n{SEP}\n  {msg}\n{SEP}")

def fail(msg):
    print(f"\n[FAIL] {msg}")
    mt5.shutdown()
    sys.exit(1)


# ── STEP 1 — Connect ─────────────────────────────────
banner("STEP 1: Connecting to MT5")
mt5.shutdown()          # clear any stale session
time.sleep(1)

ok = mt5.initialize(
    path=MT5_PATH,
    login=LOGIN,
    password=PASSWORD,
    server=SERVER,
    timeout=20000,
)

if not ok:
    err = mt5.last_error()
    print(f"  Error code : {err[0]}")
    print(f"  Error msg  : {err[1]}")
    if err[0] == -6:
        print("\n  FIX: Make sure MT5 is open and logged in to 25186071")
        print("       Also ensure 'Algo Trading' (green button) is ON in MT5 toolbar.")
    elif err[0] == -10014:
        print("\n  FIX: MT5 is unresponsive. Close it fully and re-open it.")
    fail("mt5.initialize() failed")

info = mt5.account_info()
if info is None:
    fail(f"account_info() is None: {mt5.last_error()}")

print(f"  [OK] Connected  : Account {info.login} @ {info.server}")
print(f"       Balance    : ${info.balance:,.2f}")
print(f"       Equity     : ${info.equity:,.2f}")


# ── STEP 2 — Select & Check Symbol ───────────────────
banner("STEP 2: Checking EURUSD symbol")

mt5.symbol_select(SYMBOL, True)
time.sleep(0.5)         # give the terminal a moment to subscribe

tick = mt5.symbol_info_tick(SYMBOL)
if tick is None or tick.bid == 0.0:
    print(f"  [WARN] {SYMBOL} tick is invalid: {mt5.last_error()}")
    print("  FIX: Open Market Watch in MT5 and make sure EURUSD shows a price.")
    fail(f"No live tick for {SYMBOL}")

print(f"  [OK] {SYMBOL} | Bid: {tick.bid:.5f} | Ask: {tick.ask:.5f}")


# ── STEP 3 — Check for Duplicate Open Positions ──────
banner("STEP 3: Checking for existing EURUSD positions")

positions = mt5.positions_get(symbol=SYMBOL)
if positions and len(positions) > 0:
    print(f"  [INFO] Found {len(positions)} existing position(s) on {SYMBOL}:")
    for p in positions:
        direction = "BUY" if p.type == mt5.ORDER_TYPE_BUY else "SELL"
        print(f"         Ticket {p.ticket} | {direction} {p.volume} lots | PnL: ${p.profit:.2f}")
    print("\n  Proceeding to place an ADDITIONAL position for test purposes...")
else:
    print(f"  [OK] No existing {SYMBOL} positions — clean slate")


# ── STEP 4 — Place BUY Trade ─────────────────────────
banner("STEP 4: Placing 0.01 LOT EURUSD BUY")

price = tick.ask
request = {
    "action":       mt5.TRADE_ACTION_DEAL,
    "symbol":       SYMBOL,
    "volume":       LOT,
    "type":         mt5.ORDER_TYPE_BUY,
    "price":        price,
    "deviation":    20,          # max slippage in points
    "magic":        999001,
    "comment":      "QuantBot-TestTrade",
    "type_time":    mt5.ORDER_TIME_GTC,
    "type_filling": mt5.ORDER_FILLING_IOC,
}

print(f"  Sending: BUY {LOT} {SYMBOL} @ {price:.5f} ...")
result = mt5.order_send(request)

if result is None:
    fail(f"order_send() returned None | error={mt5.last_error()}")

print(f"\n  Raw retcode : {result.retcode}")

if result.retcode == mt5.TRADE_RETCODE_DONE:
    print(f"\n{'='*55}")
    print(f"  [OK] TRADE EXECUTED SUCCESSFULLY!")
    print(f"{'='*55}")
    print(f"  Symbol  : {SYMBOL}")
    print(f"  Volume  : {LOT} lots")
    print(f"  Price   : {result.price:.5f}")
    print(f"  Ticket  : {result.order}")
    print(f"  Comment : {request['comment']}")
    print(f"{'='*55}")
    print("\n  >> Now check MT5 → Terminal (bottom) → Trade tab")
    print("     You should see EURUSD  Volume: 0.01  Profit: (floating)")

else:
    # Decode common error codes
    error_hints = {
        10004: "Requote — price moved, try again",
        10006: "Request rejected by broker",
        10007: "Order cancelled by trader",
        10010: "Only part of the order was filled",
        10014: "Invalid volume — try 0.1 instead of 0.01",
        10015: "Invalid price",
        10016: "Invalid stops (SL/TP)",
        10018: "Market is closed",
        10019: "Not enough money / margin",
        10024: "Too many requests — wait a moment and retry",
        10030: "Algo Trading is DISABLED — click the green 'Algo Trading' button in MT5 toolbar!",
    }
    hint = error_hints.get(result.retcode, "Unknown error")
    print(f"\n  [FAIL] Trade NOT executed")
    print(f"  Retcode : {result.retcode}")
    print(f"  Hint    : {hint}")
    print(f"  Detail  : {result.comment}")
    print(f"  Last err: {mt5.last_error()}")


# ── STEP 5 — Cleanup ─────────────────────────────────
mt5.shutdown()
print("\n[DONE] Test script finished. MT5 connection released.\n")
