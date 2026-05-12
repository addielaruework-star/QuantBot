from app import app, update_account_stats
with app.app_context():
    print("Triggering manual update...")
    update_account_stats()
    print("Manual update complete.")
