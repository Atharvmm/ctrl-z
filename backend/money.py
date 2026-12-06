from decimal import Decimal, InvalidOperation, ROUND_DOWN
from typing import Union

WEI = Decimal(10) ** 18


class MoneyError(ValueError):
    pass


def to_wei(amount: Union[Decimal, str, int]) -> int:
    value = amount if isinstance(amount, Decimal) else Decimal(str(amount))
    return int((value * WEI).to_integral_value(rounding=ROUND_DOWN))


def parse_hbar(amount: Union[str, int, float]) -> int:
    try:
        value = Decimal(str(amount))
    except InvalidOperation as exc:
        raise MoneyError("Enter an amount in HBAR.") from exc
    if not value.is_finite() or value <= 0:
        raise MoneyError("Amount must be greater than zero.")
    if value > Decimal("1000000000"):
        raise MoneyError("That amount is too large.")
    amount_wei = to_wei(value)
    if amount_wei == 0 or Decimal(amount_wei) / WEI != value:
        raise MoneyError("Use at most 18 decimal places.")
    return amount_wei


def format_hbar(wei: Union[int, str]) -> str:
    value = (Decimal(int(wei)) / WEI).quantize(Decimal("0.01"), rounding=ROUND_DOWN)
    return f"{value:.2f}"

def exact_hbar(wei: Union[int, str]) -> str:
    value = f"{Decimal(int(wei)) / WEI:.18f}".rstrip("0").rstrip(".")
    whole, _, fraction = value.partition(".")
    return f"{whole}.{fraction.ljust(2, '0')}"
