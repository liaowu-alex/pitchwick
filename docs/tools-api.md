# Pitchwick tool API

Run `npm run build` and `npm start` with Node.js 22.13 or later. The studio calls these endpoints on the same local origin. The offline HTML file has no tool service. Each guest profile, local account or Google account starts with 100 **test credits**. The tools run locally without an API key, payment, or video provider.

| Tool key | Test credits | Result |
| --- | ---: | --- |
| `strategy` | 2 | Channel advice and a sales angle based on the supplied product facts |
| `storyboard` | 5 | Four editable lines separated by line breaks |
| `video` | 20 | A test receipt for the four shots and local photo identifiers. No images leave the browser and no render starts. |

## 1. Load the catalog and wallet

Call `GET /api/tools` with same-origin credentials. The server sets a browser-specific HttpOnly guest cookie or reads the local or Google session. Send `X-Pitchwick-Account` with the current user ID or `guest` on every request to detect stale tabs. This value only checks the session. It cannot select a wallet.

The response contains `tools` with the current `key` and `cost`, the available `balance`, the latest 200 `ledger` entries and the latest 100 `runs`, newest first. Ledger entries have `id`, signed `delta`, resulting `balance`, `reason` and `at` in Unix milliseconds. Reasons are `welcome`, the tool key for a debit, `refund` or `test-refill`. Runs include the conversation's `sessionId` for matching history.

## 2. Request a quote

Send `POST /api/tools/quote` with `Content-Type: application/json`. Use a UUID for the conversation. A quote holds the exact input in memory for five minutes at most. Get another quote after any edit, sign-in change or service restart. Requesting a quote never deducts credits.

```json
{
  "tool": "storyboard",
  "sessionId": "0aa4c27c-eedb-4ae6-9253-bfe1bd8e76bd",
  "input": {
    "name": "Pocket notebook",
    "features": ["Dot grid", "Rounded corners", "Linen cover"],
    "market": "US",
    "channel": "amazon",
    "strategy": "demo",
    "script": [],
    "instructions": "Lead with linen cover",
    "sku": "NB-103",
    "language": "en",
    "images": 2,
    "assetIds": ["front", "cover"]
  }
}
```

| Input | Accepted values |
| --- | --- |
| `name`, `features` | A name up to 120 characters and 1–8 facts of up to 240 characters each |
| `market`, `channel` | `US`, `GB`, `JP` or `MX` paired with `amazon`, `tiktok`, `reels` or `shopify` |
| `strategy` | `pitch`, `demo`, `problem`, `story`, `ugc`, `before`, `reaction` or `drama` |
| `script` | Four separate nonempty lines up to 180 characters each. An empty array is allowed for strategy and storyboard. |
| `instructions`, `sku` | Up to 1,200 and 96 characters respectively. Send empty strings when unused. |
| `language` | `en` or `zh` for the tool's directions. The supplied facts keep their original language. |
| `images`, `assetIds` | Count from 0 to 8 and the matching list of unique local photo IDs. The IDs are scoped to the specified session and do not grant access to files. |

The local templates can prioritize a feature quoted in the instructions. The storyboard tool drafts a fresh alternative from the brief. Existing shots stay in the studio until you apply the new version.

### Optional video settings

To include a video preset, add all three fields to `input` together. For example, add `"videoModel": "seedance-2.5", "resolution": "1080p", "seconds": 10`. Send `seconds` as a number. Older clients can omit all three fields.

| `videoModel` | `resolution` | `seconds` |
| --- | --- | --- |
| `minimax-h3` | `720p` | 6, 10, 15 |
| `seedance-2.5` | `720p` or `1080p` | 5, 10, 15 |
| `seedance-2.0` | `720p` or `1080p` | 5, 10, 15 |
| `seedance-2.0-mini` | `720p` | 5, 10, 15 |

These are local presets for preparing a handoff. They do not verify provider access or invoke a renderer. Missing or incompatible settings return HTTP 400 before a quote is issued. The `video` test costs 20 test credits for any valid combination. Its receipt includes the chosen preset, resolution and duration. To change the settings, request a new quote.

## 3. Confirm the quoted cost

Show the returned `cost` and `balance`. Once the user confirms, submit the returned `quoteId` to `POST /api/tools/run`. For example, a confirmation for a sample quote would look like this.

```json
{
  "quoteId": "74ec9b03-56e7-485a-bdca-e5ac8b6c608a",
  "confirmed": true
}
```

The server rechecks the balance in a SQLite transaction. The response contains the latest `balance` and a `run` with `id`, `tool`, `title`, `status`, quoted `cost`, `at`, `sessionId` and text `result`. A successful test returns `completed`. To test a failure on the video handoff, add `"simulateFailure": true`. The run returns HTTP 200 with `failed`, a debit and a matching refund. The quoted cost remains visible and the net change is zero.

If a response is lost, resend **the same quote ID** or read the wallet. A stored run is returned without a second debit or refund, even after a restart. A new quote ID authorizes a separate run.

| HTTP status | What to do |
| --- | --- |
| 400, 413, 415 | Check the fields, confirmation, 64 KiB body limit and JSON content type. |
| 401, 403 | Reload the studio and confirm the active account and origin. |
| 409 | Check the latest balance and select a tool within the remaining credits. |
| 410 | The quote is unavailable for this session. Verify the wallet, request a fresh quote and confirm again. |

## Test wallet and chat

The wallet offers **Refill to 100 test credits** after a debit. Send `POST /api/tools/test-refill` with `{"confirmed":true}` to add the difference up to 100. A full account receives nothing. This is a local testing endpoint. Remove it before connecting any paid resources.

The studio has a local rule-based planner. To offer optional text models, configure `PITCHWICK_BASE_URL`, `PITCHWICK_API_KEY` and `PITCHWICK_MODEL` in the server environment. Add comma-separated IDs from the same provider in `PITCHWICK_CHAT_MODELS` for more choices. Restart the server after changing the configuration.

`GET /api/models` returns `{"textModels":["default-id","another-id"]}` with the default model first. It returns `{"textModels":[]}` without a complete configuration. Only put public model IDs in these settings. The list comes from local configuration and does not check live provider availability.

Send `POST /api/conversation` with `name`, `features`, `market`, `channel`, `strategy`, `script` and `language`. Set `instructions` to the message and include `history` as an array of up to 16 objects with `role` and `text`. Supply a `textModel` from the list for this turn or omit it to use the server default. Unknown IDs return HTTP 400. Without a configured model this endpoint returns HTTP 503.

The text provider receives the product copy, instructions and supplied conversation history. A reply contains `reply` and `script`, either empty or four shot lines. Replies cannot execute tools. Provider usage may incur charges independently of local test credits.

## Local data and integration

The SQLite file defaults to `.pitchwick/tools.sqlite`. Set `PITCHWICK_TOOLS_DB` to a private path outside the web root to move it or to `:memory:` for isolated tests. The file contains account identifiers, balances, ledger entries and run receipts including product names and generated text. Guest access depends on the browser cookie for the local host and port. Clearing cookies creates a new guest identity. This sandbox has no purchases or real balances.

Tool validation, prices and synchronous adapters live in [tools-catalog.mjs](../server/tools-catalog.mjs). [tools.mjs](../server/tools.mjs) owns quoting, settlement and retries. To connect a remote worker later, persist a job with its run ID in the transaction, dispatch it after commit and settle from an idempotent completion message. Keep network requests out of the write transaction.

Run `node --experimental-strip-types --test tests/tools-api.test.mjs tests/models.test.mjs tests/conversation.test.mjs` to exercise the workflow against temporary local services.
