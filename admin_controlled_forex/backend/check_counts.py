from app import app, db, User, Trade, Client, Subscription, ProfitHistory

def check():
    with app.app_context():
        print(f"Users: {User.query.count()}")
        print(f"Trades: {Trade.query.count()}")
        print(f"Clients: {Client.query.count()}")
        print(f"Subs: {Subscription.query.count()}")
        print(f"History: {ProfitHistory.query.count()}")
        
        users = User.query.all()
        for u in users:
            print(f"User: {u.email} | Role: {u.role}")

if __name__ == "__main__":
    check()
