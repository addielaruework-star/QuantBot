from app import app, db, User, Subscription
from datetime import datetime, timezone, timedelta
from flask_bcrypt import Bcrypt

with app.app_context():
    db.create_all()
    bcrypt = Bcrypt(app)
    # check if user exists
    user = User.query.filter_by(email="test@test.com").first()
    if not user:
        hashed = bcrypt.generate_password_hash("password123").decode("utf-8")
        user = User(email="test@test.com", password=hashed, role="user", referral_code="TESTREF123", is_email_verified=True)
        db.session.add(user)
        db.session.commit()
    
    # give subscription
    sub = Subscription.query.filter_by(user_id=user.id).first()
    if not sub:
        sub = Subscription(
            user_id=user.id,
            plan="forex",
            status="active",
            start_date=datetime.now(timezone.utc),
            end_date=datetime.now(timezone.utc) + timedelta(days=30),
            payment_id="pay_test123"
        )
        db.session.add(sub)
        db.session.commit()
    print("Test user created!")
