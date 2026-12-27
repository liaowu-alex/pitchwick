[English](guide.md) · [简体中文](guide.zh-CN.md) · [Back to Pitchwick](../README.md)

# Pitchwick user guide

## Run the local preview

For offline editing, run `npm ci` and `npm run portable`, then open `dist/Pitchwick.html` in desktop Chrome. The offline file supports guests only. Start the local service below for accounts, tool quotes, test credits, Amazon imports or AI features.

Clone the repository and open a terminal in the folder containing `package.json`. Use Node.js 22.13 or later. Node.js 24 and desktop Chrome with WebCodecs H.264 encoding are recommended.

```sh
npm ci
npm run build
npm start
```

Open [http://127.0.0.1:4173](http://127.0.0.1:4173/). Use the same port on later visits so your browser can reopen saved projects. Set `PORT` in `.env` to change it. The workspace opens in English. Use the **EN** menu to switch to Simplified Chinese. The browser remembers your choice. Each video keeps the language of its market copy. Samples, manual editing and export work without a model key.

## Sign in or continue as a guest

On your first visit, choose **Continue as guest** to start immediately. You can always open **Sign in** in the upper right.

1. For a new local account, choose **Create account**. Choose a username of 3–32 characters. Start with a letter or digit and use English letters, digits, dots, underscores or hyphens. Use a unique password of 12–128 characters. There is no password reset.
2. Choose **Create account and sign in**. On later visits, enter the same username and password under **Sign in**.
3. Save your work, then choose **your name or initial → Sign out**. A confirmation appears when you return to the guest workspace.

| Sign in | My account |
| --- | --- |
| ![Sign-in dialog with username, password, account creation and guest access](https://cdn.jsdelivr.net/gh/liaowu-alex/pitchwick@3e852c87ea29b106100f7ebe95111e309a0d5edf/docs/images/sign-in-en.png) | ![Local account identity and the Sign out button](https://cdn.jsdelivr.net/gh/liaowu-alex/pitchwick@3e852c87ea29b106100f7ebe95111e309a0d5edf/docs/images/my-account-en.png) |

Sessions last up to two hours and end when the server restarts. Local accounts belong to this installation. The server stores account records in `.pitchwick/accounts.sqlite` by default. Set `PITCHWICK_LOCAL_ACCOUNTS=0` and restart to disable local accounts.

Guest and account projects and chats stay separate in this browser. They do not sync across devices. To move a guest project, export its backup and import it after signing in. On a shared computer, use separate browser profiles. Anyone with access to the same browser profile can access its local storage.

## Optional local MP4 export from an Amazon listing

1. To combine still images in the separate browser editor, go to **Home → Paste product link**. Paste a full URL containing the ASIN, such as the [US Alexa Tablet 8 listing](https://www.amazon.com/dp/B0F44PWZGD/), and choose **Extract**. No account or model key is required.
2. Review the product name, highlights and up to eight photos. Open **View original title and product highlights** to compare the short copy with the source. The video uses the first three lines of highlights, up to 44 characters each. Edit them, click thumbnails to remove unwanted images or upload your own.
3. Keep at least one photo. Choose **Continue in Auto chat** or **Continue in Cards** for the tool workflow or expand **Local export options** and click **Generate video** for a local export. The browser combines photos, camera motion and text into a silent 20-second landscape video. Choose **Download MP4** or **Edit video** to change the shots and copy. The default is 1080p, with a 720p retry if encoding fails. Verify the product specifications, colors and image rights before publishing.

The local service uses the ASIN and market to fetch a public US, UK, Japanese or Mexican listing and its images from Amazon. It sends no browser cookies or tracking parameters. If the page requires verification or cannot be read, paste the listing text and add photos manually. The standalone HTML file and links to other platforms support local link recognition only. [See the import and export checks](verification.md).

## Create a campaign for your own product

1. **Add product facts.** Choose **Home → Paste product link**. Paste the product name on the first line and the description underneath, then click **Extract**. You can also paste Product JSON-LD text. Check the title, features and specifications. Add a SKU, occasion and call to action as needed.
2. **Add photos.** Choose 1–8 JPEG, PNG or WebP images up to 18 MiB and 50 megapixels each. Start with a hero image, a close-up and a lifestyle shot. The browser compresses uploads, so keep your originals.
3. **Choose a market and channel.** Click **Prepare market copy**. Enter a local title, three features, an audience or occasion, three openings, a call to action and a social caption. Click **Review copy**. Alternatively, enter a local name and three features, then choose **Complete with local template**. Templates supply short phrases in the target language. Translate the facts yourself or configure a model.
4. **Create a market version.** Check the price and channel copy. Pick an opening and click **Build cuts and edit**. Each visit to the editor through this button creates an independent project. To create another version using the same assets, choose **My projects → Reuse**.
5. **Check the footage.** Click **Compare all three** to scrub three four-shot cuts in sync. Select a shot to adjust its photo, motion, timing or text. Lock approved shots to protect them during rewrites. Check the edges after changing aspect ratio and use **Fit image** if the crop hides the product.

Supported TikTok Shop, Shopify, Temu and SHEIN links can supply the platform or product ID. Follow the steps above to add your copy and photos.

## Choose a format for each channel

| Channel | Default format | Suggested opening | Channel copy |
| --- | --- | --- | --- |
| TikTok Shop | 9:16 · 15 s | Hook first | Social caption |
| Amazon | 16:9 · 20 s | Show details | Local title and features |
| Instagram Reels | 9:16 · 12 s | Lifestyle | Scene, title and call to action |
| Shopify | 1:1 · 16 s | Show details | Title, features and call to action |

These are editable creative presets. Open **Templates** to filter by category or search by market, channel or brand. Preview a template and choose **Use with current product** to reuse its channel and opening style. The **Product library** includes sample headphones, facial serum, a jacket, sparkling water and a lamp.

## Choose a Skill and a Model

**Skill** sets the approach for the four shots. Choose Product pitch, Product demo, Creator review, Problem & solution, Storytelling, Before & after, First reaction or Mini-drama.

Open **Model** to choose a video preset and a text planner separately. New conversations and page reloads start with **Local planner**, which uses templates and structured commands. External chat models appear only after you [configure a text provider](#optional-ai-localization-and-copy-editing). Sample copy follows the selected market. Check the language of any product facts you enter.

![Model picker with the chat planner and video handoff presets](https://cdn.jsdelivr.net/gh/liaowu-alex/pitchwick@3e852c87ea29b106100f7ebe95111e309a0d5edf/docs/images/models-en.png)

The following options describe the local test interface. No video provider credentials are needed.

| Video handoff preset | Resolution | Duration |
| --- | --- | --- |
| MiniMax H3 | 720p | 6, 10 or 15 seconds |
| Seedance 2.5 | 720p or 1080p | 5, 10 or 15 seconds |
| Seedance 2.0 | 720p or 1080p | 5, 10 or 15 seconds |
| Seedance 2.0 mini | 720p | 5, 10 or 15 seconds |

**Tools** lists test credit costs. A sales angle costs 2, a storyboard 5 and a video handoff 20. Failed runs refund the debit. Open **Tasks** for receipts or the balance for the ledger and a free refill to 100 test credits. [Tool API and example requests](tools-api.md)

## Deliver a market version

[View measured exports](verification.md)

Click **Delivery** in the editor or select a saved project on the Delivery page. Check the SKU, local price, on-screen text and channel copy together. Review the channel copy separately after changing any shot text. The app prepares files for you to publish manually.

| File | What you get |
| --- | --- |
| MP4 | The active cut, silent H.264 at 24 fps, with on-screen text. Choose the 1080 or 720 option |
| SRT | Subtitle text and timing for the active cut. Overlaying it on the MP4 duplicates the text |
| TXT | Market, channel, any SKU and price supplied, channel copy and a shot-by-shot script |
| Storyboard JSON | Copy, image positions, timing and motion for all three cuts. Reuse it in the editor via **Projects → Apply board**. See the [format reference](storyboard.md#english) |
| `.pitchwick.json` | A project backup with all three cuts, uploaded photos and market details. Restore a copy via **My projects → Import project** |

**Autosave begins when you enter the editor.** Before refreshing the market page, open each version you want to keep in the editor. Projects use IndexedDB for the current browser and site. Export a backup before changing ports or browsers or clearing site data.

## Optional Google sign-in

The Google button appears only after you configure a Web client ID. The offline HTML file does not load Google services.

1. In [Google Auth Platform](https://console.cloud.google.com/auth/clients), configure your branding and audience. Create an OAuth client of type **Web application**. If your app is in testing, add your Google account as a test user.
2. Add the exact address shown under **Sign in → About this workspace** to **Authorized JavaScript origins**, including the port and omitting the trailing slash. For example, use `http://127.0.0.1:4173` for this preview. For localhost, follow [Google’s setup guide](https://developers.google.com/identity/gsi/web/guides/get-google-api-clientid) and add both `http://localhost` and the origin with the port. The popup flow uses a JavaScript callback.
3. Create `.env` from `.env.example` if necessary. Set `PITCHWICK_GOOGLE_CLIENT_ID` to the public Web client ID ending in `.apps.googleusercontent.com`. Keep the same port, restart the Node server and reload the page. No client secret is required.
4. Choose **Sign in** and use the Google button. The server [verifies the ID token](https://developers.google.com/identity/gsi/web/guides/verify-google-id-token) before opening the Google account’s workspace.

## Optional AI localization and copy editing

Copy [`.env.example`](../.env.example) to `.env` and set `PITCHWICK_BASE_URL`, `PITCHWICK_MODEL` and `PITCHWICK_API_KEY` for an OpenAI-compatible Chat Completions service. Use HTTPS for remote endpoints and include `/v1` if required by the provider. To offer additional chat models from the same provider, set `PITCHWICK_CHAT_MODELS` to comma-separated model IDs. The picker displays these IDs and `PITCHWICK_MODEL`. Keep secrets in `PITCHWICK_API_KEY`. Restart the server on the same port.

- **Chat** can send the current product brief and recent conversation text to the provider when you choose an external chat model, including when Cards is open.
- **Localize** sends the brief text, market and channel to your chosen model. Review the resulting draft for accurate specifications, language and claims.
- **AI rewrite** also sends the active cut’s text, timing, lock status and editing instructions. Compare the suggestions against the original and select which changes to keep.

Photos stay in the browser and the key stays on the local server. Provider fees may apply. The video renderer combines still photos, camera motion and text. It does not generate subject motion, voiceovers or music. Run `npm test` for local tests. Model tests use simulated responses.

The sample photos were created with GPT Image. View the source images and prompts for the [four-product collection](collection.md) and [FIZZ triptych](sample-art.md).

## Typography

Pitchwick uses MiSans by Xiaomi. The local and offline builds include the original variable font and its [license](../public/licenses/MiSans-License.pdf).
