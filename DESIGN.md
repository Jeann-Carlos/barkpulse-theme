---
name: PetPulse
description: Bright practical pet retail — white shelves, pine structure, rust actions, bold Archivo UI, and the retained Pet Pulse identity.
colors:
  paper: "#FFFFFF"
  surface: "#FFFFFF"
  tint: "#F4F7F5"
  well: "#E7EEEA"
  ink: "#183C34"
  ink-2: "#52645E"
  ink-3: "#52645E"
  rule: "#E0E7E3"
  rule-2: "#BAC9C1"
  espresso: "#173E34"
  espresso-2: "#214D40"
  signal: "#D8410F"
  cta: "#C4380B"
  cta-hover: "#A32D07"
  signal-ink: "#A83208"
  signal-wash: "#FBEDE7"
  pine: "#226349"
  pine-ink: "#194E39"
  pine-wash: "#E9F3EB"
  campaign: "#E7F0E4"
  campaign-ink: "#365648"
  dog-tint: "#F4ECDD"
  cat-tint: "#E9E9F4"
  brand-brown: "#36271E"
  search-bg: "#F6F8F6"
  search-border: "#A4B7AD"
  media-bg: "#F7F8F6"
  card-border: "#E2E9E4"
  card-hover-border: "#9EAEA4"
  promo-icon: "#F4BD8C"
  sand-50: "#F0E7DB"
  sand-100: "#E4D8CB"
  sand-200: "#D9CCBE"
  sand-300: "#C6B7A7"
  sand-400: "#C2D2C7"
  sand-500: "#B9CCBF"
  brass: "#B4863A"
  brass-ink: "#8A6323"
  brass-wash: "#F7EEDC"
  brass-on-dark: "#EAC987"
  signal-on-dark: "#F3B49B"
  alert-on-dark: "#FFB3A0"
  pine-on-dark: "#9FD9B8"
  espresso-900: "#120D09"
typography:
  display:
    fontFamily: "Archivo, -apple-system, BlinkMacSystemFont, Segoe UI, Roboto, sans-serif"
    fontSize: "clamp(2.5rem, 4.25vw, 4.2rem)"
    fontWeight: 800
    lineHeight: 1.02
    letterSpacing: "-0.04em"
  display-phone:
    fontSize: "clamp(2.1rem, 8.7vw, 3.2rem)"
    fontWeight: 800
    lineHeight: 1.02
  h1:
    fontSize: "clamp(2rem, 4.2vw, 3rem)"
    fontWeight: 750
    lineHeight: 1.12
    letterSpacing: "-0.035em"
  collection:
    fontSize: "clamp(2rem, 3.7vw, 3rem)"
    fontWeight: 750
    lineHeight: 1.12
  h2:
    fontSize: "clamp(1.65rem, 2.5vw, 2.3rem)"
    fontWeight: 750
    lineHeight: 1.12
    letterSpacing: "-0.035em"
  h3:
    fontSize: "clamp(1.1875rem, 1.6vw, 1.3125rem)"
    fontWeight: 750
    lineHeight: 1.12
  situation:
    fontSize: "clamp(1.75rem, 3vw, 2.5rem)"
    fontWeight: 750
    lineHeight: 1.12
  story:
    fontSize: "25px"
    lineHeight: 1.1
  pet:
    fontSize: "27px"
    fontWeight: 800
    letterSpacing: "-0.03em"
  compact-heading:
    fontSize: "21px"
    fontWeight: 750
  phone-heading:
    fontSize: "24px"
    fontWeight: 750
  product:
    fontSize: "15px"
    fontWeight: 650
    lineHeight: 1.35
    letterSpacing: "0"
  price:
    fontSize: "20px"
    fontWeight: 800
  body:
    fontFamily: "Archivo, -apple-system, BlinkMacSystemFont, Segoe UI, Roboto, sans-serif"
    fontSize: "1rem"
    fontWeight: 400
    lineHeight: 1.6
  hero-body:
    fontSize: "16px"
    lineHeight: 1.65
  navigation:
    fontSize: "14px"
  action:
    fontSize: "13px"
    fontWeight: 750
  label:
    fontSize: "0.75rem"
    fontWeight: 700
    letterSpacing: "0.06em"
  prompt:
    fontSize: "17px"
    fontWeight: 750
  compact:
    fontSize: "11px"
  micro:
    fontSize: "10px"
  brand:
    fontFamily: "Fraunces, Georgia, serif"
    fontSize: "1.7rem"
  brand-tablet:
    fontSize: "1.4rem"
  brand-phone:
    fontSize: "1.45rem"
  brand-small-phone:
    fontSize: "1.125rem"
    letterSpacing: "-0.025em"
  tagline:
    fontSize: "9px"
  tagline-phone:
    fontSize: "8px"
  phone-price:
    fontSize: "18px"
    fontWeight: 800
rounded:
  square: "0"
  xs: "3px"
  menu-link: "5px"
  sm: "6px"
  control: "8px"
  card: "9px"
  md: "10px"
  lg: "14px"
  xl: "20px"
  pill: "9999px"
  round: "50%"
spacing:
  wrap: "1440px"
  gutter: "clamp(1.15rem, 4vw, 3.25rem)"
  section-y: "clamp(2.25rem, 4.5vw, 4rem)"
  shelf-gap: "1rem"
  section-head-gap: "1.5rem"
  campaign-padding: "clamp(2rem, 4vw, 3.5rem)"
components:
  button-primary:
    backgroundColor: "{colors.cta}"
    textColor: "{colors.surface}"
    rounded: "{rounded.control}"
    height: "48px"
    padding: "0 1.5rem"
  button-primary-hover:
    backgroundColor: "{colors.cta-hover}"
  button-dark:
    backgroundColor: "{colors.espresso}"
    textColor: "{colors.surface}"
    rounded: "{rounded.control}"
  button-outline:
    backgroundColor: "transparent"
    textColor: "{colors.pine-ink}"
    rounded: "{rounded.control}"
  button-outline-hover:
    backgroundColor: "{colors.pine}"
    textColor: "{colors.surface}"
  search-input:
    backgroundColor: "{colors.search-bg}"
    textColor: "{colors.ink}"
    rounded: "{rounded.control}"
    height: "50px"
  category-disclosure:
    backgroundColor: "{colors.tint}"
    textColor: "{colors.ink}"
    rounded: "{rounded.square}"
    height: "48px"
    padding: "0 1.2rem"
  product-card:
    backgroundColor: "{colors.surface}"
    rounded: "{rounded.card}"
  badge-flag:
    backgroundColor: "{colors.signal}"
    textColor: "{colors.surface}"
    rounded: "{rounded.sm}"
    padding: "0.42em 0.75em"
  empty-state:
    backgroundColor: "{colors.tint}"
    textColor: "{colors.ink}"
    rounded: "{rounded.lg}"
---

# Design System: PetPulse

## Overview

**Creative North Star: "Bright Practical Pet Retail"**

White shelves, pine structure, and rust actions make everyday pet shopping easy to
scan. Bold Archivo headings give the interface a direct retail voice; original
PetPulse pet/category photography-style artwork and real catalogue product images
supply warmth. Preserve the brown pulse illustration and Fraunces brand wordmark.
Brown wordmark text belongs to the light header; the footer retains light lettering.

The owner called the website stale and explicitly requested PetSmart Dog Toys and
Petco source analysis to improve the UI. That 2026-10-30 direction replaces the
former Heritage Outfitter visual preference. This document governs the current
local implementation and unpublished preview theme #155060633768. The recorded
live theme remains #155144683688; this design record does not imply publication.

**Key Characteristics:**

- White shopping shelves with pine navigation and structural bands
- Bold Archivo UI headings, practical product data, and rust primary actions
- Retained pulse illustration and Fraunces brand lettering
- Pet/category raster imagery and genuine catalogue product photography
- Compact retail geometry, stable product baselines, and restrained hover depth
- Species-first multi-need shopping with factual options, availability, and cart states

## Colors

Pine now carries structure and navigation; white is the dominant page ground.

### Primary

- **CTA Rust** is the decisive purchase/shortlist action. **Signal Orange** and
  **Signal Ink** remain inherited flag, focus, and text-accent roles.

### Secondary

- **Structural Pine** uses the retained `espresso` identifier for dark bands,
  newsletter, and footer. The identifier is a compatibility name, not a brown hue.
- **Action Pine**, **Pine Ink**, and **Pine Wash** carry links, outlines, disclosure
  state, and quiet selection cues.
- **Campaign Green**, **Dog Tint**, and **Cat Tint** support the photographic
  campaign and species shortcuts. **Brand Brown** is limited to header lettering.

### Tertiary

- Inherited brass and warm sand accents remain valid where the base stylesheet
  uses them; they do not restore the former oat page ground.
- **Footer Blurb** and **Footer Legal** use the updated `sand-400` and
  `sand-500` tokens. Other inherited on-dark text roles remain intact.

### Neutral

- **White Shelf** is both page ground and product surface. **Retail Tint** and
  **Inset Well** create light separation without a dominant warm-paper substrate.
- **Pine Ink** and **Secondary Ink** establish readable information hierarchy.
  Search/media grounds and border tones are distinct sampled component colors.

**The Retail Palette Rule.** White carries merchandise, pine carries structure,
and rust identifies the primary action. Use the frontmatter values over the old
Heritage palette wherever the refresh overlaps it.

## Typography

**Display and UI Font:** Archivo, with the system sans-serif stack in frontmatter.  
**Brand Font:** Fraunces, with Georgia and serif fallbacks, retained for lettering.

**Character:** Bold, compact sans-serif headings lead shopping. The existing serif
wordmark retains identity without setting the UI's heading language.

### Hierarchy

- **Display:** The campaign role is heavier and tighter than general headings.
  Tablet campaign overrides are 3rem at 901–1100px and 2.5rem at up to 900px;
  the fluid phone role applies at up to 640px.
- **H1 / Collection / H2 / H3:** Use the observed Archivo roles in frontmatter.
  Phone section headings use the phone-heading role; situation, story, and pet
  headings have their own implemented sizes rather than one forced scale.
- **Body / Product / Price:** Body copy remains plain; product titles allocate
  three lines and prices carry strong weight with tabular numerals.
- **Navigation / Action / Compact:** Main navigation, actions, product metadata,
  and prompts use their sampled roles. Tiny tagline roles are brand details;
  the tagline disappears at up to 400px.
- **Brand:** The tablet, phone, and small-phone roles are deliberate adaptations.
  The small-phone wordmark may wrap, including within a long word if necessary.

**The Brand Exception Rule.** Keep Fraunces for the supplied Pet Pulse lettering;
Archivo leads UI headings, controls, and product information.

The saved detector report is historical evidence for this refresh: 39 size,
19 color, and 7 radius advisories are intentional new-system additions, plus one
retained Fraunces warning. Repeated occurrences are not 65 unique tokens. The
frontmatter records sampled type, palette, and radii; the sidecar records shadows
and responsive behavior. Black in image masks is an opacity endpoint, not a new
brand color. This handoff did not rerun the detector or claim zero findings.

## Layout

Use the current container, gutter, section rhythm, and shelf gap in frontmatter.
The cascade is `retail.css`, homepage-only `home-merchandising.css`, then
`retail-refresh.css`, loaded by `layout/theme.liquid`. The final file is
normative for overlapping styles; earlier styles remain inherited implementation
for unaffected components. Do not discard their valid responsive rules.

Retail shelves retain four desktop collection columns, three at the intermediate
1100px threshold, and two at up to 820px. Collection filters stack around 900px.
Phone merchandise rails show 72% card widths. The photographic campaign uses a
connected 0.88fr/1.12fr split, a 460px media minimum, and stacks copy above media at
up to 640px. Compact pet shortcuts remain three across on phones.

At up to 900px, category disclosure links become two columns with a scrollable
65vh maximum panel. At up to 400px, the header main row uses wrapping flex, the mark
uses `flex: 1 1 auto; width: max-content; max-width: 100%` and an internal
`auto minmax(0,1fr)` grid, and search takes a full-width row. The pulse is 32px;
the wordmark is 18px and wraps; only the tiny brand tagline is hidden. Header
actions retain 44px minimum targets and can move to a fitting second row.
Species links and the category trigger may also wrap.

Reported finishing QA passed at 320px and 360px without horizontal overflow.
Temporarily doubled 36px brand/24px navigation text at 320px moved all three
actions to a fitting second row without overflow; those QA styles were removed.
This records the supplied test result, not a new browser run by the documenter.
The exact ten-section homepage order is maintained in PRODUCT.md and
`templates/index.json`, rather than imposed on every surface.

## Elevation & Depth

Shelves are predominantly flat. Buttons and compact pet shortcuts have no resting
shadow. Pine-tinted product hover lift, the category panel, and the hero prompt
provide targeted depth. Existing warm overlay elevation remains valid for cart
drawers and quick view where it is not overridden.

### Shadow Vocabulary

- **Product hover:** `0 6px 18px rgba(23,62,52,.08)`, with a two-pixel upward move.
- **Category panel:** `0 16px 26px rgba(17,48,35,.14)`.
- **Hero prompt:** `0 5px 18px rgba(14,43,31,.14)`.
- **Inherited overlays:** `0 4px 8px rgba(42,33,27,.07), 0 28px 56px -14px rgba(42,33,27,.22)`.

**The Restrained Depth Rule.** Keep primary buttons flat and retain the sampled
pine hover/panel shadows; inherited warm overlays do not make warm elevation the
global direction.

## Shapes

The current control, card, menu-link, media, campaign, and shortcut radii are
documented in frontmatter. Buttons and search use the control radius; product
cards use the card radius; media uses the small radius; the desktop campaign uses
the large radius. Pet shortcuts use the medium radius and switch to the control
radius on phones. Category rows and the species navigation are square/flat.
Retain inherited extra-small, extra-large, and pill shapes for unaffected controls.
Round prompt icon wells use a true circle. Borders are thin, quiet, and green-tinted.

## Components

### Buttons

Flat, bold actions have a normal 48px minimum, with 44px card/phone actions.
Primary uses rust and its darker hover; dark uses structural pine; outline uses
pine ink/border and fills pine on hover. The hero secondary action is an underlined
text treatment. Preserve visible focus and one-pixel pressed movement; disabled
states follow real availability. Search's inset submit remains 42px in current
source; hero pause is 36px/32px, so the main target floor is not an all-control
size assertion.

### Search and Navigation

The search field is rectangular with the control radius, sampled pale ground,
and a rust focus border/halo. Preserve the search label and Shopify form route.
Native `details/summary` opens the complete applicable category taxonomy, with
three desktop link columns and two phone columns. Source handlers close it on
Escape, outside click, and focus leaving the disclosure; Escape returns focus to
the summary. Keep dog, cat, bird, and all-pet routes. Account rendering remains
conditional on Shopify account availability.

The original pulse asset and Fraunces lettering remain. The header's wordmark
color is scoped to `.rt-header .rt-mark__word`; the footer inherits its light
lettering. Do not put brown lettering on the dark footer.

### Campaign and Species Shortcuts

A joined copy/photo panel leads into three compact photo shortcuts for dogs,
cats, and birds. The hero cycles illustrative situations and pet scenes; pause
and reduced-motion behavior remain available. Original generated artwork is a
brand illustration, not product-performance evidence; a merchant image overrides
the built-in artwork. Category links use the implemented pet/category photo
assets, including the separate bird route. The situation introduction retains
three example scenes and omits the removed redundant step sequence.

### Product Cards and Flags

White shelves frame real product images in a lightly tinted inset well. Titles
reserve three lines (4.05em minimum), desktop/phone product roles differ, and the
flexible body keeps prices/actions aligned. Metadata and match explanations stay
compact. The footer action has a 44px minimum. Sale/stock flags follow actual
commerce data, with a small rounded rectangle rather than a universal pill.
Ratings require real review data; no inferred approval or organic labels.

Overflowing merchandise shelves use the shared `petpulse-product-rail` element:
44px previous/next buttons, visible product-position feedback, and native touch
scrolling. A focused shelf supports Left/Right, Home, and End. Controls disappear
when every card fits; reduced motion uses immediate scrolling. Keep each shelf's
heading, controlled track, and keyboard-help IDs unique.

### Situation Setup and Cart

Preserve species-first selection, multiple needs, real matched products, product
options, include/exclude controls, quantities, totals, and Add selected to cart.
Selection remains device-local. The visual refresh does not add a recommendation
backend or change Shopify cart authority. Preserve real loading, empty,
unavailable, disabled, and error states.

### Product Detail and Overlays

Retain curated `custom.barkpulse_description`, otherwise explicitly label supplier
details. Vendor remains Brand or supplier; product type is not a specification.
Printify compatibility/configuration remains external. Cart/quick-view overlays
keep their inherited depth, visible focus, and 44px close controls. Empty states
retain their tinted well, dashed border, concise copy, and useful next action.
Motion respects reduced-motion preferences, including disabling card movement.

## Do's and Don'ts

### Do:

- **Do** use white shelves, pine structure, rust primary actions, and bold Archivo UI headings.
- **Do** retain the pulse illustration and Fraunces wordmark, with brown header lettering and light footer lettering.
- **Do** follow the final refresh cascade and preserve unaffected base implementation.
- **Do** keep photo pet/category routes, real product images, aligned cards, and the species-first multi-need cart flow.
- **Do** preserve visible focus, reduced-motion handling, wrapping phone navigation, and 44px main/header actions.
- **Do** keep supplier labels, reviews, availability, policy links, accounts, and personalization conditional on real data.

### Don't:

- **Don't** restore the superseded oat/espresso environment, Fraunces UI headings, or globally warm lifted buttons.
- **Don't** describe the unpublished preview as the live published theme.
- **Don't** present illustrative pet artwork or competitor references as proof about catalogue products.
- **Don't** invent ratings, press, guarantees, shipping promises, approvals, material claims, backend features, or personalization capability.
- **Don't** shrink the three header actions or hide species/category routes to make the phone header fit.
- **Don't** treat the saved detector advisories or inherited CSS as reasons to undo the authorized retail direction.
