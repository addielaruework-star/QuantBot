import time
import MetaTrader5 as mt5

def check_live_trade():
    print("Initializing MT5...")
    if not mt5.initialize():
        print("[ERROR] MT5 Initialize failed")
        return
        
    print("[OK] MT5 Connected")
    
    print("\n--- CHECKING TRADES ---")
    
    positions = mt5.positions_get()
    if positions is None or len(positions) == 0:
        print("No open trades found. Please ensure the bot is running and Algo Trading is GREEN in MT5.")
        return
        
    print(f"Found {len(positions)} open trade(s). Watching profit for 10 seconds...")
    
    for i in range(5):
        positions = mt5.positions_get()
        for p in positions:
            print(f"[{time.strftime('%H:%M:%S')}] {p.symbol} | {p.volume} Lots | Profit: {p.profit} | Price: {p.price_current}")
        time.sleep(2.5)
        
    print("\n✅ Verification complete.")
    mt5.shutdown()

if __name__ == "__main__":
    check_live_trade()
