# ZORIX.fit — Project Map

## Runtime architecture

- **Storefront:** Next.js App Router in `src/app`.
- **Reusable UI:** `src/components`.
- **Shared browser logic:** `src/lib`.
- **Commerce backend:** Cloudflare Worker in `workers/commerce-api/src/index.js`.
- **Database:** Cloudflare D1, with SQL migrations in `workers/commerce-api/migrations`.
- **Product and storefront images:** Cloudinary, registered in D1 through the Worker media endpoints.
- **Hosting:** Vercel. The production Git branch is `main`; non-production branches receive Preview deployments.

The active Worker entrypoint is `workers/commerce-api/src/index.js`, as selected by `workers/commerce-api/wrangler.toml`. The adjacent `index.ts` is not the deployed entrypoint.

## Storefront routes

| Route | Purpose |
| --- | --- |
| `/` | Homepage, CMS sections, featured products and collections |
| `/shop` | Active product catalogue |
| `/collections/[slug]` | Products assigned to a collection |
| `/products/[slug]` | Product details, gallery and variants |
| `/cart` | Browser cart and checkout hand-off |
| `/checkout` | Cash-on-delivery checkout and order confirmation |
| `/[slug]` | Published content pages |

## Admin routes

- `/admin/login` and `/admin/setup`: admin authentication and first-time setup.
- `/admin`: overview and store KPIs.
- `/admin/products`: products, variants and inventory.
- `/admin/collections`: collection management and product assignment.
- `/admin/orders`: COD orders, fulfilment status, notes and soft deletion.
- `/admin/analytics` and `/admin/visitors`: storefront activity and visitor reporting.
- `/admin/content`: homepage sections, navigation and content pages.
- `/admin/media`: Cloudinary media library.
- `/admin/newsletter`: subscribers.
- `/admin/users`: admin accounts and roles.
- `/admin/themes`: storefront theme customisation.
- `/admin/settings`: store identity, shipping, email, customer WhatsApp contact, admin WhatsApp Cloud API alerts and COD availability.

The admin shell and navigation are in `src/app/admin/layout.tsx`. Most reusable admin workflows live in `src/components/admin/admin-data-page.tsx`; the small route files select a section.

## API flow

Browser requests use same-origin Next.js routes:

- `/api/admin/[...path]` proxies authenticated admin requests to Worker `/v1/admin/*`.
- `/api/storefront/[...path]` proxies public storefront and checkout requests to Worker `/v1/*`.
- `/api/analytics/events` records storefront events.
- `/api/newsletter/subscribe` handles newsletter subscriptions.

The Worker validates requests, checks admin sessions, reads/writes D1, manages inventory and orders, and handles email/WhatsApp notifications. Never put Cloudinary or Meta secrets in browser code or `.env.example`; configure them as Cloudflare Worker secrets.

## Key backend files

- `workers/commerce-api/src/index.js`: deployed Worker routes and business logic.
- `workers/commerce-api/wrangler.toml`: Worker name, D1 binding and migration directory.
- `workers/commerce-api/migrations/*.sql`: schema evolution for fresh and upgraded databases.
- `src/lib/cart.ts`: cart persistence and shared cart helpers.
- `src/components/site-header.tsx` / `site-footer.tsx`: shared storefront navigation and footer.

## Common commands

From the repository root:

```bash
npm install
npm run dev
npm run typecheck
npm run lint
npm run build
```

For Worker development, run the commands from `workers/commerce-api` and use the configured Wrangler D1 binding. Apply migrations only after checking the target D1 database and its existing migration history.
