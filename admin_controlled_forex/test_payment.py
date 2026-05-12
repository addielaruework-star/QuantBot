import requests
import json
import time

base_url = "http://127.0.0.1:5000"
email = f"test_{int(time.time())}@example.com"
password = "password123"

# 1. Register
requests.post(f"{base_url}/auth/register", json={"email": email, "password": password})

# 2. Login
login_res = requests.post(f"{base_url}/auth/login", json={"email": email, "password": password})
token = login_res.json().get("access_token")

# 3. Create Order
headers = {"Authorization": f"Bearer {token}", "Content-Type": "application/json"}
order_res = requests.post(f"{base_url}/payment/create-order", json={"plan": "forex"}, headers=headers)

print(f"TOKEN: {'not null' if token else 'null'}")
print(f"STATUS: {order_res.status_code}")
print(f"RESPONSE: {json.dumps(order_res.json())}")
