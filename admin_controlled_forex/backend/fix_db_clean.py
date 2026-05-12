"""
DB Cleanup Script
-----------------
Removes stale Exness accounts from the clients table.
Keeps ONLY the Vantage account (login=25186071).
Also cleans orphaned trades linked to removed accounts.
"""
import sqlite3
import os

DB_PATH = os.path.join(os.path.dirname(__file__), "instance", "quantbot.db")
KEEP_LOGIN = "25186071"

print(f"Database: {DB_PATH}")
if not os.path.exists(DB_PATH):
    print("ERROR: DB not found!")
    exit(1)

conn = sqlite3.connect(DB_PATH)
cur  = conn.cursor()

# ── Show current state ─────────────────────────────────────────────────────────
print("\n=== BEFORE CLEANUP ===")
cur.execute("SELECT id, login, server, status, user_id FROM clients")
rows = cur.fetchall()
for r in rows:
    print(f"  id={r[0]} | login={r[1]} | server={r[2]} | status={r[3]} | user_id={r[4]}")
print(f"  Total clients: {len(rows)}")

# ── Step 1: Get IDs of accounts being removed (for cascading cleanup) ──────────
cur.execute("SELECT id FROM clients WHERE login != ?", (KEEP_LOGIN,))
bad_ids = [r[0] for r in cur.fetchall()]
print(f"\n[PLAN] Will remove client IDs: {bad_ids}")

if not bad_ids:
    print("[OK] No stale accounts found — nothing to clean.")
else:
    # ── Step 2: Remove orphaned profit_history rows ────────────────────────────
    if bad_ids:
        placeholders = ",".join("?" * len(bad_ids))
        cur.execute(f"DELETE FROM profit_history WHERE account_id IN ({placeholders})", bad_ids)
        print(f"[OK] Deleted {cur.rowcount} profit_history rows")

    # ── Step 3: Remove orphaned trades for these accounts ─────────────────────
    cur.execute(f"DELETE FROM trades WHERE client_id IN ({placeholders})", bad_ids)
    print(f"[OK] Deleted {cur.rowcount} orphaned trade rows")

    # ── Step 4: Remove the stale client accounts ───────────────────────────────
    cur.execute("DELETE FROM clients WHERE login != ?", (KEEP_LOGIN,))
    print(f"[OK] Deleted {cur.rowcount} stale client(s)")

conn.commit()

# ── Show state after cleanup ───────────────────────────────────────────────────
print("\n=== AFTER CLEANUP ===")
cur.execute("SELECT id, login, server, status, user_id FROM clients")
rows = cur.fetchall()
if rows:
    for r in rows:
        print(f"  id={r[0]} | login={r[1]} | server={r[2]} | status={r[3]} | user_id={r[4]}")
else:
    print("  (no clients in DB)")

cur.execute("SELECT COUNT(*) FROM trades")
print(f"\n  Trades in DB : {cur.fetchone()[0]}")

cur.execute("SELECT id, email, role FROM users")
print("\n=== USERS ===")
for r in cur.fetchall():
    print(f"  id={r[0]} | {r[1]} | role={r[2]}")

conn.close()
print("\n[DONE] Database is clean. Restart the backend now.")
