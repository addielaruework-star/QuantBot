
from app import app, db, Client

def force_cleanup():
    with app.app_context():
        print("--- DATABASE INTEGRITY CHECK ---")
        # Get all client records
        all_clients = Client.query.all()
        user_map = {}
        
        to_delete = []
        
        for client in all_clients:
            if client.user_id in user_map:
                print(f"DUPLICATE DETECTED: User {client.user_id} has multiple accounts. Marking ID {client.id} for deletion.")
                to_delete.append(client)
            else:
                user_map[client.user_id] = client.id
                
        for client in to_delete:
            db.session.delete(client)
            
        db.session.commit()
        print(f"Cleanup finished. Removed {len(to_delete)} duplicate accounts.")
        print("--- INTEGRITY CHECK COMPLETE ---")

if __name__ == "__main__":
    force_cleanup()
