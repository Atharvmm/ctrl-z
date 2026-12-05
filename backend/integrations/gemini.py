"""Gemini function calling. The model may request a tool; the runtime decides whether it is allowed."""

import asyncio
import logging

from config import get_settings

log = logging.getLogger("reclaim.gemini")

SYSTEM = (
    "You are a RECLAIM recovery agent. You may only request the provided tools. "
    "Never invent a refund the deadline does not allow, and never accept an offer below the seller's minimum. "
    "Prefer the action that returns the most money without breaking those rules. "
    "Keep any written explanation under 80 words."
)

DECLARATIONS = [
    {
        "name": "get_purchase_status",
        "description": "Read a protected payment.",
        "parameters": {
            "type": "object",
            "properties": {"purchase_id": {"type": "integer"}},
            "required": ["purchase_id"],
        },
    },
    {
        "name": "check_refund_eligibility",
        "description": "Check whether a payment can be refunded because the deadline passed.",
        "parameters": {
            "type": "object",
            "properties": {"purchase_id": {"type": "integer"}},
            "required": ["purchase_id"],
        },
    },
    {
        "name": "request_refund",
        "description": "Submit a refund the contract conditions already allow.",
        "parameters": {
            "type": "object",
            "properties": {"purchase_id": {"type": "integer"}},
            "required": ["purchase_id"],
        },
    },
    {
        "name": "get_subscription_value",
        "description": "Remaining value of a listed access pass.",
        "parameters": {
            "type": "object",
            "properties": {"listing_id": {"type": "integer"}},
            "required": ["listing_id"],
        },
    },
    {
        "name": "find_buyers",
        "description": "List offers on an open listing.",
        "parameters": {
            "type": "object",
            "properties": {"listing_id": {"type": "integer"}},
            "required": ["listing_id"],
        },
    },
    {
        "name": "negotiate_offer",
        "description": "Record a decision on one offer. Accept only at or above the minimum.",
        "parameters": {
            "type": "object",
            "properties": {
                "offer_id": {"type": "integer"},
                "decision": {"type": "string", "enum": ["accept", "decline"]},
            },
            "required": ["offer_id", "decision"],
        },
    },
    {
        "name": "resolve_agent_identity",
        "description": "Read an agent's ENS records.",
        "parameters": {
            "type": "object",
            "properties": {"name": {"type": "string"}},
            "required": ["name"],
        },
    },
    {
        "name": "settle_sale",
        "description": "Settle a resale that the buyer has already funded.",
        "parameters": {
            "type": "object",
            "properties": {"listing_id": {"type": "integer"}},
            "required": ["listing_id"],
        },
    },
    {
        "name": "get_swap_quote",
        "description": "Quote an ETH to USDC conversion on the configured Uniswap network.",
        "parameters": {
            "type": "object",
            "properties": {
                "amount_wei": {"type": "string"},
                "slippage": {"type": "number"},
            },
            "required": ["amount_wei"],
        },
    },
]


async def propose(observation: str) -> tuple[str, list[dict]]:
    settings = get_settings()
    if not settings.gemini_api_key:
        return "", []
    try:
        return await asyncio.to_thread(_propose_sync, observation, settings.gemini_api_key, settings.gemini_model)
    except Exception as exc:
        log.warning("Gemini proposal failed: %s", exc)
        return f"The model was unavailable ({exc}). The policy engine decided instead.", []


def _propose_sync(observation: str, api_key: str, model: str) -> tuple[str, list[dict]]:
    from google import genai
    from google.genai import types

    client = genai.Client(api_key=api_key)
    functions = [
        types.FunctionDeclaration(name=item["name"], description=item["description"], parameters=item["parameters"])
        for item in DECLARATIONS
    ]
    response = client.models.generate_content(
        model=model,
        contents=observation,
        config=types.GenerateContentConfig(
            system_instruction=SYSTEM,
            tools=[types.Tool(function_declarations=functions)],
            automatic_function_calling=types.AutomaticFunctionCallingConfig(disable=True),
        ),
    )
    calls = []
    for call in response.function_calls or []:
        args = dict(call.args or {})
        calls.append({"name": call.name, "args": args})
    text = ""
    try:
        text = response.text or ""
    except Exception:
        text = ""
    return text, calls
