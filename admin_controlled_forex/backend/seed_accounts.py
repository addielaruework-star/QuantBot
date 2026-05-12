"""
Seed correct Vantage MT5 accounts into the database.

Account mapping:
  25186071  (&r1rFz9x)  → missworld@gmail.com  (user_id=3)
  25186172  (%esK$hY9)  → alice@gmail.com       (user_id=2)
"""
import sqlite3
import os

DB_PATH = os.path.join(os.path.dirname(__file__), "instance", "quantbot.db")

ACCOUNTS = [
    {
        "user_id":  3,
        "login":    25186071,
        "password": "&r1rFz9x",
        "server":   "VantageInternational-Demo",
        "label":    "missworld@gmail.com",
    },
    {
        "user_id":  2,
        "login":    25186172,
        "password": "%esK$hY9",
        "server":   "VantageInternational-Demo",
        "label":    "alice@gmail.com",
    },
]

print(f"Database: {DB_PATH}")
if not os.path.exists(DB_PATH):
    print("ERROR: DB not found!")
    exit(1)

conn = sqlite3.connect(DB_PATH)
cur  = conn.cursor()

# Check current state
cur.execute("SELECT id, login, server, user_id FROM clients")
existing = cur.fetchall()
print(f"\nExisting clients: {len(existing)}")
for r in existing:
    print(f"  id={r[0]} | login={r[1]} | server={r[2]} | user_id={r[3]}")

# Get column names to build correct INSERT
cur.execute("PRAGMA table_info(clients)")
cols = [c[1] for c in cur.fetchall()]
print(f"\nClients table columns: {cols}")

# Insert each account (skip if login already exists for that user)
inserted = 0
for acc in ACCOUNTS:
    # Check if already exists
    cur.execute(
        "SELECT id FROM clients WHERE user_id=? AND login=?",
        (acc["user_id"], str(acc["login"]))
    )
    if cur.fetchone():
        print(f"[SKIP] login={acc['login']} already exists for user_id={acc['user_id']}")
        continue

    # Build INSERT based on actual columns present
    if "name" in cols:
        cur.execute(
            """INSERT INTO clients (user_id, login, password, server, status, name)
               VALUES (?, ?, ?, ?, 'pending', ?)""",
            (acc["user_id"], str(acc["login"]), acc["password"], acc["server"], acc["label"])
        )
    else:
        cur.execute(
            """INSERT INTO clients (user_id, login, password, server, status)
               VALUES (?, ?, ?, ?, 'pending')""",
            (acc["user_id"], str(acc["login"]), acc["password"], acc["server"])
        )
    print(f"[OK] Inserted login={acc['login']} for {acc['label']} (user_id={acc['user_id']})")
    inserted += 1

conn.commit()

# Show final state
print("\n=== FINAL DB STATE ===")
cur.execute("SELECT id, login, server, status, user_id FROM clients")
for r in cur.fetchall():
    print(f"  id={r[0]} | login={r[1]} | server={r[2]} | status={r[3]} | user_id={r[4]}")

conn.close()
print(f"\n[DONE] Inserted {inserted} account(s). Restart backend to begin syncing.")
