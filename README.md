[![English](https://img.shields.io/badge/English-15594D?style=flat-square)](README.md) [![简体中文](https://img.shields.io/badge/简体中文-353E46?style=flat-square)](README.zh-CN.md)

# <img src="https://cdn.jsdelivr.net/gh/liaowu-alex/pitchwick@a6e728464cc016162e968750b94a61d5e803e06a/public/mark.svg" width="180" alt="Pitchwick">

![Node.js](https://img.shields.io/badge/Node.js-22.13%2B-275848?style=flat-square) ![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?style=flat-square&logo=typescript&logoColor=white) ![React](https://img.shields.io/badge/React-20292F?style=flat-square&logo=react) ![SQLite](https://img.shields.io/badge/SQLite-1B546E?style=flat-square&logo=sqlite) ![WebCodecs](https://img.shields.io/badge/WebCodecs-H.264-575D96?style=flat-square)

**Find a different pitch for the same product in each market.** Pitchwick helps cross-border sellers turn a listing and a few photos into local copy, four-shot storyboards and short product videos.

[Quick start](#quick-start) · [User guide](docs/guide.md) · [Design](DESIGN.md) · [Tool API](docs/tools-api.md) · [Export checks](docs/verification.md)

![Pitchwick Home with the US, Japan, UK and Mexico examples and four sales channels](https://cdn.jsdelivr.net/gh/liaowu-alex/pitchwick@a6e728464cc016162e968750b94a61d5e803e06a/docs/images/home-en.png)

## One pair of headphones, four openings

What should the first two seconds show? For a pair of red headphones, you could start with the contrast against a black outfit. Or put the viewer on the top deck of a bus on a grey morning.

Open **Home → Riff Wireless Headphones → Plan campaign**. Switch markets to compare these built-in examples side by side. The product facts stay consistent. Each market gets its own price, currency and channel copy.

| Market | Opening line | What the first shot sells |
| --- | --- | --- |
| US · USD | All black outfit? Add red. | A color contrast you notice immediately |
| Japan · JPY | 今日の差し色は、耳もとに。 | A small accent for a commuter’s outfit |
| UK · GBP | A bit of red for a grey morning. | A brighter start to the bus ride |
| Mexico · MXN | ¿Qué rola va primero? | A favorite song on the walk to class |

![Market versions with four hooks and editable copy for the selected market](https://cdn.jsdelivr.net/gh/liaowu-alex/pitchwick@a6e728464cc016162e968750b94a61d5e803e06a/docs/images/markets-en.png)

| Choose a market and currency | Choose a channel and format |
| --- | --- |
| ![Market selector with four local currencies](https://cdn.jsdelivr.net/gh/liaowu-alex/pitchwick@a6e728464cc016162e968750b94a61d5e803e06a/docs/images/market-picker-en.png) | ![Channel selector with format and placement](https://cdn.jsdelivr.net/gh/liaowu-alex/pitchwick@a6e728464cc016162e968750b94a61d5e803e06a/docs/images/channel-picker-en.png) |

## Quick start

Use Node.js 22.13 or later. For MP4 export, use a desktop browser with WebCodecs H.264 encoding. The sample workflow runs without API keys.

```sh
git clone https://github.com/liaowu-alex/pitchwick.git
cd pitchwick
npm ci
npm run build
npm start
```

Open [Pitchwick on port 4173](http://127.0.0.1:4173/?lang=en). As a guest, use **Auto chat** for a first draft or select **Cards** to review each step. To work with a real product, paste a public Amazon link from the US, Japan, UK or Mexico. If the page needs verification, enter the product facts and upload photos yourself.

Use the flag and platform icon below your message to choose a market and sales channel. Open **Settings** with the sliders icon to edit **Product details**, choose a **Skill** or change the **Model**. The underline shows whether **Auto** or **Cards** is active.

Open **Headphone hooks** or **Beauty in Japan** under **Sample chats** to explore a finished conversation. Editing it or sending a reply saves your own copy in **My sessions**.

## From product photos to a four-shot pitch

**Cards** keeps the conversation beside the four-step board. On a phone, tap **Chat** below the board. Select **Use this sample** on the FIZZ card and send **Lead with feature 2** to put the bubbles ahead of the blood orange flavor.

![The FIZZ product card, source photos, selling points and assistant](https://cdn.jsdelivr.net/gh/liaowu-alex/pitchwick@a6e728464cc016162e968750b94a61d5e803e06a/docs/images/cards-en.png)

| Choose the lead benefit | Plan the shot sequence |
| --- | --- |
| ![The second feature becomes the lead benefit](https://cdn.jsdelivr.net/gh/liaowu-alex/pitchwick@a6e728464cc016162e968750b94a61d5e803e06a/docs/images/conversation-en.png) | ![Skill and proposed shot order](https://cdn.jsdelivr.net/gh/liaowu-alex/pitchwick@a6e728464cc016162e968750b94a61d5e803e06a/docs/images/skills-en.png) |

The four icons beside **Cards** let you revisit a step without starting over.

1. **Product brief** · Check the images and claims against the listing.
2. **Strategy** · Review the opening, shot order and video preset. Expand **Creative notes (optional)** to add direction.
3. **Storyboard** · Edit a line directly or ask for one change in chat.
4. **Review** · Check the shots, timing and settings. Inspect the JSON request before confirming a test.

![One line revised in the storyboard with the conversation visible on the right](https://cdn.jsdelivr.net/gh/liaowu-alex/pitchwick@a6e728464cc016162e968750b94a61d5e803e06a/docs/images/storyboard-en.png)

Switch to **Auto** in the message box. The product, draft and conversation follow you. Try this edit, then choose **View this version** under an earlier reply to compare it with the current storyboard. Only the second line changes.

> Change shot 2 to Tiny bubbles. Big citrus flavor.

![Auto chat with the latest storyboard and a revision to shot 2](https://cdn.jsdelivr.net/gh/liaowu-alex/pitchwick@a6e728464cc016162e968750b94a61d5e803e06a/docs/images/auto-chat-en.png)

| Start a new chat | Check the final storyboard |
| --- | --- |
| ![New conversation with a single row of market, channel and mode controls](https://cdn.jsdelivr.net/gh/liaowu-alex/pitchwick@a6e728464cc016162e968750b94a61d5e803e06a/docs/images/studio-en.png) | ![Review of the four shots and video handoff](https://cdn.jsdelivr.net/gh/liaowu-alex/pitchwick@a6e728464cc016162e968750b94a61d5e803e06a/docs/images/review-en.png) |

## What you can export

**Local editor.** From **Market versions**, choose **Build cuts and edit**. Compare three openings in sync, adjust framing, and lock the shots you want to keep. **Delivery** exports a silent H.264 MP4 made from stills, camera motion and on-screen text. You can also save SRT subtitles, channel copy, a storyboard and a complete `.pitchwick.json` project backup.

![The editor comparing three opening cuts for the same headphones](https://cdn.jsdelivr.net/gh/liaowu-alex/pitchwick@a6e728464cc016162e968750b94a61d5e803e06a/docs/images/compare-en.png)

| Adjust a shot in the editor | Export a cut and channel copy |
| --- | --- |
| ![Editor with preview, timeline and shot controls](https://cdn.jsdelivr.net/gh/liaowu-alex/pitchwick@a6e728464cc016162e968750b94a61d5e803e06a/docs/images/editor-en.png) | ![Delivery page with the selected cut and channel copy](https://cdn.jsdelivr.net/gh/liaowu-alex/pitchwick@a6e728464cc016162e968750b94a61d5e803e06a/docs/images/delivery-en.png) |

**Video tool.** In Cards or Auto chat, **Review handoff cost** previews a tool request. Confirming spends 20 test credits and returns a local task receipt. No external video is rendered or billed. The model menu lists request presets. An optional OpenAI-compatible text service can help with copy and localization.

| Choose a planner and preset | Inspect the tool request |
| --- | --- |
| ![Video presets and text planner](https://cdn.jsdelivr.net/gh/liaowu-alex/pitchwick@a6e728464cc016162e968750b94a61d5e803e06a/docs/images/models-en.png) | ![Video request preview and test confirmation](https://cdn.jsdelivr.net/gh/liaowu-alex/pitchwick@a6e728464cc016162e968750b94a61d5e803e06a/docs/images/handoff-en.png) |

| Tools and costs | Test credit ledger |
| --- | --- |
| ![Tool catalog and test costs](https://cdn.jsdelivr.net/gh/liaowu-alex/pitchwick@a6e728464cc016162e968750b94a61d5e803e06a/docs/images/tools-en.png) | ![Test balance and credit ledger](https://cdn.jsdelivr.net/gh/liaowu-alex/pitchwick@a6e728464cc016162e968750b94a61d5e803e06a/docs/images/credits-en.png) |

## Organize products and cuts

Choose an item from the product library and try a different channel template. Each trip to the editor saves a separate project you can reopen by market or channel.

| Product library | Campaign templates |
| --- | --- |
| ![Product library with sample products](https://cdn.jsdelivr.net/gh/liaowu-alex/pitchwick@a6e728464cc016162e968750b94a61d5e803e06a/docs/images/library-en.png) | ![Reusable campaign templates](https://cdn.jsdelivr.net/gh/liaowu-alex/pitchwick@a6e728464cc016162e968750b94a61d5e803e06a/docs/images/templates-en.png) |

![Saved projects](https://cdn.jsdelivr.net/gh/liaowu-alex/pitchwick@a6e728464cc016162e968750b94a61d5e803e06a/docs/images/projects-en.png)

## Accounts and storage

Choose **Sign in** in the upper right of the workspace or editor to open the sign-in page. Select **Create account** for a separate local workspace. To return with your draft unchanged, choose **Back** or press Escape.

Once signed in, open the menu under your avatar and choose **Sign out** to return to your guest drafts. If you see an unsaved changes warning, save your work first.

Projects and chats stay in this browser at this address. Export a backup before changing browsers or ports. Google sign-in requires a Web client ID. The portable HTML file supports guests only.

| Sign in | Create a local account |
| --- | --- |
| ![Sign in](https://cdn.jsdelivr.net/gh/liaowu-alex/pitchwick@a6e728464cc016162e968750b94a61d5e803e06a/docs/images/sign-in-en.png) | ![Create a local account](https://cdn.jsdelivr.net/gh/liaowu-alex/pitchwick@a6e728464cc016162e968750b94a61d5e803e06a/docs/images/register-en.png) |

| Account menu and sign-out | Cards on mobile |
| --- | --- |
| ![Account menu with the Sign out action](https://cdn.jsdelivr.net/gh/liaowu-alex/pitchwick@a6e728464cc016162e968750b94a61d5e803e06a/docs/images/my-account-en.png) | <img src="https://cdn.jsdelivr.net/gh/liaowu-alex/pitchwick@a6e728464cc016162e968750b94a61d5e803e06a/docs/images/cards-mobile-en.png" width="220" alt="Mobile cards and chat"> |

## Development

Run `npm test` to check the planner, imports, storage, sessions, tools and design rules. Run `npm run portable` to build `dist/Pitchwick.html` for offline editing. Keep provider credentials in a local `.env` file. See the [configuration guide](docs/guide.md), [environment template](.env.example), [storyboard format](docs/storyboard.md#english) and [third-party notices](public/licenses/).
