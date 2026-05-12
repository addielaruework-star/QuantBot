from app import app, db, User
from flask_bcrypt import Bcrypt
import uuid

bcrypt = Bcrypt(app)

with app.app_context():
    email = "admin@quantbot.io"
    password = "quantbot2026"
    
    user = User.query.filter_by(email=email).first()
    if not user:
        print(f"Creating admin user {email}...")
        user = User(
            email=email,
            password=bcrypt.generate_password_hash(password).decode("utf-8"),
            role="admin",
            referral_code=str(uuid.uuid4())[:8].upper()
        )
        db.session.add(user)
        db.session.commit()
        print("Success: Admin user created.")
    else:
        print(f"User {email} already exists. Updating credentials and role...")
        user.password = bcrypt.generate_password_hash(password).decode("utf-8")
        user.role = "admin"
        db.session.commit()
        print("Success: Credentials and role updated.")

    print("\n--- Current Admin Users ---")
    admins = User.query.filter_by(role="admin").all()
    for a in admins:
        print(f"Email: {a.email}")
