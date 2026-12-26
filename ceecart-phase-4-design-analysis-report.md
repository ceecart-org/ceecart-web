# CeeCart – Phase 4A: Storefront Design Reference Analysis Report

**Reference File:** `referance-html/ceencart.html` (kept unmodified)  
**Target Stack:** Next.js 15 App Router, React 19, TypeScript (strict), Tailwind CSS v4, Lucide React, TiDB + Cloudinary

---

## 1. Executive Summary

`referance-html/ceencart.html` is a single-file storefront concept for **Ceecart Megastore** featuring a clean white-and-forest-green retail aesthetic (`#087443` primary green, `#064b31` dark green, `#d6f282` lime accent, `#f5f7f5` light neutral canvas, `Inter` typography).

In the reference file, navigation, filtering, cart, wishlist, quick view, and contact/newsletter interactions are implemented as client-side DOM/preview stubs (`localStorage`, `<dialog>` modals, and `.txt` enquiry download). It also contains third-party preview-hosting wrapper scripts at the end of the file (`__gbcProblem`, `/__gbc/presence.js`, `cdnf.groupbuyclub.com`, `_sentry`, and Cloudflare beacon) which are **not** part of the CeeCart UI and must be excluded.

This report documents the exact visual structure, design tokens, responsive rules, assets, and interactive behavior from `referance-html/ceencart.html`, and maps them to CeeCart's production Next.js App Router architecture (with TiDB and Cloudinary replacing all reference demo data and `img.yenomart.com` URLs).

---

## 2. Complete Page Structure & Section Order

From top to bottom, the reference storefront renders the following landmarks and sections:

| Order | Element / Selector | Purpose | Key Content |
| :--- | :--- | :--- | :--- |
| 1 | `div.top` | Top announcement bar | Left: `"Everyday essentials. Extraordinary value. • Shop from just 1 item"`; Right: `Help centre` (`#faq`), `Contact us` (`#contact`), `"INR ₹"` |
| 2 | `header.head` | Sticky main header & primary nav | `.mainhead`: Logo (`Ceecart Megastore`), Search form (`#searchForm`), Actions (`Account`, `Wishlist` + count, `Cart` + count). `.nav`: `All Categories` button + 7 quick links |
| 3 | `main#top.wrap.content` → `.hero-layout` | Hero + Department Sidebar | Left `<aside class="side">`: `"Explore departments"` (12 category links + `"View all departments →"`). Right `<section class="hero">`: 3-slide rotating hero banner with `.deal-sticker` (`UP TO 50% OFF`), 3 tilted product tiles (`.t1`–`.t3`), CTA button, and `.dots` |
| 4 | `.benefits` | 4-column value proposition strip | `Shop your way`, `Doorstep delivery`, `Great everyday value`, `Customer support` |
| 5 | `section#categories.section` | Shop by category | Section header + `"View all categories →"` + `.catgrid` (17 category cards) |
| 6 | `section#offers.section` | More reasons to shop | Section header + `"All offers →"` + `.offergrid` (3 promotional offer cards) |
| 7 | `section#new.section` | New arrivals | Section header + `"See all →"` + `.products` (6-column product grid) |
| 8 | `section.section` | Popular categories | Section header + `"Explore more →"` + `.popular` (4-column category showcase) |
| 9 | `section.section.shopstrip` | Price-point promo banner | `"Little things. Big savings."` + `"Make your wishlist a reality with everyday finds under ₹299."` + `"Shop under ₹299 →"` |
| 10 | `section#catalog.section` | Filterable & sortable product catalog | Dynamic `#catalogTitle`, `#resultCount`, `"Reset filters"`, 6 filter pills (`#filters`), `#sort` dropdown, `.products` grid (`#catalogGrid`) |
| 11 | `section.section.faq-contact` | 2-column FAQ & Contact Us | Left `#faq`: 6 `<details>` accordion items (first open by default). Right `#contact`: 4-field contact form (`Full name`, `Email address`, `Subject`, `Your message`) |
| 12 | `section.newsletter` | Full-width newsletter strip | `"Good finds, straight to your inbox."` + email input + `"Subscribe"` button |
| 13 | `footer.footer` | 4-column footer + copyright bar | Brand summary + logo, `Shop`, `Customer care`, `Ceecart` columns + `.copyright` |
| 14 | Global overlays | Drawers, toast, modal | `.overlay` + `aside#drawer` (Cart / Wishlist), `#toast` status bar, `dialog#modal` (Quick View / All Categories / Account & Checkout stubs) |

---

## 3. Detailed Component Breakdown

### 3.1 Announcement Bar (`.top`)
- Background: `--dark` (`#064b31`), color `#e6f2ea`, font-size `12px`, `padding: 8px 0`.
- Flex row (`justify-content: space-between; align-items: center; gap: 16px`).
- Right side contains inline links (`margin-left: 16px`, `opacity: 0.92`, hover `opacity: 1; text-decoration: underline`) and currency label `INR ₹`.

### 3.2 Header & Navigation (`.head`)
- **Sticky Behavior:** `position: sticky; top: 0; z-index: 40; background: #fff; border-bottom: 1px solid var(--line)`.
- **Main Header (`.mainhead`):** `display: flex; align-items: center; gap: 32px; min-height: 76px; padding: 12px 0`.
  - **Logo (`.logo`):** `width: 171px` (desktop), `121px` (mobile), `flex: 0 0 auto`.
  - **Search Bar (`.search`):** `flex: 1; display: flex; background: #f9fbf9; border: 2px solid var(--green); border-radius: 10px; overflow: hidden`. Input `padding: 11px 14px`, submit button `padding: 0 20px; background: var(--green); color: #fff; font-weight: 700`.
  - **Action Buttons (`.actions`):** `display: flex; align-items: center; gap: 22px`. Each `.action` is a column-flex icon+text button (`font-size: 12px; font-weight: 600`) with relative `.count` pill (`min-width: 18px; height: 18px; border-radius: 999px; background: var(--green); color: #fff; font-size: 10px`).
- **Secondary Navigation (`.nav`):** `border-top: 1px solid var(--line); background: #fff`. Horizontal scrollable flex row (`gap: 4px; padding: 8px 0; overflow: auto`).
  - `.allcat`: Green pill button (`background: var(--green); color: #fff; border-radius: 8px; padding: 7px 13px`) with `menu` icon.
  - Category links/buttons: `New Arrivals`, `Fashion`, `Home & Kitchen`, `Electronics`, `Kids & Toys`, `Beauty & Care` (`padding: 7px 10px; border-radius: 8px`, hover `background: #eef4ef; color: var(--green)`).
  - `.sale`: `% Special Offers` (`color: #b42318`).

### 3.3 Hero & Department Sidebar (`.hero-layout`)
- Grid: `grid-template-columns: 225px minmax(0, 1fr); gap: 20px; margin-top: 20px`.
- **Left Sidebar (`<aside class="side">`):** White card (`border: 1px solid var(--line); border-radius: 16px; padding: 14px`). Heading `Explore departments` (`12px`, uppercase, `--muted`), 12 department buttons (hover `#eef4ef` + `--green`), and `.sideall` bottom button (`border-top: 1px solid var(--line)`).
- **Hero Carousel (`<section class="hero">`):**
  - `min-height: 410px; border-radius: 22px; overflow: hidden; padding: 38px 44px; color: #fff`.
  - Background: `radial-gradient(circle at 80% 18%, rgba(214,242,130,.24), transparent 34%), linear-gradient(125deg, #063d28, #087443 58%, #0f8a52)`.
  - Left `.hero-text`: `.eyebrow` (`font-size: 11px; letter-spacing: 0.14em; color: var(--lime); font-weight: 800`), `h1` (`font-size: clamp(32px, 4.4vw, 54px); line-height: 1.03; letter-spacing: -0.03em; font-weight: 800` with `<em>` in `var(--lime)` normal style), `<p>` (`font-size: 15px; color: #e2f1e8`), and `.btn.light` CTA.
  - Right `.hero-art`: 3 tilted product image tiles (`.t1`, `.t2`, `.t3` with `14px`–`18px` radius, white border, subtle rotation) and `.deal-sticker` (`92px × 92px` rounded-full `--lime` badge with `-6deg` rotation).
  - Bottom `.dots`: Slide indicator dots (`8px` circles, active widens to `24px` in `--lime`).

### 3.4 Benefits Strip (`.benefits`)
- 4-column grid (`grid-template-columns: repeat(4, 1fr); gap: 14px; margin-top: 18px`).
- Each `.benefit`: White card, `border: 1px solid var(--line); border-radius: 14px; padding: 14px 16px`, `40px × 40px` `#eef4ef` icon box + bold title (`14px`) + muted subtitle (`12px`).

### 3.5 Category Sections (`.catgrid` & `.popular` & `.category-modal`)
- **Shop by category (`.catgrid`):** `grid-template-columns: repeat(10, minmax(0, 1fr)); gap: 10px`. Each `.catcard` has `padding: 9px; border-radius: 14px; background: #fff; border: 1px solid var(--line)`, square `aspect-ratio: 1` image on `#f4f7f4` with `object-fit: contain`, and `12px` bold label. Hover lifts `-2px` and tints border `#b6d6c1`.
- **Popular categories (`.popular`):** `grid-template-columns: repeat(4, 1fr); gap: 14px`. Each `.pop` card displays `16/10` image, category title (`16px`), and `"Explore collection →"` link.
- **All Categories Modal (`.category-modal`):** 4-column grid inside `<dialog id="modal">` listing all department names with item counts.

### 3.6 Promotional Offer Cards (`.offergrid`) & Promo Strip (`.shopstrip`)
- **Offer Grid (`.offergrid`):** `grid-template-columns: 1.15fr 1fr 1fr; gap: 14px`.
  - `.offer`: `min-height: 190px; border-radius: 18px; padding: 22px; color: #fff`, dark green gradient (`#084a31` → `#137e4e`), `.a` variant (`#0a5f3d` → `#1f925b`), `.b` variant (`#173a2a` → `#087443`).
  - Contains `.tag` pill (`background: rgba(255,255,255,0.14); border-radius: 999px; font-size: 11px`), `h3` (`24px`), `<p>`, and `.btn.light`.
- **Shop Strip (`.shopstrip`):** Full-width dark gradient banner (`border-radius: 18px; padding: 22px 26px; display: flex; justify-content: space-between; align-items: center`), with `h3` (`24px`) and `.btn.light` CTA.

### 3.7 Product Cards (`.products` & `.product`)
- **Grid (`.products`):** `grid-template-columns: repeat(6, minmax(0, 1fr)); gap: 14px`.
- **Card (`.product`):**
  - Flex column, `background: #fff; border: 1px solid var(--line); border-radius: 16px; overflow: hidden`. Hover: `box-shadow: 0 12px 28px rgba(17,40,28,0.08); transform: translateY(-2px)`.
  - **Image box (`.productpic`):** `aspect-ratio: 1; background: linear-gradient(180deg, #fafdfa, #edf4ee); padding: 14px`, `object-fit: contain`.
    - Top-left `.discount` badge: `background: #e5efe8; color: var(--dark); font-size: 11px; font-weight: 800; padding: 4px 8px; border-radius: 999px` (e.g. `33% OFF`).
    - Top-right `.wish` button: `34px × 34px` rounded-full white button with heart icon; `.wish.on` turns `#fdecec` background and `#c62828` fill/stroke.
  - **Info body (`.info`):** `padding: 13px; display: flex; flex-direction: column; gap: 8px; flex: 1`.
    - `.category-label`: `font-size: 11px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.04em; color: var(--muted)`.
    - `.name`: `font-size: 14px; font-weight: 700; line-height: 1.35`, 2-line clamp (`-webkit-line-clamp: 2`).
    - `.price`: `margin-top: auto; display: flex; align-items: baseline; gap: 8px`, `strong` (`18px; font-weight: 800`) + `<del>` (`12px; color: var(--muted)`).
    - `.add` button: Full-width `#eef4ef` pill/rounded button (`border-radius: 9px; padding: 9px; color: var(--dark); font-weight: 700; font-size: 13px`), hover swaps to `background: var(--green); color: #fff`.

### 3.8 Catalog Filters & Sorting (`.filters`)
- Flex wrap row (`gap: 8px; align-items: center; margin-bottom: 16px`).
- Filter pills (`button`): `padding: 8px 14px; border-radius: 999px; border: 1px solid var(--line); background: #fff; font-size: 13px; font-weight: 600`. Active (`.on`): `background: var(--green); color: #fff; border-color: var(--green)`.
- Sort `<select id="sort">`: `margin-left: auto; padding: 8px 12px; border-radius: 9px; border: 1px solid var(--line); font-weight: 600`. Options: `Featured`, `Price: Low to high`, `Price: High to low`, `Biggest savings`.

### 3.9 FAQ & Contact Us (`.faq-contact`)
- 2-column grid (`grid-template-columns: 1fr 1fr; gap: 18px`).
- Each `.panel`: `background: #fff; border: 1px solid var(--line); border-radius: 18px; padding: 24px`.
- **FAQ (`#faq`):** 6 `<details>` elements with `border-bottom: 1px solid var(--line); padding: 11px 0` and custom `+` / `−` pseudo-element indicator.
- **Contact (`#contact`):** 2-column `.contactform` grid (`gap: 10px`), `.wide` spans 2 columns, inputs have `border: 1px solid var(--line); border-radius: 10px; padding: 10px 12px; background: #fbfdfb`.

### 3.10 Newsletter & Footer (`.newsletter` & `.footer`)
- **Newsletter (`.newsletter`):** `background: var(--green); color: #fff; padding: 28px 0; margin-top: 52px`. Flex row with email input + `.btn` (`background: var(--dark)`).
- **Footer (`.footer`):** `background: #042c1d; color: #c7ddd0; padding: 40px 0 24px`.
  - `.footgrid`: `grid-template-columns: 1.5fr 1fr 1fr 1fr; gap: 24px`. White-pill `.footlogo` (`width: 155px; background: #fff; padding: 6px 10px; border-radius: 10px`).
  - `.copyright`: `border-top: 1px solid rgba(255,255,255,0.12); margin-top: 26px; padding-top: 16px; display: flex; justify-content: space-between; flex-wrap: wrap; font-size: 12px; color: #9fc0ad`.

### 3.11 Drawers, Modals & Toast
- **Slide-over Drawer (`aside.drawer`):** Right-anchored `width: min(410px, 100vw)`, transforms `translateX(100%)` → `translateX(0)` when `.open`. Used for both Cart and Wishlist.
- **Dialog (`dialog#modal`):** Centered `width: min(760px, 92vw); border-radius: 18px; border: 1px solid var(--line); padding: 0` with `.dialoghead` and `.quick` 2-column layout (`280px 1fr` image + details + `"Add to cart"` + `"Save"`).
- **Toast (`#toast`):** Fixed bottom-right (`right: 18px; bottom: 18px; background: var(--ink); color: #fff; padding: 12px 16px; border-radius: 12px`).

---

## 4. Design System Tokens

### 4.1 Color Palette
| Token / Usage | Hex / Value | Role |
| :--- | :--- | :--- |
| `--green` | `#087443` | Primary brand green, buttons, active pills, search border, newsletter bg |
| `--dark` | `#064b31` | Top bar bg, dark button hover/newsletter CTA, discount text |
| `--lime` | `#d6f282` | Hero headline `em`, eyebrow kicker, deal sticker bg, active dot |
| `--ink` | `#172c22` | Primary body text, headings, toast bg |
| `--muted` | `#64746b` | Secondary descriptions, `<del>` MRP, category labels |
| `--line` | `#e1e9e3` | Card borders, section dividers, input borders |
| `--bg` | `#f5f7f5` | Page background |
| `--white` | `#fff` | Card, header, drawer, modal surface |
| Focus ring | `#94ce58` | `:focus-visible { outline: 3px solid #94ce58; outline-offset: 2px }` |
| Sale link | `#b42318` | `.nav .sale` (`% Special Offers`) |
| Wishlist active | `#fdecec` / `#c62828` | `.wish.on` background and heart icon fill/stroke |
| Footer bg | `#042c1d` | Footer background (`#c7ddd0` text, `#9fc0ad` copyright) |

### 4.2 Typography & Layout Spacing
- **Font Family:** `Inter, Arial, sans-serif` (in Next.js, load `Inter` via `next/font/google`).
- **Base Body:** `15px / 1.5`.
- **Container (`.wrap`):** `max-width: 1440px; margin: auto; padding: 0 36px`.
- **Section Rhythm:** `.section { margin-top: 42px }`, `.section-head { margin-bottom: 16px }`.
- **Heading Scale:** Hero `h1` `clamp(32px, 4.4vw, 54px)`, Section `h2` `clamp(21px, 2.2vw, 27px)`, Promo `h3` `24px`, Product card `h4`/`.name` `14px`.

---

## 5. Responsive Behavior

| Breakpoint | Key Layout Changes |
| :--- | :--- |
| **Desktop (`> 1100px`)** | `.wrap` `36px` side padding; `.hero-layout` `225px minmax(0,1fr)`; `.catgrid` 10 cols; `.products` 6 cols; `.offergrid` `1.15fr 1fr 1fr`; `.popular` & `.benefits` 4 cols; `.faq-contact` 2 cols; `.footgrid` `1.5fr 1fr 1fr 1fr`. |
| **Tablet (`<= 1100px`)** | `.wrap` `22px` side padding; `.hero-layout` `190px 1fr`; `.hero` `27px` padding; `.catgrid` 8 cols; `.products` 4 cols; `.actions` gap `12px`; `.mainhead` gap `20px`; `.offer h3` `21px`. |
| **Mobile (`<= 760px`)** | `.wrap` `13px` side padding; `.top .wrap > div:last-child` hidden; `.logo` `121px`; `.mainhead` wraps with `.search` moving to row 2 (`order: 3; flex-basis: 100%`); `.side` hidden; `.hero` `min-height: 300px`, `.hero-art` hidden (`display: none`), `.hero h1` `39px`; `.benefits` 2 cols; `.catgrid` 5 cols; `.products` 2 cols; `.offergrid` 1 col; `.popular` 2 cols; `.shopstrip` stacks vertically; `.faq-contact` 1 col; `.newsletter .wrap` stacks vertically; `.footgrid` 2 cols; `.category-modal` 2 cols. |
| **Small Mobile (`<= 360px`)** | `.hero h1` `33px`; `.catgrid` 4 cols; `.quick` 1 col; `.footgrid` 1 col. |

---

## 6. Assets, Icons & Third-Party Dependencies

1. **Brand Logo:** Embedded as `data:image/png;base64,...` in `referance-html/ceencart.html` (`header` & `footer`). Extract to `public/images/ceecart-logo.png` (or optimized SVG) for Next.js `next/image`.
2. **Inline SVG Icons (`paths` map):** 9 icons (`user`, `heart`, `cart`, `menu`, `bag`, `truck`, `tag`, `headset`, `plus`). Map directly to `lucide-react` (`User`, `Heart`, `ShoppingCart`, `Menu`, `ShoppingBag`, `Truck`, `Tag`, `Headphones`, `Plus`), which is already installed in Phase 1.
3. **Sample Product Images (`img.yenomart.com` & SVG fallback `art`):** Reference-only demo data. **Do not** copy `P`, `CATS`, or `img.yenomart.com` URLs into CeeCart. Production images must load from TiDB + Cloudinary `public_id`s, with a clean neutral fallback SVG/icon when a product has no image.
4. **Injected Preview Scripts:** The trailing scripts in `referance-html/ceencart.html` (`__gbcProblem`, `/__gbc/presence.js`, `cdnf.groupbuyclub.com`, `_sentry`, Cloudflare beacon) are preview-host artifacts and must be ignored.

---

## 7. Interactive Functionality in Reference vs. Production Mapping

| Reference Feature | Reference Implementation | Production CeeCart Mapping (Phases 4B–11) |
| :--- | :--- | :--- |
| Search (`#searchForm`) | Filters in-memory `P[]` and scrolls to `#catalog` | Navigate to `/search?q=...` or filter catalog via TiDB parameterized `GET /api/products` |
| Department / Filter Nav | `choose(cat)` sets active filter chip & updates `#catalogGrid` | Link to `/categories/[slug]` and `/products` with URL query params (`?category=...&sort=...`) |
| Hero Carousel (`slides[]`) | 3 hardcoded slides, auto-rotates every 5500ms, dot controls | Dynamic `banners` table from TiDB (desktop + mobile Cloudinary images, heading, description, CTA, display order, schedule) |
| Product Quick View (`quick(id)`) | `<dialog id="modal">` preview | Quick View modal **plus** full SEO-ready `/products/[slug]` detail page |
| Cart & Wishlist | `localStorage` (`ceecart-cart`, `ceecart-wish`) + slide-over drawer | Hybrid: guest `localStorage` / session cookie synced with TiDB `carts` & `wishlists` for authenticated users; slide-over drawer + `/cart` & `/checkout` |
| Account (`openAccount()`) | Preview stub modal | `/login`, `/register`, `/account` (wired to Phase 3 Argon2id + `auth_sessions` APIs) |
| Contact & Newsletter | Downloads `.txt` file / toast stub | `/api/contact` (Brevo transactional notification) + policy/about pages (`/about`, `/contact`, `/privacy`, `/terms`, `/shipping-returns`) |

---

## 8. Recommended Next.js Component Architecture

```text
src/
├── app/
│   ├── (storefront)/
│   │   ├── layout.tsx              # AnnouncementBar + Sticky Header + Footer + Cart/Wishlist Drawer Provider
│   │   ├── page.tsx                # Server Component: TiDB queries for banners, categories, new arrivals, offers, catalog
│   │   ├── products/
│   │   │   ├── page.tsx            # Full filterable & sortable catalog
│   │   │   └── [slug]/page.tsx     # Dynamic product detail page + variants + SEO metadata
│   │   ├── categories/[slug]/page.tsx
│   │   ├── search/page.tsx
│   │   ├── cart/page.tsx
│   │   ├── checkout/page.tsx       # Phase 7–9 (PayU + COD advance)
│   │   ├── account/                # Phase 11 (Profile, Addresses, Orders)
│   │   ├── login/page.tsx & register/page.tsx
│   │   ├── orders/track/page.tsx   # Guest order tracking (Phase 3 token)
│   │   └── (static)/               # /about, /contact, /privacy, /terms, /shipping-returns
├── components/
│   ├── layout/
│   │   ├── AnnouncementBar.tsx
│   │   ├── StoreHeader.tsx         # Logo, SearchForm, Account/Wishlist/Cart triggers, NavBar
│   │   ├── StoreFooter.tsx
│   │   └── CartWishlistDrawer.tsx  # Client Component slide-over drawer + Toast
│   ├── storefront/
│   │   ├── DepartmentSidebar.tsx
│   │   ├── HeroCarousel.tsx        # Client Component for slide rotation + dots
│   │   ├── BenefitsStrip.tsx
│   │   ├── CategoryGrid.tsx
│   │   ├── OfferGrid.tsx
│   │   ├── ProductCard.tsx         # Matches .product card + discount badge + wishlist heart + add button
│   │   ├── CatalogSection.tsx      # Filter pills + Sort select + Product grid
│   │   ├── FaqAccordion.tsx
│   │   └── ContactForm.tsx
```

---

## 9. Missing Assets & Unclear Design Details (For User Confirmation)

Before implementing Phase 4B (Customer-Facing Storefront), please confirm:

1. **Logo Asset:** Should we extract the embedded PNG logo from `referance-html/ceencart.html` into `public/images/ceecart-logo.png`, or will you provide a higher-resolution SVG/PNG brand logo?
2. **Initial Storefront Content (Empty-State Behavior):** Because Phase 0 forbids fake products, demo banners, or `img.yenomart.com` URLs, when TiDB has 0 products or 0 banners initially, how should the homepage sections (`HeroCarousel`, `CategoryGrid`, `OfferGrid`, `New Arrivals`, `All Products`) behave before the Admin adds real records in Phase 5? (Recommended: show a clean empty-state message or hide empty optional sections gracefully while keeping the Hero frame and layout intact.)
3. **Offer Cards & Price-Point Strip (`#offers` & `.shopstrip`):** In the reference, `"More reasons to shop"` (3 cards) and `"Under ₹299"` strip are hardcoded promos. Should these be driven by Admin-configurable `banners` / `homepage_settings` / `coupons` in TiDB, or kept as configurable store settings?
4. **Newsletter & FAQ:** Should the newsletter subscription form persist subscribers to TiDB or be omitted/wired to Brevo? Should the FAQ items be static store copy or Admin-editable?
5. **Inner Pages Styling:** The reference only illustrates the homepage + quick-view modal + cart/wishlist drawer. Confirm that inner pages (`/products/[slug]`, `/cart`, `/checkout`, `/account`, `/login`, `/register`, policy pages) should strictly reuse the exact same design tokens (`#087443`, `#064b31`, `#d6f282`, `#f5f7f5`, `#e1e9e3`, `Inter`, `14px`–`18px` card radii).

---

**Phase 4A Status:** Complete. Waiting for user review and approval before implementing Phase 4B storefront components.
