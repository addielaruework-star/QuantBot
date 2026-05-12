"""
MT5 Connection Test Script
Run: python test_mt5.py
Expected output: [OK] MT5 CONNECTED: Account=25186071 ...
"""
import MetaTrader5 as mt5
import time
import sys

MT5_PATH = r"C:\Program Files\MetaTrader 5\terminal64.exe"
LOGIN    = 25186071
PASSWORD = "&r1rFz9x"
SERVER   = "VantageInternational-Demo"

print("=" * 50)
print("  MT5 CONNECTION TEST")
print("=" * 50)

# Step 1: Shutdown any stale session
print("\n[1] Shutting down any existing MT5 session...")
mt5.shutdown()
time.sleep(2)

# Step 2: Initialize with credentials in ONE call
print(f"[2] Connecting to MT5...")
print(f"    Login  : {LOGIN}")
print(f"    Server : {SERVER}")
print(f"    Path   : {MT5_PATH}")
print("    (Please wait up to 15 seconds for MT5 to start...)")

ok = mt5.initialize(
    path=MT5_PATH,
    login=LOGIN,
    password=PASSWORD,
    server=SERVER,
    timeout=15000,  # 15 seconds timeout
)

if not ok:
    err = mt5.last_error()
    print(f"\n[FAIL] mt5.initialize() failed")
    print(f"   Error code : {err[0]}")
    print(f"   Error msg  : {err[1]}")
    print("\n--- TROUBLESHOOTING ---")
    if err[0] == -6:
        print("  Error -6 = Authorization failed")
        print("  > Make sure MT5 is installed at:", MT5_PATH)
        print("  > Verify credentials are correct")
        print("  > Check if MT5 is already open with a DIFFERENT account")
        print("  > Close MT5 completely and try again")
    elif err[0] == -10014:
        print("  Error -10014 = IPC connection failed")
        print("  > MT5 terminal is open but not responding")
        print("  > Close MT5 completely and try again")
    mt5.shutdown()
    sys.exit(1)

# Step 3: Verify account loaded
print("\n[3] Verifying account info...")
info = mt5.account_info()
if info is None:
    print(f"[FAIL] account_info() returned None: {mt5.last_error()}")
    mt5.shutdown()
    sys.exit(1)

print(f"\n{'='*50}")
print(f"  [OK] MT5 CONNECTED SUCCESSFULLY!")
print(f"{'='*50}")
print(f"  Account : {info.login}")
print(f"  Server  : {info.server}")
print(f"  Balance : ${info.balance:,.2f}")
print(f"  Equity  : ${info.equity:,.2f}")
print(f"  Leverage: 1:{info.leverage}")
print(f"  Currency: {info.currency}")
print(f"{'='*50}")

# Step 4: Test market data
print("\n[4] Testing XAUUSD market data...")
mt5.symbol_select("XAUUSD", True)
tick = mt5.symbol_info_tick("XAUUSD")
if tick:
    print(f"  XAUUSD | Bid: {tick.bid:.2f} | Ask: {tick.ask:.2f}")
else:
    print(f"  [WARN] Could not get XAUUSD tick: {mt5.last_error()}")

# Step 5: Check open positions
positions = mt5.positions_get()
count = len(positions) if positions else 0
print(f"\n[5] Open positions: {count}")

mt5.shutdown()
print("\n[OK] Test complete. Backend is ready to use MT5.\n")
