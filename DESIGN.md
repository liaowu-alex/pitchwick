# Pitchwick design guide

Pitchwick helps a seller adapt one product brief to a destination market and a sales channel. The interface must make it easy to answer three questions before sending anything to a tool.

- Who will see the campaign, in which language and currency?
- Where will it appear, and what frame shape does that channel need?
- Which product facts, copy, images and settings will be handed off, and what will the test cost?

English is the initial interface language. The header language switch changes the interface. The target market sets the intended campaign language and currency. Keep product facts and user edits intact when switching languages. The local planner uses market-specific phrasing and preserves supplied text, so sellers should check the language of the original facts before handoff.

![Auto chat with market, channel, skill and model controls](https://cdn.jsdelivr.net/gh/liaowu-alex/pitchwick@3e852c87ea29b106100f7ebe95111e309a0d5edf/docs/images/studio-en.png)

## Typography

Use **MiSans** for English and Chinese throughout the interface, including dialog content, menu portals, input fields and placeholders. Each role below maps to a CSS `font` token in [typography.css](src/typography.css). Sizes are in CSS pixels, written as size / line height. Use an existing role when adding a component. Preserve font weight and line height together.

| Role and token | MiSans face | Desktop | Compact | Purpose |
| --- | --- | --- | --- | --- |
| Brand `--type-brand` | Bold 700 | 22 / 30 | 22 / 30 | Pitchwick wordmark only |
| Display `--type-display` | Semibold 600 | 20 / 28 | 18 / 26 on phones | Opening question in an empty Auto chat only |
| Page `--type-page` | Semibold 600 | 18 / 26 | 18 / 26 | Standalone workspace heading |
| Product `--type-product` | Semibold 600 | 16 / 24 | 16 / 24 | Product name next to its photos |
| Section `--type-section` | Semibold 600 | 16 / 24 | 16 / 24 | Card groups, dialog titles, opening, handoff and sample gallery |
| Step `--type-step` | Medium 500 | 14 / 20 | 14 / 20 | Current step and Assistant header |
| Subheading `--type-subhead` | Semibold 600 | 14 / 20 | 14 / 20 | Groups inside dialogs and editor panels |
| Input `--type-input` | Regular 400 | 16 / 24 | 16 / 24 | Touch text entry, including the phone composer |
| Body `--type-body` | Regular 400 | 14 / 22 | 14 / 22 | Benefits, chat, desktop composers, descriptive copy and list options |
| Action `--type-action` | Semibold 600 | 14 / 20 | 14 / 20 | Primary action, short emphasis and shot titles |
| Control `--type-control` | Medium 500 | 13 / 20 | 13 / 20 | Navigation, picker triggers, inline edit and settings |
| Caption `--type-meta` | Regular 400 | 12 / 18 | 12 / 18 | Timing, counts, ratios and supporting information |
| Compact control `--type-compact` | Medium 500 | 12 / 18 | 12 / 18 | Cards switch, tool labels and suggestions |
| Index `--type-index` | Semibold 600 | 11 / 16 | 11 / 16 | Step markers and short status badges only |

The app tries the installed MiSans faces first, then loads the original [Xiaomi MiSans](https://hyperos.mi.com/font/download) variable font from the app. Its named weight positions are 330, 380, 520 and 630 for the four CSS weights 400, 500, 600 and 700. Keep the [font license](public/licenses/MiSans-License.pdf) with both builds. The account dialog provides the same notice and license offline. Active navigation uses Semibold at the control size.

**Scale limits.** The 22 px Pitchwick wordmark is the largest piece of interface text. Use 20 px only for the Auto chat opening question. Keep regular workspace headings at 18 px, card and dialog titles at 16 px, and grouped labels at 14 px. Separate adjacent levels with proximity, whitespace and contrast. Keep text inside the creative preview at its authored size.

**Step labels.** Keep Product brief, Strategy, Storyboard and Review at 14 px Medium on all screens. Use 12 px Regular for the count. The product name and photos carry the most emphasis on the first card. Preserve the semantic heading for navigation.

The Auto chat question drops to 18 px at viewport widths up to 690 px. Keep body text at reading size. Reduce gaps and collapse toolbar labels to named icons before reducing the hit area. Use tabular digits for time ranges, counts and ratios. Let a long product title wrap on the first card. Truncate long names in compact rows and headers. Make the full account name available in **My account**. Keep platform marks, emoji and code in their dedicated faces.

## Visual hierarchy

| Priority | What sellers should notice | How the layout directs attention |
| --- | --- | --- |
| 1 · Current decision | Which step am I on, and what am I editing? | Keep the step label and count quiet. Give the photo gallery and product name the strongest contrast on the first card. |
| 2 · Evidence and plan | What did the listing say, and how will we use it? | Pair photos with extracted facts. Mark the lead benefit in text. Put the proposed creative direction and numbered timeline below the facts. The skill opens from the section heading. |
| 3 · Next action | What happens when I continue? | Use one filled dark teal action at the bottom right of the board. Keep back and edit actions quiet. Place blocking warnings beside the affected action and explain how to proceed. |
| 4 · Conversation | How do I refine the result? | Keep the assistant on a distinct white surface. Use mint for a user message, plain text for the reply and outlines for suggestions. Anchor the input and its single tool row together. |
| 5 · Context | Which settings and session are active? | Use smaller neutral text for model, ratio, timing and navigation. Reserve mint and a shape or check for selection. Purple identifies the chosen skill. |

**Reading order by step.** Product starts with the gallery and facts. Strategy leads with pacing, then the opening and notes. Storyboard gives the editable lines the most space. Review groups the four shots and shows the exact handoff settings and test status before the cost action. Empty Auto chat starts with the question, input, planner and optional sample products in that order.

**Vertical rhythm.** Keep the title, panels and actions in one column. On a tall board give extra height to the photos, timeline or editable shots. Align the action row and the composer to the lower edge with a small inset. When content exceeds the viewport, scroll the board independently and keep the chat input accessible. Never crop a benefit or a warning to fit a screen.

### Applying the scale across screens

| Surface | First thing to read | Secondary information |
| --- | --- | --- |
| Sidebar and header | 22 px wordmark next to the mark | 13 px navigation, 12 px session metadata and 11 px section markers |
| Auto chat | 20 px question on desktop, then the message box | 14 px instructions, 16 px titles in the optional sample gallery, 12 px tools |
| Product, Strategy, Storyboard, Review | 16 px product or section title | 14 px step, 12 px counter, 14 px copy and actions. Use 12 px for timing. |
| Assistant | 14 px Medium title and 14 px Regular messages | 12 px model and suggestions. Keep the composer toolbar in one row. |
| Explore markets, channels and templates | 18 px workspace title, 16 px group titles | 14 px item labels and 12 px destinations |
| Product library, new campaign and market versions | 18 px workspace title, 16 px product groups | Standard body text for fields and 13 px controls |
| My projects, delivery and editor | 18 px workspace heading, 16 px dialog title, 14 px editor group label | 14 px project names, 12 px metadata and compact tools. Align cut previews and action buttons even when a label wraps. |
| Account, tools, skills, models, credits, history, cost and settings dialogs | 16 px title | 14 px group labels and values, 12 px supporting text |

**Brand placement.** The [Pitchwick symbol](public/mark.svg) pairs a forward-leaning P with a play triangle in the counter. Use the lime mark on a dark surface beside the Pitchwick wordmark. Use one Pitchwick mark in the upper-left navigation. On phones it stays inside the navigation drawer. In the standalone editor it lives in the top bar. Keep the Assistant header and every reply free of brand marks in both modes. Name each speaker for screen readers.

**Header spacing.** Keep the step name and count 8 px apart above the working surface. Align the sample status at the opposite edge. On desktop, line up the step label with the Assistant title. Keep the model selector beside the title. Desktop and mobile share the same scale in both interface languages.

## Account access

Keep the account control in the upper right of both the workspace and editor. Opening the account dialog in the editor pauses playback. Keep the sign-in and sign-out actions available in the same location across both creation modes.

| State | What the seller sees |
| --- | --- |
| Guest | When sign-in is available, show a nonblocking prompt next to **Sign in** on the first workspace visit in a tab. **Continue as guest**, Escape or clicking elsewhere dismisses the reminder. Keep **Sign in** visible. |
| Signing in | Use a 16 px dialog title. When local accounts are enabled, show labeled username and password fields, a password visibility button, one primary action and a link to **Create account**. Show Google only when configured. Place errors next to the form. |
| Creating an account | Explain that the account belongs to this installation and guest drafts stay separate. Show the username and password requirements beside the fields. Clear the password when switching forms. |
| Signed in | The name or initial opens **My account** with the full identity, provider and **Sign out**. Warn about unsaved work before switching. |
| Session changed | After verifying the session, announce sign-in or sign-out with a four-second status message. On expiry or an identity change in another tab, offer **Reopen workspace**. |
| Service unavailable | Explain that sign-in is unavailable and offer **Continue as guest**. |
| Offline file | Show **Offline** or its account icon. Explain that sign-in requires the local server. Keep guest projects available. |

Keep guest and account histories separate. Signing out opens the guest workspace. Returning to an account in the same browser profile on the same origin restores its saved projects and conversations. The account does not sync drafts across devices.

Limit the reminder to 304 px and the dialog to 414 px. Let the dialog scroll inside the viewport. Use a visible focus ring and allow Escape to close the dialog when no request is pending. Reserve the red outline for **Sign out** and use a teal primary button for signing in.

## One brief, two paths

**Navigation.** Put **Home** first under **Workspace**. The house, wordmark and Cross-border breadcrumb open the same market explorer. Follow Home with **Auto chat**, **Cards**, **Tools**, **Templates**, **Market versions**, **Product library**, **My projects** and **Delivery**. Highlight the current page. Keep **New chat** above this list so sellers can start a fresh draft from any workspace page.

**Entry and return.** A plain workspace URL opens Auto with the current draft when available. **New chat** opens an empty Auto conversation. A link with `?mode=cards` opens the board. Refreshing a mode-specific URL keeps that view. Opening an entry in **My sessions** restores its saved mode.

| Surface | Main action | State to preserve |
| --- | --- | --- |
| Auto chat | Paste an Amazon URL or enter a name and features. Refine a shot in conversation. | Brief, photos, destination, turns and edits in this browser |
| Cards | Move through Product, Strategy, Storyboard and Review alongside chat. | The same session, with the active step and edited shots |
| Explore markets | Compare localized sample copy and layouts for other destinations. | Separate market versions with independent price fields |
| Tools and Tasks | Inspect the payload, confirm a quote and consult the receipt. | The test ledger, run ID and quoted settings |

**Auto** and **Cards** share a two-button selector inside the composer, beside Send and on the same line as the tools. Both labels remain visible. Use a solid green fill and `aria-pressed` for the current mode. In Auto, center a single conversation with a bottom composer. Hide the four steps and the side panel. Keep sample products behind **Try a sample product** until requested. A seller can submit facts and revise a single shot without opening Cards.

![A seller revises one line of a four-shot draft in Auto chat](https://cdn.jsdelivr.net/gh/liaowu-alex/pitchwick@3e852c87ea29b106100f7ebe95111e309a0d5edf/docs/images/auto-chat-en.png)

In Cards, the existing conversation moves to the right. Preserve the product, photos, unsent message, settings, shot edits, history and current step. Switching to Auto with a complete brief and no script can draft the first four shots locally. Wait if there is an unsent message or pending link. Never replace a partial script or send a paid request when changing modes. The sidebar separates **My sessions** from **Sample chats**. Credits and task history stay in the top bar.

Four small buttons next to the selector in Cards open Product, Strategy, Storyboard or Review. Give each button an accessible name and a tooltip. The active button has a mint background, a thin inset border and `aria-current="step"`. Disable steps that require missing data. The page heading shows the current step and position. Keep the next action below the results.

![An example product with a photo gallery, benefits, proposed direction and a persistent chat composer](https://cdn.jsdelivr.net/gh/liaowu-alex/pitchwick@3e852c87ea29b106100f7ebe95111e309a0d5edf/docs/images/cards-en.png)

### What belongs on each card

1. **Product** shows the available product photos and selected selling points. Preview a photo with a click, then browse by thumbnail or arrow keys. Compare Amazon highlights with the source under **Check original listing**. Put the editable form behind **Edit product**. Show **Sample preview** on an empty board. Only **Use this sample** adopts FIZZ. Submitting a real brief must never pick up the preview photos or claims.
2. **Strategy** shows the selected skill, the suggested shot order and timing, the model preset and a preview of the opening. Changing the lead feature preserves the original list order. Each channel has a pacing profile. The four suggested durations scale to the selected preset. The [board logic](src/board.ts) rounds cumulative boundaries to tenths of a second.
3. **Storyboard** pairs each editable line with a suggested image when photos are available. A direct edit or a targeted chat command changes only the selected line. Keep earlier versions collapsed in the conversation. Going back and forward preserves unfinished lines. Wait for an explicit rebuild before replacing a draft after a strategy change.
4. **Review** shows the current four shots and test settings. At a container width of 645 px or more, arrange the shots in two columns with equal-height rows. Opening this page never confirms a test. Keep the review action unavailable when a shot is missing or settings have made the script stale. The quote dialog lets the seller inspect the JSON and test cost before confirmation. Suggested photo placement and timings are visual planning aids. The request carries the ordered asset IDs, copy and overall video settings.

![A request to lead with the second benefit updates the product card](https://cdn.jsdelivr.net/gh/liaowu-alex/pitchwick@3e852c87ea29b106100f7ebe95111e309a0d5edf/docs/images/conversation-en.png)

![A single chat edit next to the four editable shots](https://cdn.jsdelivr.net/gh/liaowu-alex/pitchwick@3e852c87ea29b106100f7ebe95111e309a0d5edf/docs/images/storyboard-en.png)

![Reviewing four shots and the handoff settings before requesting a quote](https://cdn.jsdelivr.net/gh/liaowu-alex/pitchwick@3e852c87ea29b106100f7ebe95111e309a0d5edf/docs/images/review-en.png)

## Destination controls

| Target market | Channel |
| --- | --- |
| ![Market menu showing the country, local language and currency](https://cdn.jsdelivr.net/gh/liaowu-alex/pitchwick@3e852c87ea29b106100f7ebe95111e309a0d5edf/docs/images/market-picker-en.png) | ![Channel menu showing the platform, placement and aspect ratio](https://cdn.jsdelivr.net/gh/liaowu-alex/pitchwick@3e852c87ea29b106100f7ebe95111e309a0d5edf/docs/images/channel-picker-en.png) |

Use the same [market and channel components](src/MarketPickers.tsx) in both composers, Product details and market planning. The [market catalog](src/markets.ts) owns the labels, languages, currencies, platform names and ratios.

- **Target market** shows a small flag and the country name. Expand it to compare the campaign languages and currency codes. In a narrow composer show the flag alone and retain the country name for assistive technology and in the open list. Keep US and UK English distinct.
- **Channel** shows the platform icon and name. Expand it to compare the placement and aspect ratio. Use a consistent column for the numeric badges. A channel ratio and the duration selected in Model describe different settings.
- **Samples** start with their own destination. If the user selects a market or channel, update the corresponding sample labels and the resulting brief together. Keep explicit settings on import unless the prompt names a new destination.
- **Revisions** to the campaign target or skill invalidate the previous storyboard for handoff. Keep earlier turns available. Changing video settings alone preserves shot edits and requires a new quote.

### Menu construction and behavior

The [shared picker](src/Picker.tsx) adapts BoardUI Select to React Aria Components. Use a button, a named listbox and single-select options. Keep the collapsed control compact and give the open list enough space for a second line. Use the same behavior for the interface language, model settings, brief language and delivery version.

| State | Treatment |
| --- | --- |
| Closed | White surface, inset hairline, 10 px corners, selected name and down chevron |
| Open | Mint trigger, rotated chevron, 7 px gap to the panel |
| Hover or keyboard navigation | Neutral row fill. Keyboard focus adds a visible ring and does not change the selection while the list is open. |
| Selected | Mint row, dark teal text and a checkmark. Keep the trailing slot reserved on every row. |
| Disabled | Keep the value readable. Disable resolution when the preset offers only one size. |
| Dismissed | Escape cancels the open list. Pressing the trigger again closes it. A click on another picker opens that list in one action. |

Use a 306 px panel for markets and channels, 186 px for interface language and the width of the trigger for field menus, with a 174 px minimum for those fields. Cap every panel at the viewport width minus 20 px. Use 17 px corners, 7 px inner padding and 10 px row corners. Anchor to the trigger and flip above it when there is more room. The list scrolls independently with a 328 px height cap.

The composer uses compact 34 px triggers with no chevrons. Keep the list labels, checkmarks, focus treatment and accessible names when the closed controls collapse to icons.

Within a native dialog, mount the list in the dialog's fixed overlay layer. Keep the surrounding dialog usable and preserve its scroll position. Escape closes the list before it closes the dialog. Use arrow keys or type a name to navigate, Enter to commit and Escape to cancel.

## Skills and model choices

![A strategy with the selected skill, opening copy and video preset](https://cdn.jsdelivr.net/gh/liaowu-alex/pitchwick@3e852c87ea29b106100f7ebe95111e309a0d5edf/docs/images/skills-en.png)

A skill changes how the story opens. Open the same eight-choice dialog from the skill icon in the composer or from the selected skill on the creative direction card. Show one sentence explaining the current choice. Keep creative instructions optional. A creator review must never invent personal experience or product claims.

![Separate video and chat model settings](https://cdn.jsdelivr.net/gh/liaowu-alex/pitchwick@3e852c87ea29b106100f7ebe95111e309a0d5edf/docs/images/models-en.png)

The video controls use [one shared preset catalog](server/video-presets.json). Expose only valid resolution and duration combinations. Repeat the chosen model, resolution, duration and channel ratio before confirmation. Label the handoff **Test only**. A successful test produces a receipt and a test credit entry. It does not produce a video.

Both views start with **Local planner**. Only list external model IDs configured by the server. Explain when a provider will receive text and may charge fees. Keep that choice in memory for the conversation. A new conversation or reload defaults to the local planner.

## Visual system

| Role | Implementation |
| --- | --- |
| Canvas and rail | A restrained mint and cool blue wash behind Auto chat, a neutral `#f5f7f7` board and white assistant panel, rail `#f7f9fa` |
| Surfaces | White composer and cards with a thin cool border. Raised menus cast a short and a soft shadow. Dialogs add a dim backdrop. |
| Text | MiSans with system fallbacks. Primary picker text `#1b3335`, secondary `#5a6e73`. Use 14 px for options, 13 px for triggers and 12 px for metadata. |
| Selection | `#086250` on `#e9f7f0`. Show both the fill and a checkmark. Focus rings use a solid inner edge and a translucent outer edge. |
| Icons | Lucide for actions, local platform marks and 3:2 SVG flags. Use 21 px flags in triggers and 30 px in lists. |
| Layout | Limit Auto chat to an 855 px composer. Center the cards in a column up to 970 px wide. Give the assistant 29% of the viewport, clamped to 400–464 px. Each column scrolls independently. |
| Numbers | Use tabular digits for ratio badges. Label credits as test credits and show the balance before and after a confirmed spend. |
| Editor | Use `#131417` behind the stage, `#1b1c20` for the tool panels and `#b9f57c` for the primary action. Keep the preview, playback controls and timeline visible together. |

### Motion and smaller screens

The menu entrance adapts React Bits AnimatedContent with GSAP. Animate the inner surface once, from 5 px toward the trigger, scale 0.985 and opacity 0.4 to the resting position, scale 1 and full opacity. Use 160 ms with `power2.out`. Rotate the chevron in 160 ms and change row fills in 120 ms. Keep positioning on the outer layer, allow input immediately and leave list scrolling native. Respect reduced motion by skipping the entrance and the picker transitions.

Use the viewport for major layout changes and the composer’s own width for its toolbar. This keeps the narrow Assistant usable even on a wide desktop.

| Viewport width | Layout change |
| --- | --- |
| Up to 1150 px | In the editor, collapse the account control to its icon or initial. Keep its accessible name. |
| Up to 1080 px | Move workspace navigation into the **Menu** drawer. |
| Up to 1000 px | In the editor, move the side panels into drawers. Keep playback and the timeline on screen. |
| Up to 810 px | Dock the composer below the cards. Show a short preview of the latest reply and let **Chat** expand the conversation. At heights up to 510 px, hide that preview and the Assistant header’s planner shortcut. |
| Up to 740 px | Give picker options a minimum height of 46 px. |
| Up to 690 px | Use a 53 px workspace header. Keep the **Sign in** label or account initial. Use 16 px input text for account forms and Auto chat. |
| Up to 670 px | Move editor navigation below the timeline. Truncate the project title first. Leave distinct controls for undo, redo, language, export and account. |
| Up to 390 px | Keep the workspace **Sign in** label and hide its leading icon. |

At heights up to 430 px, hide the decorative menu heading and keep the accessible label.

| Composer content width | Controls on the same row |
| --- | --- |
| Up to 800 px | Drop the format summary and show skill and model as icons. |
| Up to 612 px | Show the market flag and channel icon without visible names. Keep full labels in the menu and for screen readers. |
| Up to 392 px | Reduce spacing around **Auto** and **Cards**. Keep both names, the four step icons in Cards and Send together. |
| Up to 351 px | In Cards, move photo upload into **Product details**. |
| Up to 328 px | In Cards, also use **Product details** for market and channel. |
| Up to 280 px | Allow horizontal scrolling if controls no longer fit. |
| Up to 259 px | In Auto, move photo upload into **Product details**. |

| English, 390 px | Simplified Chinese, 390 px |
| --- | --- |
| ![Product brief and single-row composer on mobile](https://cdn.jsdelivr.net/gh/liaowu-alex/pitchwick@3e852c87ea29b106100f7ebe95111e309a0d5edf/docs/images/cards-mobile-en.png) | ![The same board with Chinese interface labels](https://cdn.jsdelivr.net/gh/liaowu-alex/pitchwick@3e852c87ea29b106100f7ebe95111e309a0d5edf/docs/images/cards-mobile-zh.png) |

## Verification before release

1. Confirm Home is first. From Cards, choose New chat. Check that Auto opens with a single conversation and no step icons. In Auto chat, open both menus in turn. Check the selected row, keyboard navigation, second-click dismissal and outside clicks.
2. Choose Japan and Amazon. Switch to the first card and reload. Verify the same destination, then inspect a sample and its request.
3. Open Product details. Expand a menu near the lower edge and press Escape once. Check that the dialog stays open and the previous value remains.
4. Check 320 px, 390 px and short landscape viewports. Confirm that United Kingdom and Instagram Reels fit and that the last row can scroll into view. Repeat with reduced motion.
5. Open Model, review duration and resolution, then cancel. Check the test balance. Navigation and selection alone never charge credits.
6. Start with a blank board and paste a product with a name and two features. Check that it has zero sample photos. Try the FIZZ sample separately, send “Focus on feature 2”, then manually edit shot 1 and send “Change shot 2 to Look at the tiny bubbles.” Return to Auto chat and reload. Both lines must survive.
7. Check the 22 px wordmark and the 14 px Medium step label together. Send a message, switch modes and confirm the only Pitchwick mark stays in navigation. Inspect the rendered MiSans faces for a heading, message, button and caption in both languages. Check that the toolbar stays on one line and both columns align at 1440 × 870 and 1920 × 1080.
8. In an isolated local preview, save a guest draft, create a local account and save a different draft. Sign out, check the guest draft, then sign back in and check the account draft. Verify the status messages and the offline guest label. At 320 px, open the editor and confirm that the language, export and account buttons remain separate and usable.
9. Run `npm test` and `npm run portable`. Include this guide, both README files, referenced images, the shared preset catalog and license notices in the release. The [documentation test](tests/design.test.mjs) checks the local guide links. Browser checks remain manual.

## Source and attribution

[Picker styles](src/picker.css), [composer and history](src/studio.css), [board components](src/CampaignBoard.tsx), [board layout](src/board.css), [workspace layout](src/workspace.css), [account controls](src/account.css) and [editor layout](src/style.css) define the implemented values. The interaction references are [BoardUI](https://github.com/BoardUI/boardui) Select and [React Bits](https://github.com/DavidHDev/react-bits) AnimatedContent. Pitchwick adapts them to its own content and styling.

Bundled notices cover [BoardUI](public/licenses/BoardUI.txt), [React Bits](public/licenses/ReactBits.txt), [React Aria](public/licenses/ReactAria.txt) and [country-flag-icons](public/licenses/country-flag-icons.txt). GSAP supplies the animation runtime. The standalone build embeds the notices and runs the menus without a CDN.
