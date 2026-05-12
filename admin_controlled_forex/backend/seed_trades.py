from app import app, db, Trade, User, Client
from datetime import datetime, timedelta

def seed_test_trades():
    with app.app_context():
        # Get the first non-admin user
        user = User.query.filter_by(role="user").first()
        if not user:
            print("No user found. Please register a user first.")
            return
        
        # Ensure they have a client account
        client = Client.query.filter_by(user_id=user.id).first()
        if not client:
            client = Client(
                user_id=user.id,
                login="59725494",
                password="password123",
                server="Broker-Server",
                status="connected",
                balance=10000,
                equity=10000
            )
            db.session.add(client)
            db.session.commit()
            print(f"Created test client for user {user.email}")

        # Add test trades
        trades_data = [
            {"symbol": "XAUUSD", "profit": 250.0,  "volume": 0.1, "type": "buy"},
            {"symbol": "EURUSD", "profit": -45.5,  "volume": 0.05, "type": "sell"},
            {"symbol": "XAUUSD", "profit": 120.0,  "volume": 0.1, "type": "buy"},
            {"symbol": "GBPUSD", "profit": 85.2,   "volume": 0.02, "type": "buy"},
        ]

        for t in trades_data:
            trade = Trade(
                user_id=user.id,
                client_id=client.id,
                mt5_login=client.login,
                symbol=t["symbol"],
                pnl=t["profit"],
                volume=t["volume"],
                trade_type=t["type"],
                open_time=datetime.utcnow() - timedelta(hours=1),
                close_time=datetime.utcnow()
            )
            db.session.add(trade)
        
        db.session.commit()
        print(f"SUCCESS: Seeded {len(trades_data)} trades for user {user.email}")

if __name__ == "__main__":
    seed_test_trades()
