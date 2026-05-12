from dataclasses import dataclass
from enum import Enum
from datetime import datetime

class Bias(Enum):
    BUY = "buy"
    SELL = "sell"
    NONE = "none"

class Result(Enum):
    PASS = "pass"
    FAIL = "fail"

@dataclass
class FilterResult:
    name: str
    result: Result
    message: str

@dataclass
class TradeSetup:
    is_valid: bool
    bias: Bias
    entry: float = None
    stop_loss: float = None
    take_profit: float = None
    filters: list = None

@dataclass
class MarketInputs:
    price: float
    ema7: float
    ema21: float
    atr: float
    atr_avg: float
    hour: int  # current hour (for session filter)


class XAUUSDStrategy:

    def __init__(self, inputs: MarketInputs):
        self.i = inputs
        self.filters = []

    def evaluate(self) -> TradeSetup:
        bias = self.trend_filter()

        if bias == Bias.NONE:
            return self.reject("Trend not valid")

        if not self.atr_filter():
            return self.reject("Low volatility")

        if not self.session_filter():
            return self.reject("Wrong session")

        # simplified pullback check
        if not self.pullback_filter():
            return self.reject("No pullback")

        # simplified rejection logic
        if not self.rejection_filter():
            return self.reject("No rejection")

        # RR logic
        sl = self.i.price - (1.5 * self.i.atr) if bias == Bias.BUY else self.i.price + (1.5 * self.i.atr)
        tp = self.i.price + (2 * self.i.atr) if bias == Bias.BUY else self.i.price - (2 * self.i.atr)

        return TradeSetup(
            is_valid=True,
            bias=bias,
            entry=self.i.price,
            stop_loss=sl,
            take_profit=tp,
            filters=self.filters
        )

    def reject(self, msg):
        self.filters.append(FilterResult("Final", Result.FAIL, msg))
        return TradeSetup(False, Bias.NONE, filters=self.filters)

    # ---------------- FILTERS ---------------- #

    def trend_filter(self):
        if self.i.price > self.i.ema7 > self.i.ema21:
            self.filters.append(FilterResult("Trend", Result.PASS, "Buy trend"))
            return Bias.BUY
        elif self.i.price < self.i.ema7 < self.i.ema21:
            self.filters.append(FilterResult("Trend", Result.PASS, "Sell trend"))
            return Bias.SELL

        self.filters.append(FilterResult("Trend", Result.FAIL, "No clear trend"))
        return Bias.NONE

    def atr_filter(self):
        if self.i.atr > self.i.atr_avg:
            self.filters.append(FilterResult("ATR", Result.PASS, "Volatility OK"))
            return True

        self.filters.append(FilterResult("ATR", Result.FAIL, "Low ATR"))
        return False

    def session_filter(self):
        # London (7–11) & NY (13–17)
        if 7 <= self.i.hour <= 11 or 13 <= self.i.hour <= 17:
            self.filters.append(FilterResult("Session", Result.PASS, "Valid session"))
            return True

        self.filters.append(FilterResult("Session", Result.FAIL, "Outside session"))
        return False

    def pullback_filter(self):
        # price near EMA7
        if abs(self.i.price - self.i.ema7) < (self.i.atr * 0.5):
            self.filters.append(FilterResult("Pullback", Result.PASS, "Valid pullback"))
            return True

        self.filters.append(FilterResult("Pullback", Result.FAIL, "No pullback"))
        return False

    def rejection_filter(self):
        # simplified placeholder (replace later if needed)
        self.filters.append(FilterResult("Rejection", Result.PASS, "Basic confirmation"))
        return True
