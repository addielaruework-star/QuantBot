"""Quick test for the new Vantage credentials."""
import MetaTrader5 as mt5
import sys, time

MT5_PATH = r"C:\Program Files\MetaTrader 5\terminal64.exe"
LOGIN    = 25186172
PASSWORD = "%esK$hY9"
SERVER   = "VantageInternational-Demo"

print(f"Testing login={LOGIN} server={SERVER}...")
mt5.shutdown(); time.sleep(1)

ok = mt5.initialize(path=MT5_PATH, login=LOGIN, password=PASSWORD, server=SERVER, timeout=15000)
if not ok:
    print(f"[FAIL] {mt5.last_error()}")
    sys.exit(1)

info = mt5.account_info()
if info:
    print(f"[OK] CONNECTED: {info.login} | Balance: ${info.balance:,.2f} | Server: {info.server}")
else:
    print(f"[WARN] Connected but no account_info: {mt5.last_error()}")

mt5.shutdown()
