"""Published agent records and ENS text-record reads.

The three RECLAIM names are the discovery catalog the product serves today.
A live Universal Resolver read is layered on top when the name exists on the
configured Ethereum network. Settlement stays on Hedera either way.
"""

from typing import Optional

from eth_abi import decode, encode
from web3 import Web3

from config import get_settings

# Upgradeable Universal Resolver proxy, shared by mainnet and Sepolia.
UNIVERSAL_RESOLVER = "0xeEeEEEeE14D718C2B47D9923Deab1335E144EeEe"

RESOLVE_ABI = [
    {
        "name": "resolve",
        "type": "function",
        "stateMutability": "view",
        "inputs": [
            {"name": "name", "type": "bytes"},
            {"name": "data", "type": "bytes"},
        ],
        "outputs": [
            {"name": "", "type": "bytes"},
            {"name": "", "type": "address"},
        ],
    }
]

RECORD_KEYS = (
    "description",
    "agent.endpoint",
    "agent.capabilities",
    "agent.payment.chain",
    "agent.payment.address",
    "agent.version",
    "agent.fee.bps",
    "agent-context",
    "agent-endpoint[a2a]",
    "agent-endpoint[web]",
)


def _endpoint(path: str) -> str:
    return get_settings().public_api_url.rstrip("/") + path


def registry() -> dict[str, dict[str, str]]:
    broker = "0x90F79bf6EB2c4f870365E785982E1f101E93b906"
    guardian = "0x15d34AAf54267DB7D7c367839AAf71A00a2C6A65"
    auditor = "0x9965507D1a55bcC2695C58ba16FB37d819B0A4dc"
    scout = "0x23618e81E3f5cdF7f54C3d65f7FBc0aBf5B21E8f"
    return {
        "guardian.reclaim.eth": {
            "description": "Watches protected payments and submits refunds the contract already allows.",
            "agent.endpoint": _endpoint("/a2a/guardian"),
            "agent.capabilities": "refunds,monitoring",
            "agent.payment.chain": "296",
            "agent.payment.address": guardian,
            "agent.version": "1",
            "agent.fee.bps": "0",
            "agent-context": "Purchase protection agent. Refunds are permissionless once a deadline passes without delivery.",
            "agent-endpoint[a2a]": _endpoint("/a2a/guardian"),
            "agent-endpoint[web]": _endpoint("/api/agents"),
        },
        "broker.reclaim.eth": {
            "description": "Autonomous subscription recovery agent",
            "agent.endpoint": _endpoint("/a2a/broker"),
            "agent.capabilities": "resale,negotiation",
            "agent.payment.chain": "296",
            "agent.payment.address": broker,
            "agent.version": "1",
            "agent.fee.bps": "200",
            "agent-context": "Finds buyers for unused access passes and accepts offers at or above the seller's minimum.",
            "agent-endpoint[a2a]": _endpoint("/a2a/broker"),
            "agent-endpoint[web]": _endpoint("/api/listings"),
        },
        "auditor.reclaim.eth": {
            "description": "Checks that an access pass is active before a resale settles.",
            "agent.endpoint": _endpoint("/a2a/auditor"),
            "agent.capabilities": "verification",
            "agent.payment.chain": "296",
            "agent.payment.address": auditor,
            "agent.version": "1",
            "agent.fee.bps": "0",
            "agent-context": "Reads entitlement ownership, expiry, and whether a pass is locked in a listing.",
            "agent-endpoint[a2a]": _endpoint("/a2a/auditor"),
            "agent-endpoint[web]": _endpoint("/api/agents"),
        },
        "scout.reclaim.eth": {
            "description": "Searches for recoverable access and resolves other agents.",
            "agent.endpoint": _endpoint("/a2a/scout"),
            "agent.capabilities": "discovery,ens",
            "agent.payment.chain": "296",
            "agent.payment.address": scout,
            "agent.version": "1",
            "agent.fee.bps": "0",
            "agent-context": "Finds unused entitlements and reads ENS text records before an agent is trusted.",
            "agent-endpoint[a2a]": _endpoint("/a2a/scout"),
            "agent-endpoint[web]": _endpoint("/api/agents/resolve"),
        },
    }


def normalize_name(name: str) -> str:
    cleaned = name.strip().lower().rstrip(".")
    if not cleaned or " " in cleaned or ".." in cleaned:
        raise ValueError("Enter a name like broker.reclaim.eth.")
    labels = cleaned.split(".")
    if any(not label or len(label) > 63 for label in labels):
        raise ValueError("That name has an empty or oversized label.")
    return cleaned


def namehash(name: str) -> bytes:
    node = b"\x00" * 32
    if name:
        for label in reversed(name.split(".")):
            node = Web3.keccak(node + Web3.keccak(text=label))
    return node


def dns_encode(name: str) -> bytes:
    encoded = b""
    for label in name.split("."):
        raw = label.encode("utf-8")
        encoded += bytes([len(raw)]) + raw
    return encoded + b"\x00"


def _text_calldata(name: str, key: str) -> bytes:
    selector = Web3.keccak(text="text(bytes32,string)")[:4]
    return selector + encode(["bytes32", "string"], [namehash(name), key])


def read_text_records(name: str) -> dict[str, Optional[str]]:
    settings = get_settings()
    if not settings.ens_rpc_url or settings.ens_rpc_url == "off":
        return {}
    w3 = Web3(Web3.HTTPProvider(settings.ens_rpc_url, request_kwargs={"timeout": 8}))
    if not w3.is_connected():
        raise ConnectionError("ENS RPC is unreachable.")
    contract = w3.eth.contract(address=Web3.to_checksum_address(UNIVERSAL_RESOLVER), abi=RESOLVE_ABI)
    packet = dns_encode(name)
    found: dict[str, Optional[str]] = {}
    for key in RECORD_KEYS:
        try:
            result, _resolver = contract.functions.resolve(packet, _text_calldata(name, key)).call()
            text = decode(["string"], result)[0]
            found[key] = text or None
        except Exception:
            found[key] = None
    return found


def resolve_name(name: str) -> dict:
    normalized = normalize_name(name)
    chain_error = None
    chain_records: dict[str, Optional[str]] = {}
    try:
        chain_records = read_text_records(normalized)
    except Exception as exc:
        chain_error = str(exc)

    published = registry().get(normalized)
    live = {key: value for key, value in chain_records.items() if value}
    if live:
        records = {**(published or {}), **live}
        source = "ens"
    elif published:
        records = published
        source = "registry"
    else:
        records = {}
        source = "none"

    return {
        "name": normalized,
        "source": source,
        "chainId": get_settings().ens_chain_id,
        "records": records,
        "chainError": chain_error,
    }
