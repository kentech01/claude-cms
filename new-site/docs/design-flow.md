# Website Design Flow

Use this as a component-by-component design and frontend brief for a polished homepage. Define the audience, the decision visitors need to make, and the main action before selecting the sections. Carry the project’s own voice, colors, type, photography, and shapes through the build.

The dimensions and timings are **starting values for a new build**. The worked positions use a **1440 × 900 CSS px** canvas with no safe-area insets. Tune the values against real copy and media.

## Contents

- [Page composition and positions](#1-page-composition-and-positions)
- [Grid, spacing, typography, and colors](#2-grid-spacing-typography-and-colors)
- [Navbar and responsive menu](#3-navbar-and-responsive-menu)
- [Hero and first scroll](#4-hero-and-first-scroll)
- [Sections and components](#5-sections-and-components)
- [Images, video, and icons](#6-images-video-and-icons)
- [Motion and animation](#7-motion-and-animation)
- [Responsive layouts](#8-responsive-layouts)
- [Build examples](#9-build-examples)
- [Build order and final checks](#10-build-order-and-final-checks)

## 1. Page composition and positions

| Section | Position and composition | Visitor’s decision |
| --- | --- | --- |
| Header | Above the opening, spanning a wide central frame. Logo left, links across the middle, main action right. | Can I find the part I came for? |
| Opening | A wide photographic, video, or product-led composition. Place the title and main action in the clearest part of the frame. | What is this, and is it relevant? |
| Introduction | Start at the same gutter as the opening copy. Put the main statement first, with context or a compact fact row below. | Whom is it for, and what makes it useful? |
| Offering | Usually a split feature or a two- to three-column grid in the main container. | Which service, feature, or option fits my need? |
| Proof | Near the claim it supports. Use a wide example, a short metric row, a testimonial, or a project gallery. | Can I trust this to work for me? |
| Story or process | Give one sequence, product idea, or case study more room. A sticky anchor or surface change can mark it as a distinct chapter. | How does the work happen, or what changes for me? |
| Closing action | One prominent panel with a benefit, primary action, and the practical next step. | What do I do now, and what happens afterward? |
| Footer | Last in the document, with clear groups for the brand, navigation, and contact. | Where do I find a practical detail or return to an earlier section? |

Sections can change order to match the decision. For a services site, place a concrete project beside the services it demonstrates. For a product site, let the main workflow lead into proof. For an event, put time and place in the opening, then move to the programme and the booking action.

### Worked desktop positions

Use the same main gutter through the content. Allow full-width media, background transitions, and scroll tracks to extend beyond that gutter while keeping their text aligned to it.

| Element | At 1440 × 900 | Alignment rule |
| --- | --- | --- |
| Main content gutter | About **60 px** from each side | `clamp(20px, 4.2vw, 72px)` |
| Interior content width | About **1,319 px** | Shell width minus both gutters |
| Full opening media | **x0, y0, w1440**, up to **900 px** tall | Cover the opening frame and place text above it |
| Header at top | **x16, y14, w1408, h64** | Center horizontally with a 16 px minimum edge |
| Header after scroll | **x170, y14, w1100, h58** | Same top anchor and smaller max-width |
| Hero two-column text | First column starts near **x60**, second near **x878** | `1.5fr / 1fr` with a 64 px gap in this example |
| Bottom of the hero content | Near **y837** for a 900 px opening | `clamp(32px, 7vh, 88px)` bottom inset |
| Normal section padding | About **72 px** above and below | `clamp(56px, 8vh, 120px)` |
| Full-bleed gallery | First card starts near **x60**, following cards can extend to the viewport edge | Full-width track with the shell gutter applied as track padding |

Use natural content height through the main scroll. A longer title, more detail in a card, or a wider language translation should expand its section. Hold a fixed aspect ratio only where the section needs a stable image or video frame.

### Layer order

| Layer | Sample level | What it contains |
| --- | ---: | --- |
| Main media | `0` | Poster, film, static product shot, or decorative shape |
| Media treatment | `1` | Gradient, optional texture, scroll shade |
| Hero content | `2` inside the hero | Heading, actions, metadata, and film control |
| Incoming content | `3` relative to the hero | First surface that can overlap the lower part of the opening |
| Persistent phone action | `40` | Single bottom CTA for projects where its presence helps |
| Mobile menu | `55` | Disclosure panel immediately below or behind the bar |
| Header | `60` | Brand, navigation, main CTA, and menu trigger |
| Modal | Browser top layer or a dedicated upper layer | Media viewer, short form, or focused dialog |

Give the hero its own stacking context so its internal overlays stay below the incoming content. Place sticky elements in ancestors that permit their intended scroll behavior.

## 2. Grid, spacing, typography, and colors

### Grid and spacing

| Element | Starting specification | Detail |
| --- | --- | --- |
| Content shell | `max-width: 1480px` including side padding | Center it and expand each gutter for the relevant safe area |
| Reading column | `60–68ch` body text, `36–46ch` lede | Use shorter lines beside a visual or in a card |
| Main split | `5fr / 7fr` or `1fr / 1fr` | Give more width to the element that needs it. A screenshot, map, or long explanation may need the larger share. |
| Split gap | `clamp(24px, 4.5vw, 72px)` | Keep the text and visual comfortably distinct |
| Card grid gap | `16–28px` | Keep column gaps consistent inside the same group |
| Card inset | `24–32px` desktop, `18–24px` narrow | Pick padding that leaves room for content at the smallest width |
| Page spacing | Base steps of `4, 8, 12, 16, 24, 32, 48, 64, 96px` | Use smaller gaps within a group and larger ones between different topics |
| Card radius | Example `24px` large panel, `16px` inset media, `12px` field | Adjust these together to suit the brand. For an inset image, use a smaller radius than its parent. |
| Elevation | For a quiet card, a thin line or shallow shadow. For a raised panel, a longer low-opacity shadow. | Save deeper shadows for overlapping surfaces, floating controls, and dialogs |

At the section head, keep a short label near its title if it helps orient the reader. Allow about **12–20 px** between label and title, **12–20 px** before the introduction, and **32–56 px** before the content grid. Where the heading and lede form a split, align them to a common bottom edge. Stack in reading order at narrower widths.

### Type system

Select a primary font that suits the project. Instrument Sans or Inter can handle editorial and interface roles in a neutral starting design. A second display face can suit a more expressive brand if the two families have distinct roles. Use real heading elements and let the visual treatment follow the content hierarchy.

| Role | Example size | Line-height | Weight and treatment |
| --- | --- | --- | --- |
| Hero H1 | `clamp(2.625rem, 6.2vw, 5.875rem)` | `0.98–1.06` | 600–700. Aim for one to three deliberate lines. A starting track of `-.03em` works for many display sans faces. |
| Main section H2 | `clamp(2rem, 4.6vw, 4.5rem)` | `1.02–1.12` | 600–700. Keep the shape readable when a heading breaks into two lines. |
| Large card H3 | `clamp(1.375rem, 2.2vw, 2rem)` | `1.12–1.2` | 600–650. Leave form fields and icons room for taller headings. |
| Compact card or form heading | `18–22px` | `1.2–1.35` | 600–650. Anchor a small action, selection, or explanation. |
| Lede | `17–21px` | `1.4–1.55` | 400–500. Limit line length before lowering font size. |
| Body | `16–18px` | `1.5–1.65` | 400. Use the same body rhythm across cards and sections. |
| Navigation, buttons | `14–16px` | `1.2–1.4` | 500–650. Keep action labels short enough to fit the available width. |
| Labels and metadata | `12–14px` | `1.35–1.5` | 500–600. Use uppercase and tracking for a short category only where it aids scanning. |
| Numbers | `clamp(2rem, 5vw, 4.75rem)` | `0.95–1.1` | 600. Use tabular figures for animated counts, timelines, or comparable numbers. |

Check the same page with its real longest headline, navigation link, and button text. Keep a robust system-font fallback and load only the font weights in use. Reserve strong size changes for information that should read first.

### Color and surfaces

The sample colors below show the roles a palette should cover. Replace them together with colors from the project’s identity, then validate text, links, and controls in each surface and state.

| Role | Sample value | Placement |
| --- | --- | --- |
| Page background | `#F4F5F7` | Main reading surface |
| Card surface | `#FFFFFF` | Cards, form, or isolated content group |
| Main text | `#19212F` | Headings and regular body text |
| Secondary text | `#596375` | Metadata, hints, and supporting copy |
| Divider | `#DCE1E8` | Rules and nonessential card edges. Use a stronger field border when it carries meaning. |
| Dark section | `#111A2C` | Story, opening overlay, or closing panel |
| Text on dark | `#F7F9FC` / `#C1CDDE` | Headline and supporting copy on dark |
| Primary action | `#3158BF` / `#24469E` | Primary action default and hover, with light text |
| Focus | `#3158BF` on light, `#ACBEFF` on dark | Visible ring around keyboard-focused targets |
| Feedback | `#166148` for success, `#A8293D` for error | Pair the color with a clear message and, when helpful, an icon |

Use a plain or softly tinted surface behind longer text. Bring texture, glow, or a gradient into larger surfaces where it supports separation. Keep any decorative paint behind the content and give media overlays enough depth to carry legible copy through the entire clip. Match dark and light control variants to their surrounding surface.

## 3. Navbar and responsive menu

### Placement, sizing, and states

| Property | On entry | After scroll | Narrow screen |
| --- | --- | --- | --- |
| Position | Fixed, centered, `14px + safe area` from top | Same anchor | Same anchor with at least 12–16 px on each side |
| Width | Up to **1420 px** | Up to **1100 px** | Viewport width minus side insets |
| Height | **64 px** | **58 px** | About **58–64 px** with a **44 px** menu target |
| Logo | Image or wordmark in a 36–44 px high slot | Subtle reduction if useful | Fit within a 32–40 px slot and retain a clear home link |
| Links | 4–6 links with **16–28 px** gaps | Preserve link order and alignment | Replace inline links with the menu trigger when content stops fitting |
| Main action | 44 px high compact CTA | Retain a generous hit area | Place in the menu, or in the visible bar when it can fit comfortably |
| Surface | Tonal fill, translucent tint, or quiet border | Increase opacity over busy content | Use a stable surface while the menu is open |
| Edge detail | Radius around **16–24 px** and a fine border where needed | Same shape | Match the menu’s top edge to the header |

- **Layout.** Use a single row with logo, navigation, and action as distinct groups. Give the logo and action stable widths. Use flexible space around the link group and account for the widest label before choosing the breakpoint.
- **Glass variant.** Start with a tint that can carry the text across both the lightest and darkest hero frame. A **12–18 px** backdrop blur is enough to soften the surface. Increase opacity on scroll and use a legible solid fallback.
- **Scroll trigger.** A page-start threshold of **60–80 px** works as a simple starting state. An observed marker near the end of the hero can trigger a less frequent state change. Use a threshold or marker with a stable boundary so small trackpad movements keep the bar steady.
- **Active link.** Use a clear text or underline state. To track in-page sections, update the current link when its section crosses roughly **40–50% of the viewport**. Allow short sections to become current as they pass that reading line. Expose an appropriate `aria-current` value where used.
- **Anchors.** Give the destination clearance equal to the top inset plus the header height and about **16 px** of breathing room. Set a single anchor offset on the scroll container or individual target. Preserve addressable fragments if readers need to link to a section.

### Menu disclosure and persistent action

The toggle stays in the header. Give it a descriptive label, `aria-expanded`, and `aria-controls`. Open a panel below the bar in the normal tab sequence. A panel visually behind a floating bar should keep a header-sized spacer so the first link stays visible. Put about **16–24 px** of horizontal padding in the panel and make link rows at least **44 px** high. Its max height should follow the available viewport height, with internal scrolling for long menus.

| State | Appearance and behavior |
| --- | --- |
| Closed | Menu trigger is visible. Panel is hidden and its links are out of the tab order. |
| Opening | Reveal the panel with a short fade and an 8–12 px slide. Change a simple menu mark to a close mark or update the label. |
| Open | Links stack in reading order. The main action sits at the end with a separator or spacing. If the menu covers the full page as a modal, contain focus and restore it on close. |
| Closing | Escape closes and returns focus to the button. Link activation closes and allows the requested navigation. Clean up the mobile state when resizing back to the desktop menu. |

If a bottom action helps the primary journey, use a single pill or compact bar about **48–52 px** high. Leave **12–16 px** above the bottom safe area. Introduce it after the hero action leaves view. Hide it during an open menu, inside the final action section, or near a form footer it could cover. The same operation should be accessible from the main page.

## 4. Hero and first scroll

### Opening elements

| Element | Desktop | Phone |
| --- | --- | --- |
| Media frame | Immersive opening around `85–100svh`, or content-sized split for product screenshots | Use a shorter or flexible height when needed to fit the offer and CTA. Art-direct the crop for the phone. |
| Title block | Bottom-left for an image-led frame. Left or right of the image for a split hero. | One text column, keeping the headline and action close |
| Supporting line | Beside the title in a broad hero or directly below it where the reading order is clearer | Below the title. Prefer the strongest sentence. |
| Primary and secondary actions | Adjacent, with the primary prominent. Use about 8–12 px between controls. | Wrap or stack at the smallest width. Keep the main action first. |
| Context line | Date, location, platform, availability, or key qualifier below the main row where relevant | Keep the most helpful detail. Wrap within the shell. |
| Media control | Visible at a lower corner, around **44 px**, away from the CTA group | Keep it reachable and ensure its label and focus indicator remain visible |

For a full-bleed visual, place the poster or film at the bottom of the stack and build contrast with a directional overlay. A lower text layout can use a gradient beginning softly around the middle and growing toward the bottom. A split with text on the left may need a horizontal gradient instead. Evaluate the copy against the busiest and brightest frames. Keep text and actions as real UI layered over the media.

### Handoff into the first section

Choose where the overlap begins and ends. In a pinned version, the opening stays temporarily in place while the next surface moves upward in normal document flow. Let the incoming surface cover the video. Round its leading corners only if the language of the page uses rounded panels. Keep a solid surface under the first block of text as it enters.

Keep the title and actions legible through the readable part of the handoff. Fade the decorative layer or move it a few pixels to create depth. When the media is substantially covered, pause it. Use a simple unpinned section boundary for short screens and for reduced motion. See [the scroll animation recipe](#hero-handoff-recipe) for the motion values.

## 5. Sections and components

### Introduction, facts, and proof

| Element | Position and proportions | Behavior |
| --- | --- | --- |
| Intro statement | At the shell gutter. Use about `16–20em` of measure for a big statement, or a typical reading width for body text. | If it reveals on scroll, move a whole line or sentence at a time. Keep it readable as the next text comes into view. |
| Context and facts | Example `1fr / 1.25fr` split, context left, up to three facts right. Separate the facts with fine rules and value-to-caption spacing. | Stack the context above facts at narrower widths. Use fewer facts per row as their captions wrap. |
| Feature or service cards | Two or three equal tracks when the content is comparable. Use a front-loaded headline, a short body, and one relevant action. | For a linked card, use one clear focus target. For cards with multiple actions, give each control its own accessible label. |
| Large case study | A broad `5fr / 7fr` split or wide cover with title, result, and action. | Lead the details with a useful outcome and link to the full work when available. |
| Testimonial | Set the quote in a readable column with attribution and role below it. An image can sit alongside or behind it with a gradient. | Keep the quote readable at the smallest crop, and preserve the relationship to the claim it supports. |
| Metrics group | Use 12 columns for an asymmetric desktop grid. A lead metric may occupy 4–5 tracks and two rows. The remaining items can span 3–4 tracks. | Use one label and a short unit per metric. Keep the real value and scope visible when motion is off. |

For a main image card, put a landscape crop at the top, then a title, a summary, and an optional action. An inset starting around **10–14 px** leaves a thin band of the card surface around the image. Full-bleed image cards can use the parent radius with clipped overflow. Keep headings aligned across neighboring cards when visitors need to compare them. In a display grid of varied proofs, let each card’s dimensions reflect its content.

In a 12-track facts grid, one example uses a lead card spanning five tracks and two rows, with support cards of four and three tracks beside it in row one. Row two reverses the support spans to three and four. On phones, make the lead card full width and give shorter facts one of two tracks where their labels fit. Keep a unit with its number as it wraps.

### Story, process, or feature chapter

Use a distinct section when an idea genuinely needs extra room. A desktop chapter can use **`1fr / minmax(300px, 34%) / 1fr`** with a sticky heading in the center and cards on either side. At the example canvas a **48 px** column gap yields about **387 / 448 / 387 px** tracks. Pin the headline in the readable area below the header, and offset the second card stack by about **12–20vh** to keep the layout from moving as a single wall of content. Use **64–144 px** vertical card spacing and about **86–100%** of the track for the cards. Place the final action at the chapter’s end with clearance from the pin.

A more linear chapter can use a left sticky heading and right column of ordered steps. Pair each step with a short line of context and one image or diagram if it helps. On mobile, place the heading first and each step directly below it. Arrange the DOM in meaningful reading order even when CSS places the items on alternating sides of the desktop heading.

### Gallery and media viewer

| Property | Working detail |
| --- | --- |
| Track position | Start the first item at the shell gutter and let the track continue past the right edge. Use a visible portion of the next card as a scroll cue. |
| Desktop card | `clamp(280px, 38vw, 620px)` wide is a useful starting range. Choose a ratio such as `4 / 3` or `6 / 5` for a gallery cover. |
| Phone card | About `min(84vw, 420px)`, or a stacked list if the content benefits from side-by-side reading. Make the chosen crop generous enough for metadata. |
| Card composition | Media cover behind, category or date near the top, title near the bottom, and action close to the title. Keep the metadata concise within a stable content region. |
| Controls | Show previous and next buttons near the section heading or track edge. Use **44–52 px** hit areas and visible disabled styling at either end. A thin progress indicator is useful for a longer row. |
| Navigation | Support native horizontal scroll and touch. Advance to the next item via control or keyboard. Keep track position and arrow states in sync after resize. |
| Media viewer | Open the related video or image in a labelled dialog. Give video its natural aspect ratio and handle short screen heights with dialog scroll. Load an external player on activation. |
| Close and return | Close with a visible control and Escape. Restore focus to the opening card and stop media when the viewer closes. |

### Buttons, fields, and secondary states

| Component | Starting size and treatment | States to design |
| --- | --- | --- |
| Primary button | **48–54 px** high, **20–26 px** horizontal padding. Use the highest-emphasis fill on its surface. | Default, hover, focus, pressed, disabled, loading |
| Secondary button | Same height and padding. An outline or quiet tonal fill can distinguish it. | Default, hover, focus, pressed |
| Icon button | **44–48 px** hit area with an **18–22 px** icon. Add a label for assistive tech. | Default, hover, focus, active, disabled as applicable |
| Text link | Underline or another clear link treatment where it sits within copy | Default, hover, focus, current state for navigation |
| Tag or badge | **26–34 px** high when pill-shaped. Use a short label with a clear informational purpose. | Status variations with readable text |
| Field | **48–54 px** high, label above, hint next to the field it explains. Use a visible border or background difference. | Idle, focus, filled, invalid, disabled, optional help |
| Disclosure | Full-width question or section title with an icon on the far edge | Closed, open, focus. Keep expanded state available programmatically. |
| Loading, empty, error, success | Use reserved space for a short status message. Preserve stable headings and actions. | Explain the next available step, especially retry or edit. |

Place a closing CTA after the content gives visitors enough context to act. In a two-column panel, keep the benefit and explanation together and give the action or form its own clear area. Stack the message before the action on narrow screens. In a short form, show the label, supporting hint, and error together and preserve entered values after a recoverable error. Use a progress indicator when a longer form is truly divided into steps.

### Optional content modules

| Module | Layout and details | Responsive and interactive states |
| --- | --- | --- |
| Agenda or ordered schedule | Day or phase on one side, times and entries on the other. Give the time a stable column around **4–5em** and use separators between entries. | Stack the date above the entry list. If a filter is useful, keep its selected state visible. When details are pending, use a short status panel with the available next action. |
| Expandable details | Put one concise question or title in a full-width row with a trailing icon. Use about **16–24 px** of inner padding. | Open directly below the trigger and update its expanded state. Keep a visible focus outline, and read the expanded content before reaching the next row. |
| Clients or partners | Show approved marks in cells with consistent optical size and room around each logo. A starting cell is **160–210 × 72–96 px**. | Let the row wrap, stack, or scroll naturally on narrow screens. Use a moving rail only when the marks remain legible and there is an easy way to pause. |
| Campaign or enquiry panel | Use around `1.1fr / 1fr` for the message and supporting steps. Add one action group and a consistent sequence of short rows on the second side. | Stack message, actions, and steps. Reserve status or deadline information for something that changes the visitor’s decision. |

### Secondary action page

A dedicated quote, booking, or application page can use a narrower **1160–1240 px** shell and a compact fixed or sticky bar with a clear return link and one target action. Start with a shorter introduction and the key details, then show what the visitor needs to prepare. A desktop form section can use a **2fr / 3fr** split with instructions beside the form. On phones, put essential instructions above the form and supporting notes below it.

For a form with meaningful steps, show the current step and total next to a **3–4 px** progress track. Put related inputs together, keep Back and Continue positions consistent, and carry entered values between steps. Show the next heading on advance. Put field errors beside the inputs with the first invalid field in focus. The final state should confirm what happened and explain the next practical step.

### Footer

The footer can use four desktop columns for brand, relevant pages, practical contact, and social or legal links. Start with a `1.4fr / 1fr / 1fr / 1fr` grid and **24–40 px** gaps. Collapse to two columns and then one as groups need more room. Keep the final credit or legal row visually quiet and clearly separated by a rule or spacing.

## 6. Images, video, and icons

Choose media for the task each image has to do. A product shot should make an interface understandable, an environment photo should convey the place, and a case study should show work that can be recognized. Define the focal point and planned crop during asset selection.

| Asset | Suggested preparation | Placement and loading |
| --- | --- | --- |
| Hero still | Desktop master around **1920 × 1080** or wider if the layout needs it. Prepare a tighter crop when the subject falls outside the phone frame. | Fill the opening with `object-fit: cover`, or keep the whole image visible for a product diagram. Prioritize the one primary above-the-fold image. |
| Hero loop | Short, quiet motion designed to loop cleanly. Start with a **1080p** desktop master and a lighter **720p** or separately composed phone version. | Use a poster with the same composition. Keep playback muted and inline for ambient media. Pause when covered or outside the viewport. Offer a visible play/pause control. |
| Editorial photo | Export a large crop around **1400 px** on its wider edge and smaller widths for card uses. | Use a planned `4 / 3` or `16 / 10` frame. Set the wrapper aspect ratio and lazy-load below-fold images. |
| Product screenshot | Export a sharp image at the display size and an appropriate higher-density version. | Keep important UI within the visible crop. Use containment when the entire interface is necessary. |
| Gallery thumbnail | Match the card’s ratio and subject position. Make a separate portrait crop when a wide source loses its subject. | Place the title and play indicator over a tested gradient, or use a caption below. Defer embedded playback until activation. |
| Texture or shape | A small repeatable texture or scalable shape from the brand’s own visual language | Apply subtle opacity to the background layer. Keep it outside the focus order and use it as a decorative layer. |
| Logo and icons | Vector assets for sharp scaling. Standard icons can use a `24 × 24` viewbox and a consistent **1.5–2 px** stroke. | Reuse one icon family. Use decorative icons with a visible or accessible control label. Use filled symbols for play/pause where that improves recognition. |

For image crops, test **center**, a focal point such as `50% 35%`, and an alternate mobile source. Check the subject, CTA contrast, and the edge of the image when it scales on hover. Deliver responsive image sizes and specify intrinsic dimensions or an aspect-ratio wrapper so layout stays stable during loading. Give informative imagery purposeful alternative text and allow decorative images to stay quiet for screen readers.

## 7. Motion and animation

Use short transitions for feedback and allow more time for a change of section. Start with one easing family and build from it. An ease-out such as `cubic-bezier(.19,.72,.14,1)` gives entrances a quick start and a soft finish. Make repeated hover and focus states respond promptly.

### Motion inventory

| Element | Trigger | Start and end | Timing or progress |
| --- | --- | --- | --- |
| Header entrance | First render when animation is enabled | Move from `-8px` to `0` and lift opacity gently | `320–420ms`, ease-out |
| Header compact state | Scroll crosses the chosen threshold | Narrow the frame and reduce height. Keep its top edge fixed. | Width `400–550ms`, height `280–380ms`, tint `200–280ms` |
| Navigation underline | Hover or current section change | Grow a `1–2px` underline from the leading edge | `160–240ms`. Keep the current indicator visible until the next section takes over. |
| Menu | Toggle, Escape, or selection | Fade with `8–12px` of travel on open. Close toward the trigger. | `220–320ms`. Reduce or remove travel for reduced motion. |
| Header or hero CTA | Hover, focus, press | Change fill or outline. An arrow can travel `3–4px`. Press can scale to `.98`. | Fill `150–220ms`, arrow `200–280ms`, press `100–150ms` |
| Hero headline | First visible load | Lift `12–20px` and settle. A short line mask can reveal a large display title. | `480–620ms`, optional `50–80ms` between lines |
| Hero support and actions | First visible load | Fade and move up `8–12px` | `340–460ms`, beginning about `80–160ms` after the title starts |
| Hero media into content | Native scroll | Lift the content slightly as the foreground surface covers the opening. A small scale or tint adds depth. | Progress through the handoff zone |
| Section group | First viewport entry | Fade and lift `12–24px` as a group | `320–520ms`, with a `45–75ms` stagger for a small set |
| Editorial statement | Scroll across the statement | Reveal a line or clause at a time with a small opacity change | `250–450ms` per line if using a transition |
| Metric value | First visible entry of the card | Count to the real final value while preserving its unit and text width | `700–1100ms`, ease-out |
| Feature photo | Hover on an image card | Scale within the clipped crop from `1` to `1.03–1.05` | `550–800ms`, ease-out |
| Pinned chapter | Native scroll through the chapter | Hold the reading anchor while related cards move past it. Let the pin release at the next section. | Linked to scroll, with `8–24px` maximum decorative parallax if used |
| Section surface | Enter or leave the chapter | Blend background treatment, or translate a soft mask through the viewport | `400–800ms` for a timed blend, or a bounded scroll interval |
| Gallery movement | Button, keyboard, swipe, or drag | Advance to the next item start and update the progress indicator | Native movement. Buttons may use smooth scrolling when enabled. |
| Media dialog | Open or close | Fade the backdrop and settle the viewer from `0.98` scale | `180–260ms` with an immediate close control |
| Form or disclosure advance | Submit, Next, or expand | Update visible panel and focus the new heading or first invalid field | `180–300ms` for a small fade or height change |

### Opening sequence

Render the poster or first visual immediately. Set the navigation, headline, and actions in their final locations before motion begins. In one sequence, start a **500 ms** heading entrance at **80 ms**, then start a **400 ms** lede and action entrance at **160 ms**. Both finish within **600 ms** of first render. If the viewer focuses an entering control, finish its transition immediately.

Use a clipped line wrapper if the title needs a more editorial reveal. Set room below each line for descenders, preserve wraps, and animate the inner line. For narrow screens, a single short fade and lift handles altered text lines with less tuning. Media loading and opening animation should be independent so headline and CTA can appear with the poster.

### Hero handoff recipe

Use a sticky hero followed by a relative content sheet. Place the sheet above the hero in the stack. The sheet moves in normal page flow while the hero stays pinned, so it can cover the frame with a clean leading edge. For a very short opening or for reduced motion, let both surfaces flow normally.

| Part | Starting value | At full handoff |
| --- | --- | --- |
| Progress | `p = clamp(1 - sheetTop / heroHeight, 0, 1)` with `sheetTop` measured relative to the viewport | `1` when the sheet reaches the viewport top |
| Hero media scale | `1` | `1 + 0.05p` gives a maximum `1.05` |
| Hero media shade | `0` | `0.30p` adds up to 30% shade on the separate overlay |
| Copy position | `0px` | Use `-min(120px, 14% of hero height) × p` as a starting lift |
| Copy opacity | Stay fully visible through the early scroll | Fade during the middle of the handoff, for example from `p = .22` to `p = .84`. Tune it against the overlap. |
| Leading corners | Use the page’s panel radius as the edge moves up | Square the corners into the full-width sheet when that suits the design |
| Media gate | Play when motion, visibility, and user controls allow it | Pause around `p ≥ .94`, and honor manual pause when scrolling back |

Measure the hero again when responsive layout, fonts, or image geometry affect its height. For a smoother feel, ease the rendered progress toward the actual progress in one animation-frame loop. A blend of **0.15–0.2** of the remaining difference per frame works as a starting point. Stop updating once settled. On short screens, reduce the lift or leave it out and keep the main CTA near the beginning of the page. Preserve visible keyboard focus throughout the overlap.

### Section reveals and counters

Start with the normal laid-out text and controls. Add the below-fold enter effect once the page knows which sections are outside the initial view. A trigger around **8–12% visible** with a small negative bottom root margin works for typical cards. Observe smaller groups inside a tall section so each trigger is reachable. Reveal each group once and stop observing it.

For a group of three cards, use the same motion with delays of **0, 60, and 120 ms**. For long lists, animate the group as a whole or cap the stagger so the last card appears promptly. Keep the travel small and preserve reserved image height. Use the real metric value in the source and animate the visible numeric layer only once. Format decimals, separators, and units consistently. Show the final number immediately when reduced motion is enabled.

### Pinned chapter and surface transition

1. Establish the reading order before laying out the two stacks. Place the reading anchor in a sticky box limited to the chapter’s containing block. Start around the header height plus **24–48 px**. Give the anchor room for its longest text and allow the page to flow if the viewport is too short.
2. Stagger the two sides in layout. A **12–20vh** start offset gives the leading card time to enter on its own. Apply any extra parallax to a child of the card so the main grid geometry stays consistent.
3. Track the active step only when it helps readers understand their progress. A card center crossing about **55% of the viewport** makes a practical reading line. Update the visual marker on step changes. Reserve the indicator’s width so repeated digits feel stable.
4. Choose a clear entry and exit zone for the background. A simple blend can use opacity between two painted layers. For a shape wipe, size the opaque center to cover the viewport at the end of its travel and move it from a diagonal edge toward center. Keep the copy in a separate layer with a surface that supports its contrast during the transition.
5. Release the pin naturally at the section end. Use the direct content order on phones. The same content can use a single dark or tinted surface with a simple fade at its boundary.

This effect can carry the most distinctive part of a site. A linear services page may only need the hero handoff and section reveals. A process-driven product can use the sticky chapter as the main animation. Choose the heavier treatment where it clarifies how the content fits together.

### Gallery progress and continuous movement

For arrow navigation, move to the start of the next or previous card and then update the enabled states. The progress thumb can use `visible track width / total track width` as its relative width. Its position runs from 0 to the remaining rail width according to the track’s scroll progress. Recompute after resize and give the thumb a visible minimum size.

Use native horizontal scrolling as the starting point. If mouse drag is added, distinguish a drag from a click after about **6–8 px** of travel. Keep the pointer feedback clear over clickable content. A moving logo strip or ambient glow can be useful in a decorative area. Provide a readable stationary view, and pause ongoing movement on interaction or with reduced motion.

### Motion fallbacks

- Under `prefers-reduced-motion`, show headings, metrics, and cards in their final state. Use immediate anchor jumps, a regular page flow for pinned chapters, and a still or paused state for background film.
- Keep transforms and opacity on inner layers where possible. Avoid per-frame reflow of neighboring text, and batch geometry reads separately from writes when calculating scroll progress.
- Use one scroll listener with frame-based updates for related effects. Pause ongoing motion outside the viewport and for a hidden document. Preserve the static composition when scripts or media are slow to load.

## 8. Responsive layouts

Set breakpoints where the content needs to change. These starting rules assume a five-link desktop nav, a two-column opening, and a long-form page. Adjust them after testing the project’s longest content.

| Width or condition | Navigation | Page and component changes |
| --- | --- | --- |
| **1200 px and wider** | Full link group and visible main action | Full hero layout, three-column story option, 12-track stats, horizontal footer |
| **1024–1199 px** | Keep desktop links when they fit. Switch around 1080 px for a busy nav. | Card widths compress. Trim grid gaps and keep comfortable text measures. |
| **901–1023 px** | Compact header and disclosure menu are usually appropriate | Most two-column sections still fit. Use a wider branch for forms and hero copy if needed. |
| **900 px and below** | Use mobile menu if inline links are crowded | Stack split sections that need more text room. Unpin the center chapter and put its content in reading order. |
| **820 px and below** | Keep main controls reachable without wrapping the bar | Opening switches to one text column. Move gallery controls near the left edge or directly beside its heading. |
| **700 px and below** | Same disclosure, with full-width action available in it | Gallery uses wider cards relative to the viewport, up to about 84vw. Compare a taller crop with a stacked card layout. |
| **600 px and below** | Reduce bar padding and keep a 44 px minimum target for the toggle | Feature cards and form field pairs normally stack. Metrics can use two tracks. Footer groups simplify into one or two columns. |
| **360–400 px** | Check the longest logo or action label against the menu trigger | Check hero wraps, metadata gaps, icon spacing, field labels, and a separate portrait media crop. Keep content inside the viewport. |
| **Short viewport or coarse pointer** | Internal scroll for the menu when needed | Use a content-sized opening if the main action would sit below too much media. Reduce long sticky intervals, and keep viewer close controls reachable. |

Test real layouts at around **1440, 1024, 768, 390, and 320 px**. Check a short viewport, zoomed desktop text, and device safe areas. Keep tappable UI reachable when a bottom bar or on-screen keyboard is visible. Horizontal tracks may scroll inside their own frame while the main document keeps its natural width.

## 9. Build examples

### CSS layout skeleton

The fixed header sits above the main document. The opening media and veil are inside the hero, and the opening’s content group uses both `opening__content` and `content-shell`. The content sheet is the hero’s next sibling. Toggle the header’s compact class with the chosen scroll trigger. Use the mobile menu and section recipes above to extend the layout.

```css
:root {
  --gutter: clamp(20px, 4.2vw, 72px);
  --header-top: calc(14px + env(safe-area-inset-top, 0px));
  --surface: #f4f5f7;
  --ink: #19212f;
  --hero-text: #f7f9fc;
  --ease-out: cubic-bezier(.19, .72, .14, 1);
}

*, *::before, *::after { box-sizing: border-box; }
body { margin: 0; color: var(--ink); background: var(--surface); }
html { scroll-padding-top: calc(var(--header-top) + 64px + 16px); }

.content-shell {
  width: 100%;
  max-width: 1480px;
  margin-inline: auto;
  padding-left: max(var(--gutter), env(safe-area-inset-left, 0px));
  padding-right: max(var(--gutter), env(safe-area-inset-right, 0px));
}

.site-header {
  --header-width: 1420px;
  --header-height: 64px;
  --edge: max(16px, env(safe-area-inset-left, 0px), env(safe-area-inset-right, 0px));
  position: fixed;
  z-index: 60;
  top: var(--header-top);
  left: 50%;
  translate: -50% 0;
  width: min(var(--header-width), calc(100% - 2 * var(--edge)));
  height: var(--header-height);
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 16px;
  padding-inline: 16px 10px;
  color: var(--hero-text);
  background-color: #111a2c;
  border-radius: 20px;
  transition: width 480ms var(--ease-out), height 320ms var(--ease-out),
              background-color 240ms ease;
}

@supports (backdrop-filter: blur(14px)) {
  .site-header {
    background-color: rgb(17 26 44 / .80);
    backdrop-filter: blur(14px);
  }
}

.site-header.is-compact {
  --header-width: 1100px;
  --header-height: 58px;
  background-color: rgb(17 26 44 / .95);
}

.opening {
  position: relative;
  isolation: isolate;
  display: grid;
  min-height: 100vh;
  min-height: 100svh;
  color: var(--hero-text);
  background: #111a2c;
}

.opening.is-pinned { position: sticky; top: 0; z-index: 0; }
.opening__media, .opening__veil { position: absolute; inset: 0; }
.opening__media { z-index: -2; overflow: hidden; }
.opening__media :is(img, video) { width: 100%; height: 100%; object-fit: cover; }
.opening__veil {
  z-index: -1;
  pointer-events: none;
  background: linear-gradient(180deg, transparent 35%, rgb(8 13 24 / .88));
}
.opening__content {
  align-self: end;
  padding-block: calc(var(--header-top) + 64px + 28px) clamp(32px, 7vh, 88px);
}
.opening__grid {
  display: grid;
  grid-template-columns: minmax(0, 1.5fr) minmax(0, 1fr);
  align-items: end;
  gap: clamp(24px, 4.5vw, 64px);
}

.content-sheet {
  position: relative;
  z-index: 3;
  background: var(--surface);
  border-radius: var(--sheet-edge, 24px) var(--sheet-edge, 24px) 0 0;
}

.story-grid {
  display: grid;
  gap: clamp(24px, 3.4vw, 48px);
}
.story-track { display: grid; align-content: start; gap: clamp(64px, 10vh, 144px); }

@media (min-width: 901px) {
  .story-grid { grid-template-columns: minmax(0, 1fr) minmax(300px, 34%) minmax(0, 1fr); }
  .story-heading { grid-area: 1 / 2; align-self: start; }
  .story-track--first { grid-area: 1 / 1; }
  .story-track--second { grid-area: 1 / 3; }
}
@media (min-width: 901px) and (min-height: 651px) and (prefers-reduced-motion: no-preference) {
  .story-heading { position: sticky; top: calc(var(--header-top) + 64px + 32px); }
  .story-track--second { padding-block-start: 16vh; }
}
@media (max-width: 820px) {
  .opening__grid { grid-template-columns: minmax(0, 1fr); gap: 16px; }
}
@media (max-height: 650px), (prefers-reduced-motion: reduce) {
  .opening.is-pinned { position: relative; }
}
@media (prefers-reduced-motion: reduce) {
  .site-header { transition: none; }
  html { scroll-behavior: auto; }
}
```

### Scroll values for the optional handoff

Call this after measuring where the sheet begins relative to the viewport. Keep the animation wiring separate from the calculation so scroll progress and reduced-motion behavior can be verified easily. Apply `liftPx` and `copyOpacity` to the text group, `mediaScale` to the image or film, and `shadeOpacity` to a separate shade layer. `pauseMedia` is one condition in the playback gate.

```js
const clampProgress = (value) => Math.min(1, Math.max(0, value));

function getHandoffFrame(sheetTop, heroHeight) {
  const progress = clampProgress(1 - sheetTop / Math.max(1, heroHeight));
  const fade = clampProgress((progress - 0.22) / (0.84 - 0.22));

  return {
    liftPx: -Math.min(120, heroHeight * 0.14) * progress,
    copyOpacity: 1 - fade,
    mediaScale: 1 + 0.05 * progress,
    shadeOpacity: 0.30 * progress,
    pauseMedia: progress >= 0.94,
  };
}
```

## 10. Build order and final checks

1. Draft the content sequence and build a static desktop and phone layout using the same text and media. Establish the primary action before adding the decorative layers.
2. Define the type and color roles, the content shell, breakpoints, and component states. Verify every control against its light, dark, or media background.
3. Implement the header and menus, the hero media treatment, and the optional handoff. Test at the shortest intended viewport before tuning motion.
4. Add section reveals and the one major scroll effect. Check natural scrolling, direct anchor visits, and back navigation through the page.
5. Complete gallery, media, and form states if the project uses them. Tune reduced motion and media loading alongside the full-motion layout.

| Check | What good looks like |
| --- | --- |
| Initial screen | Headline, CTA, and navigation are legible with the poster and across representative film frames. Content appears when assets take time to load. |
| Header and anchors | The bar contracts smoothly without covering the destination heading. The active link follows the visitor’s position. |
| Mobile layout | Main copy fits, actions are reachable, the menu scrolls within the screen, and persistent controls leave adequate room for the page and its forms. |
| Scroll motion | Each effect starts and ends in an understandable place. Quick wheel, touch, and keyboard scrolling reach the next section normally. |
| Input and dialogs | Focus stays visible. Menu and dialog close behavior is predictable. Gallery and form actions work when reached by keyboard. |
| Media performance | Images reserve space. The correct desktop or phone asset is chosen. Video can pause, and it stops running out of view or on close. |
| Reduced motion | The page has a readable opening, fully visible section content, a finished metrics display, and simple navigation. |
| Project identity | Copy, color, imagery, and styling communicate the project’s purpose across the homepage and any related pages. |
