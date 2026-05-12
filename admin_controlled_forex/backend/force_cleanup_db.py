import sqlite3

def clean_db():
    conn = sqlite3.connect('instance/quantbot.db')
    cursor = conn.cursor()
    cursor.execute("DELETE FROM clients WHERE login = '25186172'")
    conn.commit()
    print("Deleted 25186172 from clients.")
    
    cursor.execute("SELECT login FROM clients")
    print("Remaining clients:", cursor.fetchall())
    
    conn.close()

if __name__ == "__main__":
    clean_db()
