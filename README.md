# RECLAIM: The Lost Economy

Ctrl+Z for spending. Nothing spent should be lost forever.

Aurelia is the interface. You make a character, walk the city, and restore it by recovering real eligible value: a late escrow refund, a resale of unused Studio access, and an agent name that has to resolve before anyone trusts it. Costumes and rank never spend. The ledger pages under Account, Checkout, Marketplace, Recovery, Studio, Merchant, and Activity are the same books the city writes to.

## Demo

The story is already loaded. The prepared customer is Alice. Lane, Moss, and Bob are simulated buyers, not outside customers.

1. Start the app with `npm run dev`.
2. Open [http://localhost:3000](http://localhost:3000). New game, skip or watch the opening, name a character, enter Aurelia.
3. Leave the apartment. Walk north into the Vault and authorize Guardian's refund. A HashScan link appears only when Hedera returns a real hash.
4. The Exchange opens. Let Broker negotiate, then approve the 64 HBAR settlement. Alice loses Studio. Bob gains it.
5. Agent Headquarters lets Scout resolve `broker.reclaim.eth` and call the endpoint. The screen says whether ENS or the published catalog answered.
6. Swap Bank quotes ETH to USDC on Sepolia. Without an API key it stays experimental and does not light up.
7. After the names are awake, the Monolith asks Auditor to read the server. If the pass really moved, the city lights.

WASD or arrows move. Shift runs. E interacts. I inventory, J journal, M map, Esc pauses. Progress is kept in this browser.

The header on the ledger pages still switches Alice, Bob, and Studio. That switcher is a demo session, not an account system.

## Run

```bash
python3 -m venv .venv
.venv/bin/pip install -r backend/requirements.txt
npm install
npm install --prefix frontend
npm run dev
```

API: [http://localhost:8000/docs](http://localhost:8000/docs). Web: [http://localhost:3000](http://localhost:3000).

Copy `.env.example` to `.env` when you have keys. The demo runs without them.

```bash
npm run test:contracts
npm run test:api
```

## What settles where

| Piece | Where it lives |
|---|---|
| Escrow, refunds, access passes, resale | Hedera testnet, chain 296. Contracts in `contracts/`. |
| The walkthrough above | A coordinator that enforces those same rules, so the demo does not need a faucet. |
| Agent names | ENS text records. `broker.reclaim.eth`, `guardian.reclaim.eth`, `auditor.reclaim.eth` are published by the API until the names are registered. Live resolution uses the Universal Resolver. |
| ETH to USDC | Uniswap Trading API on Sepolia. Hedera is not a Trading API network, so this checkout does not pretend to swap HBAR. |

Deploy the contracts when you have an ECDSA testnet key:

```bash
npm run deploy:hedera
npm run deploy:sepolia
```

Put the addresses in `.env`. With `CHAIN_MODE=hedera`, `ESCROW_CONTRACT_ADDRESS`, and `AGENT_PRIVATE_KEY`, Guardian's refund is also submitted on Hedera. The agent key only pays gas. The contract still decides who receives the money.

An outside agent can discover the broker and place an offer:

```bash
curl http://localhost:8000/a2a/broker
curl http://localhost:8000/a2a/broker/listings
curl -X POST http://localhost:8000/a2a/broker/offers \
  -H 'content-type: application/json' \
  -d '{"buyer_id":"bob","listing_id":1,"price":"66"}'
```

## Stack

Next.js and Tailwind on the web. FastAPI and SQLite for the coordinator (a Supabase Postgres URL works as `DATABASE_URL`). Gemini function calling when `GEMINI_API_KEY` is set; otherwise a policy engine runs the same tools and refuses anything the contract would refuse. wagmi and viem for the wallet and ENS reads.

## Limits

This is a testnet MVP with a simulated merchant. It is not a production custody system, and the contracts have not had a third-party audit. Real merchant integrations, fiat compliance, and cross-chain settlement are out of scope.
