import requests
import time

def check_endpoints():
    print("Getting token...")
    res = requests.post("http://127.0.0.1:5000/auth/login", json={"email": "admin@quantbot.io", "password": "quantbot2026"})
    if res.status_code != 200:
        print("Login failed:", res.text)
        return
    token = res.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    print("Checking Bot Status...")
    res = requests.get("http://127.0.0.1:5000/bot/status", headers=headers)
    print("Bot Status:", res.json())

    print("Starting Bot...")
    res = requests.post("http://127.0.0.1:5000/bot/start", headers=headers)
    print("Start Bot Response:", res.json())

    print("\nWaiting 65 seconds for sync cycle to execute trade...")
    for i in range(65, 0, -5):
        print(f"{i} seconds remaining...")
        time.sleep(5)

    print("\nChecking Live Trades...")
    for _ in range(3):
        res = requests.get("http://127.0.0.1:5000/live-trades", headers=headers)
        trades = res.json()
        if not trades:
            print("No trades found yet.")
        else:
            for t in trades:
                print(f"{t['symbol']} | {t['type']} | {t['volume']} | Profit: {t['profit']} | Time: {t['time']}")
        time.sleep(3)

if __name__ == "__main__":
    check_endpoints()
