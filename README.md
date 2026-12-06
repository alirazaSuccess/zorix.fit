# ZORIX.fit — Custom Commerce Platform

ZORIX.fit is a custom e-commerce platform for fashion and everyday essentials. It includes a Next.js storefront, a secure admin workspace, a Cloudflare commerce API, and a D1 database.

## Technology

- Next.js App Router, React 19 and TypeScript
- Tailwind CSS v4 and Lucide icons
- Cloudflare Workers for commerce APIs
- Cloudflare D1 for products, collections, customers' orders, content and analytics
- Cloudinary for product and storefront imagery
- Vercel for the storefront deployment

## Main modules

- Storefront: homepage, shop, collections, product details, cart and COD checkout
- Admin: overview, products, variants, collections, orders, analytics, visitors, content, media, newsletter, admin users, themes and settings
- Backend: authenticated admin APIs, public storefront APIs, inventory updates, COD orders, email alerts and optional WhatsApp Cloud API alerts

## Project structure

See [docs/PROJECT-MAP.md](docs/PROJECT-MAP.md) for the complete folder map, routes, API flow and active Worker entrypoint.

## Local development

Requirements: Node.js 20.9 or later.

```bash
npm install
npm run dev
```

Open http://localhost:3000.

## Validation

```bash
npm run typecheck
npm run lint
npm run build
```

## Environment and services

- Set `COMMERCE_API_URL` in the Vercel environment for the Cloudflare Worker origin.
- Configure Cloudinary, SMTP and optional Meta WhatsApp Cloud API credentials as Cloudflare Worker bindings/secrets.
- Keep real credentials out of source files and `.env.example`.
- Worker configuration and D1 migrations are in `workers/commerce-api`.

## Database and deployment notes

The production D1 database already contains the `orders.is_deleted` soft-delete column. The initial schema migration also defines it for fresh databases. Check the target database and migration history before applying migrations; do not re-run the initial schema against an existing production database.

The active Cloudflare Worker entrypoint is `workers/commerce-api/src/index.js`, configured in `workers/commerce-api/wrangler.toml`.

## Brand direction

ZORIX uses an original visual identity and a premium editorial fashion-store layout. Reference websites are for design direction only; third-party branding and photography are not copied.
