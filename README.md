# RECLAIM

Protected payments, and a way to recover a subscription you no longer need.

A customer pays a merchant into escrow. If delivery never arrives, the money comes back. If the purchase was a transferable access pass, an agent can resell the unused term. The pass is what Reclaim Studio checks before it lets anyone in, so the new owner actually receives the product.

## Demo

The story is already loaded.

1. Start the app with `npm run dev`.
2. Open [http://localhost:3000](http://localhost:3000) and choose **Open Alice's account**.
3. On **Account**, Alice has 100 HBAR locked for onboarding that is already late, and an Annual Pro pass listed for resale.
4. Open **Recovery** and run a cycle. Guardian refunds the 100 HBAR. Broker declines 50 and 58, and accepts Bob at 64.
5. Switch to **Bob** and, on **Marketplace**, pay 64 HBAR. Bob receives the pass. Alice receives 62.72. The broker keeps 1.28.
6. Open **Studio** as Alice (locked) and as Bob (open).

Switch among Alice, Bob, and Studio in the header. Studio's desk confirms deliveries and adds products.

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
