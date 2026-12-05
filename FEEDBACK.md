# Notes for the demo

The walkthrough in the README is the path to show. A few things that are easy to misread:

- The header switcher is the three parties in the story: Alice, Bob, and Reclaim Studio. It is a demo session, not production authentication.
- "Coordinator" on the activity page means the payment was applied locally under the contract rules. HashScan links appear only for real Hedera transaction hashes.
- ENS names ending in `reclaim.eth` are served from the published registry until someone registers them. The resolve box also tries a live Universal Resolver read.
- Uniswap quotes without an API key are labelled as estimates and cannot be signed.
- Reset the story with `POST /api/demo/reset`. Move the clock with `POST /api/demo/advance` and `{"days": 30}`.
