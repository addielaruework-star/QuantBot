from app import app, db, seed_admin

with app.app_context():
    print("Recreating database schema...")
    db.create_all()
    print("Seeding admin account...")
    seed_admin()
    print("Database is now clean and ready.")
