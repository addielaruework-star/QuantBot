
from app import app, db, Client

def check_db():
    with app.app_context():
        clients = Client.query.all()
        print(f"Total Clients in DB: {len(clients)}")
        for c in clients:
            print(f"ID: {c.id} | Login: {c.login} | UserID: {c.user_id} | Status: {c.status}")

if __name__ == "__main__":
    check_db()
