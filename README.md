# Pet Pulse Outfitter — Shopify theme

A custom Shopify theme for a pet-supplies store, built on Online Store 2.0 with JSON templates and section groups. It covers the full storefront: home, collections, product, cart, search, blog, account and gift-card pages, with sections a merchant can add, remove and reorder in the theme editor.

## Features

- Online Store 2.0 JSON templates for every page type, plus customer account templates.
- A library of reusable sections (hero, product grid, collection list, rich text, newsletter and more) configurable from the theme editor.
- Brand, social and layout settings exposed through `config/settings_schema.json`.
- Localized strings in `locales/`.
- Product, collection and cart snippets for price, media and line-item rendering.

## Tech stack

- Shopify Liquid, Online Store 2.0 (JSON templates and section groups)
- HTML, CSS and vanilla JavaScript in `assets/`

## Project structure

```
layout/        theme.liquid and the checkout/password layouts
templates/     JSON templates per page type, plus customers/
sections/      editor-configurable sections
snippets/      reusable fragments
assets/        CSS, JS, images and fonts
config/        settings_schema.json and settings_data.json
locales/       translation files
```

## Getting started

Install the [Shopify CLI](https://shopify.dev/docs/themes/tools/cli), then from the theme folder:

```sh
git clone https://github.com/Jeann-Carlos/barkpulse-theme.git
cd barkpulse-theme
shopify theme dev --store your-store.myshopify.com
```

`shopify theme dev` serves the theme against your development store with hot reload. Use `shopify theme push` to upload it, or upload a zip of this folder from the Shopify admin under Online Store → Themes.

## License

Released under the MIT license. See [`LICENSE`](LICENSE).
