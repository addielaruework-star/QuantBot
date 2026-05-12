import sqlite3
import os

db_path = r'c:\Users\ADMIN\OneDrive\Desktop\admin_controlled_forex\backend\instance\quantbot.db'

if os.path.exists(db_path):
    conn = sqlite3.connect(db_path)
    cursor = conn.cursor()
    try:
        cursor.execute("ALTER TABLE subscriptions ADD COLUMN amount REAL")
        print("Successfully added 'amount' column to 'subscriptions' table.")
    except sqlite3.OperationalError as e:
        if "duplicate column name" in str(e):
            print("Column 'amount' already exists.")
        else:
            print(f"Error: {e}")
    conn.commit()
    conn.close()
else:
    print(f"Database not found at {db_path}")
