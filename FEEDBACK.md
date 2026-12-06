# Notes for the demo

The walkthrough in the README is the path to show. A few things that are easy to misread:

- The city is the demo. The header switcher on the ledger pages is still Alice, Bob, and Reclaim Studio. It is a demo session, not production authentication. Commander progress is stored in the browser under `reclaim.game.v1`.
- Lane, Moss, and Bob are simulated buyer agents in the prepared ledger. Do not describe their bids as external customer revenue.
- "Coordinator" on the activity page means the payment was applied locally under the contract rules. HashScan links appear only for real Hedera transaction hashes.
- ENS names ending in `reclaim.eth` are served from the published registry until someone registers them. The resolve box also tries a live Universal Resolver read.
- Uniswap quotes without an API key are labelled as estimates and cannot be signed.
- For a fresh walkthrough on a private demo instance, reset the ledger with `POST /api/demo/reset` and start a new commander. Move the clock with `POST /api/demo/advance` and `{"days": 30}`.
