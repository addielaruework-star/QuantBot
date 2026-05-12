
from app import app, db, Client

def cleanup():
    with app.app_context():
        print("Starting cleanup for '1 User -> 1 MT5 Account' rule...")
        # Get all users who have clients
        users_with_clients = db.session.query(Client.user_id).distinct().all()
        
        deleted_count = 0
        
        for (u_id,) in users_with_clients:
            # Get all accounts for this user, ordered by latest first
            user_accounts = Client.query.filter_by(user_id=u_id).order_by(Client.created_at.desc()).all()
            
            if len(user_accounts) > 1:
                # Keep the first one (latest), delete the rest
                to_delete = user_accounts[1:]
                for acc in to_delete:
                    print(f"Deleting extra account for User {u_id}: Login {acc.login} (ID: {acc.id})")
                    db.session.delete(acc)
                    deleted_count += 1
        
        db.session.commit()
        print(f"Cleanup complete. Removed {deleted_count} extra accounts.")

if __name__ == "__main__":
    cleanup()
