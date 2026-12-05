"""Uniswap Trading API client.

Hedera is not a Trading API network. Quotes are for an Ethereum-compatible
route (Sepolia by default): the buyer swaps into a supported token, then funds
the escrow deployed on that same network. A purchase keeps one settlement network.
"""

import os
from typing import Optional

import httpx

from config import get_settings

QUOTE_URL = "https://trade-api.gateway.uniswap.org/v1/quote"
SWAP_URL = "https://trade-api.gateway.uniswap.org/v1/swap"
APPROVAL_URL = "https://trade-api.gateway.uniswap.org/v1/check_approval"

# Rough ETH/USDC rate used only when no API key is configured. Not a route.
INDICATIVE_USDC_PER_ETH = 3500


async def get_swap_quote(payload: dict) -> dict:
    settings = get_settings()
    api_key = settings.uniswap_api_key or os.environ.get("UNISWAP_API_KEY", "")
    if not api_key:
        return _indicative(payload)

    async with httpx.AsyncClient(timeout=20) as client:
        response = await client.post(
            QUOTE_URL,
            headers={
                "x-api-key": api_key,
                "Content-Type": "application/json",
                "Accept": "application/json",
            },
            json=payload,
        )
        response.raise_for_status()
        body = response.json()
    body["source"] = "uniswap"
    body["executable"] = True
    return body


async def check_approval(payload: dict) -> dict:
    settings = get_settings()
    if not settings.uniswap_api_key:
        return {
            "source": "unconfigured",
            "approval": None,
            "cancel": None,
            "summary": "Add UNISWAP_API_KEY to check the Permit2 allowance.",
        }
    async with httpx.AsyncClient(timeout=20) as client:
        response = await client.post(
            APPROVAL_URL,
            headers={"x-api-key": settings.uniswap_api_key, "Content-Type": "application/json"},
            json=payload,
        )
        response.raise_for_status()
        body = response.json()
    body["source"] = "uniswap"
    return body


async def build_swap(payload: dict) -> dict:
    settings = get_settings()
    if not settings.uniswap_api_key:
        raise RuntimeError("A Uniswap API key is required to build a swap transaction.")
    async with httpx.AsyncClient(timeout=20) as client:
        response = await client.post(
            SWAP_URL,
            headers={"x-api-key": settings.uniswap_api_key, "Content-Type": "application/json"},
            json=payload,
        )
        response.raise_for_status()
        body = response.json()
    swap = body.get("swap") or body
    data = (swap or {}).get("data") if isinstance(swap, dict) else None
    if not data or data in {"0x", ""}:
        raise RuntimeError("Uniswap returned a swap without transaction data.")
    body["source"] = "uniswap"
    return body


def assess_quote(quote: dict, *, slippage: float, max_slippage: float = 1.0) -> dict:
    output = _output_amount(quote)
    executable = bool(quote.get("executable"))
    within_slippage = slippage <= max_slippage
    if quote.get("source") == "indicative":
        summary = (
            "This is a local estimate, not a Uniswap route. "
            "Add an API key before anyone is asked to sign."
        )
    elif not within_slippage:
        summary = f"Slippage of {slippage}% is above the {max_slippage}% limit the agent will approve."
    elif output is None:
        summary = "The route returned no readable output amount."
    else:
        summary = "The route is inside the slippage limit. The wallet still has to sign before anything is broadcast."
    return {
        "worthwhile": executable and within_slippage and output is not None,
        "executable": executable,
        "outputAmount": output,
        "slippage": slippage,
        "maxSlippage": max_slippage,
        "summary": summary,
    }


def _indicative(payload: dict) -> dict:
    amount = int(payload.get("amount") or 0)
    usdc = amount * INDICATIVE_USDC_PER_ETH // 10**12
    return {
        "source": "indicative",
        "executable": False,
        "routing": "INDICATIVE",
        "permitData": None,
        "reason": "No UNISWAP_API_KEY is configured. Nothing here can be signed or broadcast.",
        "quote": {
            "input": {"amount": str(amount), "token": payload.get("tokenIn")},
            "output": {"amount": str(usdc), "token": payload.get("tokenOut"), "decimals": 6},
            "chainId": payload.get("tokenInChainId"),
        },
    }


def _output_amount(quote: dict) -> Optional[str]:
    candidates = []
    body = quote.get("quote") if isinstance(quote.get("quote"), dict) else quote
    if isinstance(body, dict):
        output = body.get("output")
        if isinstance(output, dict) and output.get("amount") is not None:
            candidates.append(output.get("amount"))
        for key in ("amountOut", "outputAmount", "quote"):
            if body.get(key) and not isinstance(body.get(key), dict):
                candidates.append(body.get(key))
    return str(candidates[0]) if candidates else None
