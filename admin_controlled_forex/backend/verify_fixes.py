import requests, json

BASE = 'http://127.0.0.1:5000'
r = requests.post(f'{BASE}/auth/login', json={'email': 'admin@quantbot.io', 'password': 'quantbot2026'})
token = r.json()['access_token']
H = {'Authorization': f'Bearer {token}'}

def dash_stats(label):
    d = requests.get(f'{BASE}/admin/dashboard', headers=H).json()
    s = d.get('stats', {})
    print(f"\n[{label}]")
    print(f"  Stats: total={s.get('total_clients')} active={s.get('active_clients')} paused={s.get('paused_clients')}")
    for c in d.get('clients', []):
        print(f"    Client {c['login']}: paused={c['paused']}, status={c['status']}")

def sub_list(label):
    subs = requests.get(f'{BASE}/payment/subscriptions', headers=H).json().get('subscriptions', [])
    print(f"\n  Subscriptions ({label}):")
    for s in subs:
        print(f"    id={s['id']} plan={s['plan']} status={s['status']} user_id={s['user_id']}")
    return subs

print("=" * 55)
print("CANCEL BUTTON FIX - END-TO-END VERIFICATION")
print("=" * 55)

# ── Initial state ──────────────────────────────────────────
dash_stats("INITIAL STATE")
subs = sub_list("initial")

active_sub = next((s for s in subs if s['status'] == 'active'), None)
if not active_sub:
    print("\nNo active subscription found — cannot test cancel. All done.")
else:
    sub_id = active_sub['id']
    user_id = active_sub['user_id']
    print(f"\nTesting cancel on sub_id={sub_id} (user_id={user_id})")

    # ── Test CANCEL (POST now, not DELETE) ─────────────────
    resp = requests.post(f'{BASE}/admin/cancel-sub/{sub_id}', headers=H)
    print(f"\n  POST /admin/cancel-sub/{sub_id} -> {resp.status_code}: {resp.json()}")

    dash_stats("AFTER CANCEL")
    sub_list("after cancel")

    # ── Check User plan_status ─────────────────────────────
    users = requests.get(f'{BASE}/admin/users', headers=H).json().get('users', [])
    target = next((u for u in users if u['id'] == user_id), None)
    if target:
        print(f"\n  User {target['email']}: plan={target.get('plan')!r} plan_status={target.get('plan_status')!r}")

    # ── Reactivate (restore for next test) ─────────────────
    print(f"\nReactivating sub_id={sub_id} for 30 days...")
    resp2 = requests.post(f'{BASE}/payment/subscriptions/{sub_id}/activate', json={'days': 30}, headers=H)
    print(f"  Reactivate -> {resp2.status_code}: {resp2.json().get('message','')}")

    dash_stats("AFTER REACTIVATE")
    sub_list("after reactivate")

print("\n" + "=" * 55)
print("VERIFICATION COMPLETE")
print("=" * 55)
