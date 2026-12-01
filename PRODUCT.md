# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Value-driven pet owners shopping for practical everyday supplies for dogs,
cats, and birds: walking gear, feeders, beds, travel products, grooming items, apparel,
toys, wellness supplies, and cleanup products. They need a catalogue that is
quick to scan, clear about species fit, and plain about the limits of
supplier-provided information.

## Product Purpose

PetPulse is a direct-to-consumer Shopify storefront for general pet supplies,
currently focused on dogs and cats.
Success means helping a visitor find a relevant product, understand the available
options, and complete checkout without unsupported claims or invented proof.

## Shipped Storefront

- Live Shopify theme **#155144683688**, recorded as using the Heritage Outfitter
  system. The retail refresh is an **unpublished preview on theme #155060633768**;
  local design authority does not change the published theme's status.
- The live catalogue was verified at **1,127 products** on 2026-08-28 after a
  500-product cat-compatible CJ batch was added and published to Online Store.
- Every product in that 500-item batch carries exactly one of the nine PetPulse
  category tags, a `species-cat` marker, and a complete 50-need audit marker.
  Products may carry multiple `need-sXX` matches only when supplier text contains
  evidence for each match; 194 products honestly received no need match.
- The original 627 product routes were audited on 2026-08-27: 126 purchasable pages and
  501 directly reachable unavailable pages. Purchasable products use curated
  PetPulse display titles where supplied; remaining keyword-stuffed supplier
  titles are condensed only in the storefront, without overwriting Shopify or
  supplier records. Stock messaging and add-to-cart state remain commerce-data
  driven.
- Products are organized into nine customer-facing categories:
  **Collars & Leashes**, **Apparel & Style**, **Beds & Comfort**,
  **Bowls & Feeding**, **Toys & Enrichment**, **Grooming & Care**,
  **Health & Wellness**, **Carriers & Travel**, and
  **Waste Bags & Cleanup**.
- The current local/preview homepage has ten sections in this exact
  `templates/index.json` order: `hero`, `pet_split`, `new_arrivals`,
  `situation_intro`, `scenarios`, `bestsellers`, `categories`, `comfort_row`,
  `commitments`, `newsletter`. A connected copy/photo campaign leads into compact
  dog, cat, and bird shortcuts and a real product shelf before the longer
  situation introduction. The hero uses PetPulse's original generated pet
  artwork and a pausable rotating situation prompt; a merchant image may
  override it. The artwork is illustrative, not evidence of a catalogue product.
- Header navigation retains species routes and a native `details/summary`
  category disclosure with the complete applicable taxonomy. Homepage category
  rows use actual pet/category image assets; repeated instructional steps were
  removed from the situation introduction. The collection default is four
  desktop columns and two phone columns, with an intermediate three-column grid.
- The scenario builder contains 50 editable dog-and-cat-owner situations mapped
  across the nine live collections. Visitors can search or filter the scenarios,
  choose up to five, and generate a focused on-page shopping setup. Results are
  requested on demand using both the product's one category tag and its audited
  need tags, rather than recommending arbitrary products from the same category.
  Selections persist in the browser until the visitor removes them.

## Positioning

PetPulse is a broad, catalogue-first pet-supplies store covering dogs, cats,
and birds (companion and wild-bird supplies). No proprietary product,
exclusive mechanism, clinical authority, or smart-device capability has been
verified. The brand phrase “Pet Innovation” is not permission to imply tracking,
telemetry, biometric measurement, or other functionality that the catalogue does
not provide.

## Product Data and Merchandising Rules

- Supplier data is untrusted input. Titles, descriptions, types, measurements,
  materials, compatibility statements, and inventory status can be incomplete or
  wrong and must not be polished into unsupported certainty.
- Product descriptions use `custom.barkpulse_description` when a curated version
  exists. Otherwise the raw description is visibly identified as
  **supplier-provided listing details** and customers are asked to confirm
  measurements, materials, compatibility, and included items before ordering.
- Product types are not displayed as specifications. When available, vendor is
  shown under the factual label **Brand or supplier**.
- Product cards and the main product view do not infer **Vet Approved** or
  **100% organic** from unverified tags. Ratings appear only when a real review
  metafield exists; sale and availability labels come from commerce data.
- Supplier inventory totals are not evidence of stock that can be fulfilled. The
  current inventory/CJ synchronization issue leaves products unavailable and must
  be resolved outside the theme.
- The Printify app block is preserved on the product template. Personalization is
  available only when Printify considers the product compatible and configured;
  that product setup is external to the theme.

## Evidence and Claims

The shipped storefront does not present unsupported proof. Fabricated ratings,
named press coverage, customer reviews, a free-shipping threshold, dispatch or
restock timelines, guarantees, certification badges, and global harness claims
were removed from live customer-facing content.

The shipping and refund policies were audited against the dropshipping model on
2026-08-27. They now disclose supplier-dependent fulfillment and return routing,
avoid unsupported warehouse, dispatch, delivery, response, and refund-processing
timelines, and explain the delayed-shipment cancellation/refund path.

Do not add or restore any rating, review, press name, shipping threshold,
fulfilment timeline, guarantee, certification, material claim, professional
approval, or product-wide performance claim without a real source and a surface
where its scope is clear.

## Storefront Behavior

- Account links are conditional on Shopify customer-account availability.
- Policy links are conditional on the corresponding Shopify policies being
  available.
- The catalogue must remain usable as product availability changes, including
  honest empty and out-of-stock states.
- The main interactive target floor is **44px**. Controls retain visible focus
  treatment, and motion respects reduced-motion preferences.
- The current local/preview visual authority is **Bright Practical Pet Retail**:
  white shelves, pine structure, rust actions, and bold Archivo UI headings.
  Preserve the brown pulse illustration and Fraunces brand wordmark. Brown
  wordmark text is scoped to the light header; the footer wordmark inherits its
  existing light color. DESIGN.md owns the current visual tokens.
- `assets/retail-refresh.css` loads after `retail.css` and homepage-only
  `home-merchandising.css` in `layout/theme.liquid`. Its overlapping styles are
  normative; earlier CSS remains valid inherited/fallback implementation.
- The species-first multi-need setup, real product/variant matching, item
  selection, quantities, totals, and add-selected-to-cart behavior are preserved.
  Browser persistence is device-local; this refresh adds no backend capability.

## Verification Record

- Earlier responsive audit: **1280px desktop / 390px mobile**, with no horizontal
  overflow, broken images, or console errors observed at those sizes. That
  historical result is not a blanket assertion about the refreshed surfaces.
- Existing Theme Check evidence: **0 errors / 4 RemoteAsset warnings**, from the
  Google Fonts requests for Archivo and Fraunces; not rerun for this handoff.
- 2026-10-30 source research is recorded in
  `C:/Users/jhernandez/Documents/ChatGPT/Pet Pulse/research/retail-ui-2026-10-30/FINDINGS.md`.
  PetSmart Dog Toys HTML/CSS informed the hierarchy and cards. Petco coverage was
  limited to official indexed content after a failed direct page download; no
  complete Petco application-source recovery is claimed.
- 2026-10-30 visual evidence includes
  `C:/Users/jhernandez/Documents/ChatGPT/Pet Pulse/qa/2026-10-30/homepage-refresh-desktop.jpg`
  and collection/product captures. The finish review at
  `.impeccable/retail-refresh-finish-review.md` requested durable documentation
  alignment and narrow-phone QA; it is not a new all-surface test result.
- The existing `.impeccable/retail-refresh-detector.json` contains **65 intentional
  design-system advisories** (39 size, 19 color, 7 radius) and **1 retained
  Fraunces brand exception**. The sampled values are documented in DESIGN.md and
  its sidecar. This report supersedes the earlier zero-finding record for the
  refresh; the detector was not rerun.
- Final narrow-phone QA reported for this handoff: **320px and 360px** without
  horizontal overflow. At 320px, temporarily doubled brand/navigation text
  (**36px / 24px**) moved the three 44px actions to a fitting second row without
  overflow. Temporary QA styles were removed. Final source uses wrapping flex
  rows, a 32px pulse, an 18px wrapping wordmark, hidden tiny tagline, full-width
  search, and wrapping species/category navigation at widths up to 400px.
- This documentation handoff edits only PRODUCT.md, DESIGN.md, and
  `.impeccable/design.json`; no commit or publication is part of it.

## Remaining External Issues

- Inventory/CJ synchronization currently leaves products unavailable.
- Printify personalization depends on product configuration performed in Printify
  and Shopify, outside theme code.
- Google Fonts produce four Theme Check `RemoteAsset` warnings.
- No merchant-supplied hero photograph is recorded. Original generated PetPulse
  artwork is the implemented fallback and must not be presented as product proof.

## Brand Commitments

- Current name: **PetPulse** (displayed as **pet pulse** in the supplied logo).
- Previous name: **BarkPulse / Bark Pulse**. Legacy technical identifiers such
  as `custom.barkpulse_description` remain unchanged for data compatibility.
- Current positioning: **Pet essentials, sorted** — practical supplies for dogs
  and cats organized by need and one clear category.
- Current local/preview visual direction: **Bright Practical Pet Retail**,
  documented in DESIGN.md. The owner's 2026-10-30 request to modernize a stale
  website through PetSmart Dog Toys and Petco UI analysis explicitly supersedes
  prior Heritage Outfitter visual preferences. Retain PetPulse identity,
  truthful catalogue data, and the species-first setup/cart behavior.

### Superseded history

Earlier red/blue and mass-market Chewy/Petco directions were superseded by the
owner's former Heritage Outfitter preference. That preference is itself
superseded for current local/preview work by the explicit 2026-10-30 practical
retail refresh. This records the sequence of decisions; it does not relabel the
unpublished preview as the live theme.

## Product Principles

1. **Claim only what can be sourced.** A missing fact is better than fabricated
   reassurance.
2. **Design for catalogue change.** Product count and availability can move without
   warning; every customer-facing state must remain coherent.
3. **Label supplier content honestly.** Raw supplier text is evidence to verify,
   not finished PetPulse copy.
4. **Say the useful thing plainly.** Organization, options, price, and checkout
   clarity matter more than atmosphere alone.
5. **Keep external dependencies explicit.** CJ inventory and Printify configuration
   are not theme capabilities and must not be documented as if they were.
