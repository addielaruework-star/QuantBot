from app import app, db, User, bcrypt
import uuid

def seed():
    with app.app_context():
        if not User.query.filter_by(role="admin").first():
            hashed = bcrypt.generate_password_hash("quantbot2026").decode("utf-8")
            admin  = User(
                email="admin@quantbot.io", 
                password=hashed, 
                role="admin",
                referral_code="ADMIN001",
                is_email_verified=True
            )
            db.session.add(admin)
            db.session.commit()
            print("[OK] Default admin created: admin@quantbot.io / quantbot2026")
        else:
            print("Admin already exists.")

if __name__ == "__main__":
    seed()
