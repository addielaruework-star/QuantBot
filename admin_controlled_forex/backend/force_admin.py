from app import app, db, User

with app.app_context():
    # List of common emails used during testing
    emails = ["admin@quantbot.io", "test@test.com", "admin@admin.com"]
    
    for email in emails:
        user = User.query.filter_by(email=email).first()
        if user:
            print(f"Updating {email} to admin...")
            user.role = "admin"
            db.session.commit()
            print(f"Success: {email} is now an admin.")
        else:
            print(f"User {email} not found.")

    print("\n--- Current Users ---")
    users = User.query.all()
    for u in users:
        print(f"ID: {u.id} | Email: {u.email} | Role: {u.role}")
