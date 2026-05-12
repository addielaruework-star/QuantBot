from app import app, db

def reset():
    with app.app_context():
        print("Dropping all tables...")
        db.drop_all()
        print("Creating all tables...")
        db.create_all()
        print("Done.")

if __name__ == "__main__":
    reset()
