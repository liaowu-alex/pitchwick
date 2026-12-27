[![English](https://img.shields.io/badge/English-15594D?style=flat-square)](README.md) [![简体中文](https://img.shields.io/badge/简体中文-353E46?style=flat-square)](README.zh-CN.md)

# Pitchwick

![Node.js](https://img.shields.io/badge/Node.js-22.13%2B-275848?style=flat-square) ![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?style=flat-square&logo=typescript&logoColor=white) ![React](https://img.shields.io/badge/React-20292F?style=flat-square&logo=react) ![SQLite](https://img.shields.io/badge/SQLite-1B546E?style=flat-square&logo=sqlite) ![WebCodecs](https://img.shields.io/badge/WebCodecs-H.264-575D96?style=flat-square)

**Find a different pitch for the same product in each market.** Pitchwick helps cross-border sellers turn a listing and a few photos into local copy, four-shot storyboards and short product videos.

[Quick start](#quick-start) · [User guide](docs/guide.md) · [Design](DESIGN.md) · [Tool API](docs/tools-api.md) · [Export checks](docs/verification.md)

![Pitchwick Home with the US, Japan, UK and Mexico examples and four sales channels](docs/images/home-en.png)

## One pair of headphones, four openings

What should the first two seconds show? For a pair of red headphones, you could start with the contrast against a black outfit. Or put the viewer on the top deck of a bus on a grey morning.

Open **Home → Riff Wireless Headphones → Plan campaign**. Switch markets to compare these built-in examples side by side. The product facts stay consistent. Each market gets its own price, currency and channel copy.

| Market | Opening line | What the first shot sells |
| --- | --- | --- |
| US · USD | All black outfit? Add red. | A color contrast you notice immediately |
| Japan · JPY | 今日の差し色は、耳もとに。 | A small accent for a commuter’s outfit |
| UK · GBP | A bit of red for a grey morning. | A brighter start to the bus ride |
| Mexico · MXN | ¿Qué rola va primero? | A favorite song on the walk to class |

![Market versions with four hooks and editable copy for the selected market](docs/images/markets-en.png)

## Quick start

Use Node.js 22.13 or later. For MP4 export, use a desktop browser with WebCodecs H.264 encoding. The sample workflow runs without API keys.

```sh
git clone https://github.com/liaowu-alex/pitchwick.git
cd pitchwick
npm ci
npm run build
npm start
```

Open [Pitchwick on port 4173](http://127.0.0.1:4173/?lang=en). Choose **Continue as guest**. Start in **Auto chat** for a first draft or select **Cards** to review each step. To work with a real product, paste a public Amazon link from the US, Japan, UK or Mexico. If the page needs verification, enter the product facts and upload photos yourself.

## From product photos to a four-shot pitch

**Cards** keeps your conversation next to the work. Try **Use this sample** on the FIZZ card. Send **Lead with feature 2** to put the bubbles ahead of the blood orange flavor.

![The FIZZ product card, source photos, selling points and assistant](docs/images/cards-en.png)

1. **Product** · Check the images and claims against the listing.
2. **Strategy** · Choose a skill, the channel and a video preset. Inspect the proposed shot order.
3. **Storyboard** · Edit a line directly or ask for one change in chat.
4. **Review** · Check the shots, timing and settings. Inspect the JSON request before confirming a test.

![One line revised in the storyboard with the conversation visible on the right](docs/images/storyboard-en.png)

Switch to **Auto** in the message box. The product, draft and conversation follow you. The example below shows how one instruction changes the second line and keeps the other three intact.

> Change shot 2 to Tiny bubbles. Big citrus flavor.

![Auto chat showing the before and after versions of shot 2](docs/images/auto-chat-en.png)

<details>
<summary>See the empty workspace, the lead benefit, the strategy and the final review</summary>

![New conversation with market, channel, skill and model controls](docs/images/studio-en.png)
![The second feature becomes the lead benefit](docs/images/conversation-en.png)
![Skill and proposed shot order](docs/images/skills-en.png)
![Review of the four shots and video handoff](docs/images/review-en.png)

</details>

## What you can export

**Local editor.** From **Market versions**, choose **Build cuts and edit**. Compare three openings in sync, adjust framing, and lock the shots you want to keep. **Delivery** exports a silent H.264 MP4 made from stills, camera motion and on-screen text. You can also save SRT subtitles, channel copy, a storyboard and a complete `.pitchwick.json` project backup.

![The editor comparing three opening cuts for the same headphones](docs/images/compare-en.png)

**Video tool.** In Cards or Auto chat, **Review handoff cost** previews a tool request. Confirming spends 20 test credits and returns a local task receipt. No external video is rendered or billed. The model menu lists request presets. An optional OpenAI-compatible text service can help with copy and localization.

<details>
<summary>Explore the market and channel menus, templates, library, editor and delivery</summary>

![Market selector with four local currencies](docs/images/market-picker-en.png)
![Channel selector with format and placement](docs/images/channel-picker-en.png)
![Reusable campaign templates](docs/images/templates-en.png)
![Product library with sample products](docs/images/library-en.png)
![Editor with preview, timeline and shot controls](docs/images/editor-en.png)
![Saved projects](docs/images/projects-en.png)
![Delivery page with the selected cut and channel copy](docs/images/delivery-en.png)

</details>

<details>
<summary>Inspect models, tools, test credits and the video handoff</summary>

![Video presets and text planner](docs/images/models-en.png)
![Tool catalog and test costs](docs/images/tools-en.png)
![Test balance and credit ledger](docs/images/credits-en.png)
![Video request preview and test confirmation](docs/images/handoff-en.png)

</details>

## Accounts and storage

Choose **Sign in → Create account** for a separate local workspace. Choose your **name → Sign out** to return to the guest drafts. Projects and chats stay in this browser at this address. Export a backup before changing browsers or ports. Google sign-in requires a Web client ID. The portable HTML file supports guests only.

<details>
<summary>Account screens and the mobile layout</summary>

| Sign in | Register | My account |
| --- | --- | --- |
| ![Sign in](docs/images/sign-in-en.png) | ![Create a local account](docs/images/register-en.png) | ![Account and sign out](docs/images/my-account-en.png) |

<img src="docs/images/cards-mobile-en.png" width="320" alt="Pitchwick on a narrow screen with Cards and chat controls">

</details>

## Development

Run `npm test` to check the planner, imports, storage, sessions, tools and design rules. Run `npm run portable` to build `dist/Pitchwick.html` for offline editing. Keep provider credentials in a local `.env` file. See the [configuration guide](docs/guide.md), [environment template](.env.example), [storyboard format](docs/storyboard.md#english) and [third-party notices](public/licenses/).
