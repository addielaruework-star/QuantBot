from app import app, db, Subscription
from sqlalchemy import inspect

with app.app_context():
    inspector = inspect(db.engine)
    tables = inspector.get_table_names()
    print(f"Tables: {tables}")
    if "subscriptions" in tables:
        columns = [c["name"] for c in inspector.get_columns("subscriptions")]
        print(f"Columns in 'subscriptions': {columns}")
    else:
        print("Table 'subscriptions' not found!")
