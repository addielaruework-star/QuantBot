from app import app, db, User

def list_users():
    with app.app_context():
        users = User.query.all()
        print(f"Total Users in DB: {len(users)}")
        for u in users:
            print(f"ID: {u.id} | Email: {u.email} | Role: {u.role}")

if __name__ == "__main__":
    list_users()
