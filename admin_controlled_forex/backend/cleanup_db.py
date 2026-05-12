from app import app, db, User, Trade, ProfitHistory, Client, Subscription

def clean_database():
    with app.app_context():
        print("Starting database cleanup...")
        
        try:
            # 1. Delete all trades
            num_trades = Trade.query.delete()
            print(f"Deleted {num_trades} trades.")
            
            # 2. Delete profit history
            num_profit = ProfitHistory.query.delete()
            print(f"Deleted {num_profit} profit history records.")
            
            # 3. Delete all client accounts (MT5 accounts)
            num_clients = Client.query.delete()
            print(f"Deleted {num_clients} client accounts.")
            
            # 4. Delete all subscriptions
            num_subs = Subscription.query.delete()
            print(f"Deleted {num_subs} subscriptions.")
            
            # 5. Delete fake users (keep admin)
            num_users = User.query.filter(User.role != "admin").delete()
            print(f"Deleted {num_users} non-admin users.")
            
            db.session.commit()
            print("Database cleaned successfully.")

        except Exception as e:
            print(f"Error during cleanup: {e}")
            db.session.rollback()

        # Verification
        print("\n--- Verification ---")
        admins = User.query.all()
        print(f"Remaining Users: {len(admins)}")
        for a in admins:
            print(f" - ID: {a.id} | Email: {a.email} | Role: {a.role}")
        
        print(f"Remaining Clients: {Client.query.count()}")
        print(f"Remaining Trades: {Trade.query.count()}")
        print(f"Remaining Profit History: {ProfitHistory.query.count()}")

if __name__ == "__main__":
    clean_database()
