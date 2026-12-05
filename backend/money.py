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
    if value <= 0:
        raise MoneyError("Amount must be greater than zero.")
    if value > Decimal("1000000000"):
        raise MoneyError("That amount is too large.")
    return to_wei(value)


def format_hbar(wei: Union[int, str]) -> str:
    value = (Decimal(int(wei)) / WEI).quantize(Decimal("0.01"), rounding=ROUND_DOWN)
    return f"{value:.2f}"
