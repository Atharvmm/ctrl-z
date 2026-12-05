import os
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))

os.environ["DATABASE_URL"] = "sqlite:///./pytest_reclaim.db"
os.environ["AUTO_AGENTS"] = "false"
os.environ["GEMINI_API_KEY"] = ""
os.environ["UNISWAP_API_KEY"] = ""
os.environ["ENS_RPC_URL"] = "off"
os.environ["CHAIN_MODE"] = "simulated"

from config import get_settings

get_settings.cache_clear()
