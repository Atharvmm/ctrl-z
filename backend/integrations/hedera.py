"""Hedera JSON-RPC reads and agent-submitted refunds.

The agent key only pays gas. claimTimeoutRefund sends the funds to the customer
recorded in the contract, so the key cannot redirect a refund.
"""

from web3 import Web3

from config import get_settings

ESCROW_ABI = [
    {
        "name": "getPurchase",
        "type": "function",
        "stateMutability": "view",
        "inputs": [{"name": "id", "type": "uint256"}],
        "outputs": [
            {
                "name": "",
                "type": "tuple",
                "components": [
                    {"name": "customer", "type": "address"},
                    {"name": "merchant", "type": "address"},
                    {"name": "amount", "type": "uint256"},
                    {"name": "deadline", "type": "uint64"},
                    {"name": "createdAt", "type": "uint64"},
                    {"name": "settledAt", "type": "uint64"},
                    {"name": "conditionsHash", "type": "bytes32"},
                    {"name": "evidenceHash", "type": "bytes32"},
                    {"name": "status", "type": "uint8"},
                    {"name": "productRef", "type": "string"},
                ],
            }
        ],
    },
    {
        "name": "claimTimeoutRefund",
        "type": "function",
        "stateMutability": "nonpayable",
        "inputs": [{"name": "id", "type": "uint256"}],
        "outputs": [],
    },
]

STATUS = {
    0: "none",
    1: "created",
    2: "funded",
    3: "delivered",
    4: "disputed",
    5: "refunded",
    6: "released",
}


def _w3() -> Web3:
    settings = get_settings()
    return Web3(Web3.HTTPProvider(settings.hedera_rpc_url, request_kwargs={"timeout": 12}))


def _escrow(w3: Web3):
    settings = get_settings()
    if not settings.escrow_contract_address:
        raise RuntimeError("ESCROW_CONTRACT_ADDRESS is not set.")
    return w3.eth.contract(address=Web3.to_checksum_address(settings.escrow_contract_address), abi=ESCROW_ABI)


def read_purchase(purchase_id: int) -> dict:
    w3 = _w3()
    if not w3.is_connected():
        raise ConnectionError("Hedera RPC is unreachable.")
    purchase = _escrow(w3).functions.getPurchase(purchase_id).call()
    return {
        "source": "hedera",
        "chainId": 296,
        "id": purchase_id,
        "customer": purchase[0],
        "merchant": purchase[1],
        "amountWei": str(purchase[2]),
        "deadline": int(purchase[3]),
        "status": STATUS.get(int(purchase[8]), "unknown"),
        "productRef": purchase[9],
    }


def submit_refund(purchase_id: int) -> str:
    settings = get_settings()
    if not settings.agent_private_key:
        raise RuntimeError("AGENT_PRIVATE_KEY is not set.")
    w3 = _w3()
    account = w3.eth.account.from_key(settings.agent_private_key)
    contract = _escrow(w3)
    tx = contract.functions.claimTimeoutRefund(purchase_id).build_transaction(
        {
            "from": account.address,
            "nonce": w3.eth.get_transaction_count(account.address),
            "chainId": 296,
            "gas": 400_000,
            "gasPrice": w3.eth.gas_price,
        }
    )
    signed = account.sign_transaction(tx)
    raw = getattr(signed, "raw_transaction", None) or signed.rawTransaction
    sent = w3.eth.send_raw_transaction(raw)
    return sent.hex()
