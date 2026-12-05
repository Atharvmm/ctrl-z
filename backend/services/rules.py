def check_refund_eligibility(status: str, deadline: int, current: int) -> tuple[bool, str]:
    if status not in {"funded", "disputed"}:
        return False, "This payment is not held in protection."
    if current <= deadline:
        return False, "The delivery deadline has not passed."
    return True, "The deadline passed and delivery was not confirmed."


def remaining_value(price_wei: int, issued_at: int, expires_at: int, current: int) -> int:
    total = expires_at - issued_at
    left = expires_at - current
    if total <= 0 or left <= 0 or price_wei <= 0:
        return 0
    if left >= total:
        return price_wei
    return price_wei * left // total


def split_fee(price_wei: int, fee_bps: int) -> tuple[int, int]:
    fee = price_wei * fee_bps // 10_000
    return price_wei - fee, fee
