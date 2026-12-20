# Request for Kiro

Please integrate the supplied 2zero9 corporate website source into our existing repository on a separate feature branch. Inspect the repository first, choose an isolated website folder, and keep our current applications, backend, CI/CD workflows and DNS configuration intact.

Use the original logo and assets supplied. The main website is for public information, marketing and onboarding; the live app links remain food.2zero9.com.au and fooddriver.2zero9.com.au. Keep rides, parcel delivery and trucks marked coming soon unless I confirm their launch status. The support address is support@2zero9.com.au.

Please locate and add our real existing, public privacy, account-deletion, terms and refund/cancellation URLs in src/config.mjs (do not guess or replace legal content). Confirm in-app deletion continues to meet the store requirements. Add confirmed App Store and Google Play links only after approval.

Build and test the site in a preview environment, including desktop and phone widths, direct routes, accessibility and actual app/policy links. Share a preview URL and pull request for review before production deployment. Configure the corporate website as a separate static deployment target with dist/ as the artifact directory; preserve all existing app deployments. After approval, map the root and www hostnames, leaving all 2zero9 app subdomains, Microsoft 365 and AWS SES records untouched.

Please report any missing legal links, launch-state assumptions or integration conflicts instead of publishing incomplete placeholders.
