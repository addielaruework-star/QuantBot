import sys
import os
from datetime import datetime, timezone

# Add current directory to path so we can import app
sys.path.append(os.getcwd())

from app import app, db
from app import User, Trade, ProfitHistory, Client, Subscription

def cleanup():
    with app.app_context():
        print("Starting Production Database Cleanup...")
        
        try:
            # 1. Delete all trades
            trade_count = Trade.query.delete()
            print(f"Deleted {trade_count} trades.")

            # 2. Delete all profit history
            history_count = ProfitHistory.query.delete()
            print(f"Deleted {history_count} profit history records.")

            # 3. Delete all MT5 accounts (Clients)
            client_count = Client.query.delete()
            print(f"Deleted {client_count} MT5 accounts.")

            # 4. Delete all subscriptions
            sub_count = Subscription.query.delete()
            print(f"Deleted {sub_count} subscriptions.")

            # 5. Delete all fake users (keep admin)
            user_count = User.query.filter(User.role != "admin").delete()
            print(f"Deleted {user_count} fake users.")

            db.session.commit()
            print("\nDatabase cleaned successfully!")
            
            # 6. Verification
            admins = User.query.filter_by(role="admin").all()
            print(f"\nVerification:")
            print(f"   - Admin count: {len(admins)}")
            for a in admins:
                print(f"   - Admin Email: {a.email}")
            
            remaining_users = User.query.filter(User.role != "admin").count()
            if remaining_users == 0:
                print("   - Non-admin users: 0 (Success)")
            else:
                print(f"   - Non-admin users: {remaining_users} (Warning: Still exist)")

        except Exception as e:
            db.session.rollback()
            print(f"\nError during cleanup: {str(e)}")

if __name__ == "__main__":
    cleanup()
