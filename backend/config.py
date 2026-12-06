from functools import lru_cache

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=(".env", "../.env"), extra="ignore")

    database_url: str = "sqlite:///./reclaim.db"
    public_api_url: str = "http://localhost:8000"
    cors_origins: str = "http://localhost:3000"
    demo_admin_enabled: bool = True
    auto_agents: bool = False
    agent_interval_seconds: int = 25

    gemini_api_key: str = ""
    gemini_model: str = "gemini-2.5-flash"

    chain_mode: str = "simulated"
    hedera_rpc_url: str = "https://testnet.hashio.io/api"
    escrow_contract_address: str = ""
    token_contract_address: str = ""
    marketplace_contract_address: str = ""
    agent_private_key: str = ""
    hedera_refund_purchase_id: int = 0
    hedera_refund_customer: str = ""
    hedera_refund_merchant: str = ""
    broker_fee_bps: int = 200

    ens_rpc_url: str = "https://ethereum.publicnode.com"
    ens_chain_id: int = 1

    uniswap_api_key: str = ""
    uniswap_chain_id: int = 11155111
    uniswap_token_in: str = "0x0000000000000000000000000000000000000000"
    uniswap_token_out: str = "0x1c7D4B196Cb0C7B01d743Fbc6116a902379C7238"
    sepolia_rpc_url: str = "https://ethereum-sepolia-rpc.publicnode.com"


@lru_cache
def get_settings() -> Settings:
    return Settings()
