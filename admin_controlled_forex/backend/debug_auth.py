import requests

BASE_URL = "http://127.0.0.1:5000"

def test_admin_flow():
    print("--- TESTING ADMIN FLOW ---")
    # 1. Login as Admin
    login_res = requests.post(f"{BASE_URL}/auth/login", json={
        "email": "admin@quantbot.io",
        "password": "quantbot2026"
    })
    if login_res.status_code != 200:
        print(f"FAILED: Login failed with {login_res.status_code}")
        print(login_res.json())
        return
    
    data = login_res.json()
    token = data["access_token"]
    refresh_token = data["refresh_token"]
    print(f"SUCCESS: Logged in as Admin. Role: {data['user']['role']}")

    # 2. Test Admin Route
    headers = {"Authorization": f"Bearer {token}"}
    admin_res = requests.get(f"{BASE_URL}/admin/revenue", headers=headers)
    print(f"ADMIN ROUTE STATUS: {admin_res.status_code}")
    if admin_res.status_code != 200:
        print(f"FAILED: Admin access denied even with valid token: {admin_res.json()}")
    
    # 3. Test Refresh
    print("\n--- TESTING TOKEN REFRESH ---")
    refresh_headers = {"Authorization": f"Bearer {refresh_token}"}
    refresh_res = requests.post(f"{BASE_URL}/auth/refresh", headers=refresh_headers)
    if refresh_res.status_code != 200:
        print(f"FAILED: Refresh failed with {refresh_res.status_code}")
        print(refresh_res.json())
        return
    
    new_token = refresh_res.json()["access_token"]
    print("SUCCESS: Got new access token via refresh.")

    # 4. Test Admin Route with NEW token
    new_headers = {"Authorization": f"Bearer {new_token}"}
    admin_res_v2 = requests.get(f"{BASE_URL}/admin/revenue", headers=new_headers)
    print(f"ADMIN ROUTE STATUS (NEW TOKEN): {admin_res_v2.status_code}")
    if admin_res_v2.status_code != 200:
        print(f"FAILED: Admin access denied after refresh! Error: {admin_res_v2.json()}")
    else:
        print("SUCCESS: Admin access maintained after refresh!")

if __name__ == "__main__":
    try:
        test_admin_flow()
    except Exception as e:
        print(f"CONNECTION ERROR: {e}")
