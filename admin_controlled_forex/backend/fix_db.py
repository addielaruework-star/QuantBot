import os
from app import db, app

def fix_schema():
    db_path = "instance/quantbot.db"
    if os.path.exists(db_path):
        print(f"Deleting old database at {db_path} to refresh schema...")
        os.remove(db_path)
    
    with app.app_context():
        print("Creating all tables with updated schema...")
        db.create_all()
        print("Schema fixed successfully!")

if __name__ == "__main__":
    fix_schema()
