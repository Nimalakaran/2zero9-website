# 2zero9 corporate website
Standalone source package for the existing 2zero9 repository. This is the public corporate/marketing website, not a replacement for any operational application.

## What's included
- A responsive homepage, four individual service pages, driver onboarding, business partnerships, about, help/FAQ, safety, legal links hub and 404 page.
- Existing 2zero9 logo and original home-page assets supplied by the owner from their saved files.
- A native HTML/CSS/JavaScript static site, with a zero-dependency Node.js build. There is no account or payment backend, analytics tag, tracking script, customer-data collection form or extra database. Enquiry buttons open the user's email client.
- Clear distinctions between the existing food web app and planned services. No claims of rideshare approval or live freight/parcel bookings; no unverified launch prices or app-store links.
- SEO title and description, social sharing metadata, sitemap for a configured production build, a mobile menu, keyboard navigation and accessible page structure.
- Separate configuration file: `src/config.mjs`.

## Local preview
Node.js 18+ is required. Extract this folder into a temporary location or the existing repository; do not overwrite repo root files.

```sh
cd 2zero9-website
npm run build
npm test
npm run preview
```

Open http://127.0.0.1:4173/. The build outputs `dist/`. Preview pages use noindex and robots.txt disallows indexing. No npm packages need installing.

## Kiro handoff
1. Inspect the existing GitHub repository and its conventions. Create a new branch (e.g. `feature/corporate-website`). Add the contents of this folder under an isolated path such as `apps/website/` or `website/`. Keep package.json, scripts, src and assets together. Do **not** replace root build files or change existing customer, driver, restaurant, admin or registration code.
2. Confirm the actual production app links and whether the service status is accurate. Defaults use `https://food.2zero9.com.au/` and `https://fooddriver.2zero9.com.au/`; food is shown as a Perth web pilot. Rides, parcels and trucks are marked coming soon. Update copy consistently if the confirmed launch plan differs.
3. Populate the exact, public HTTPS URLs of the **existing approved** privacy policy, account deletion page, terms and refund/cancellation rules in `src/config.mjs`. Confirm the published legal content covers each app and service correctly. If policies are app-specific, extend the config and legal page to route customer and driver users to their respective policies. Do not invent policy text or publish a preview placeholder. Confirm in-app deletion entry points and the actual process; the corporate legal link hub does not implement deletion.
4. Set verified business phone and address if approved and required by the support/store listing. Current support email is `support@2zero9.com.au`, which has been tested by Nim. If a formal service/business address is required, ask Nim which address to publish; do not infer it. Add app-store links only once confirmed. For an actual waitlist or partner intake form, use a separately approved backend and privacy/disclosure flow; currently enquiries are email links.
5. Run `npm run build` and `npm test`, then device/QA checks below. When policy links have been set, use `npm run build:production` and `npm test`; production build intentionally refuses to run when required legal links are missing.
6. Configure this as an isolated static hosting build target (e.g. a separate Amplify app or static hosting target within the existing account, using the repository's website folder as the app root). Build command: `npm run build:production`; artifact directory: `dist` relative to the website folder. Use the host's directory index support (for /about/, /help/, etc.) and custom 404 handling, not a catch-all rewrite to the homepage. Add proper cache-control and security headers aligned with the hosting platform. Test a preview/non-production branch before any public DNS change.
7. Review DNS in Route 53 and existing Amplify domain mappings. After Nim approves public release, connect `2zero9.com.au` and `www.2zero9.com.au` with HTTPS and one canonical redirect. Preserve all existing app subdomain records, Microsoft 365 MX/TXT/SPF/CNAME records and AWS SES DKIM, MAIL FROM and related DNS settings. Do not change nameservers, Cognito pools, API Gateway, databases, Stripe configuration or existing Amplify apps.
8. Submit a reviewable pull request and share the preview URL, screenshots, exact file changes, test results, configured policy URLs, domain mapping plan and rollback steps. Do not merge/deploy production without owner's authorization.

## QA checklist
- Desktop (1440×900), tablet (768px wide), iPhone Safari (390px and 320px), and Android Chrome.
- Responsive header and menu, keyboard focus, links and touch targets, readable text, no unintended horizontal overflow.
- Navigate each service, drive, partner, about, support, safety and legal page. Refresh each direct URL and confirm it loads. Confirm back button, 404 status and anchor navigation.
- Click live food and driver links, mailto enquiry links and FAQ disclosure panels. Confirm email aliases receive test mail. Ensure non-food services remain coming soon until operational.
- Check exact policy and deletion URLs are public, correct, working and reachable without login; verify in-app deletion flow. Verify business contact information and approved app store links.
- Check images, alt text, contrast and Web Vitals. Inspect DevTools console/network for errors; verify no secrets or sensitive data in generated files. Test HTTPS and ensure existing app and email routes continue to work.
- Test production build, robots and sitemap when legal URLs have been configured.

## Validation performed in this handoff
- Node build produced 12 HTML pages; automated tests verify 292 internal page links/anchors and local assets. Local HTTP checks passed 14 routes/assets and the custom 404. The production gate correctly blocked the unconfigured policy URLs.
- The available Chromium executable in the authoring workspace could not launch; browser rendering and real-device interaction checks are explicitly outstanding. This package is not production deployed or production approved.
- Repository contents, current policy URLs and AWS hosting settings were not available to the author; Kiro must inspect them rather than blindly merging.
