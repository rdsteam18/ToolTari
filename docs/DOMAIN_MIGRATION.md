# ToolTari domain migration: .in to .com
Current production: https://www.tooltari.in/ (apex .in redirects here). On 25 Dec 2026, https://tooltari.com/ redirected to the .in apex; www.tooltari.com was not verified as working. Do not flip redirects until the new .com site has valid HTTPS and the same tested content. Netlify stays a separate site.
1. Confirm ownership and DNS/registrar access for tooltari.com and old .in domain. Preserve existing mail, TXT and unrelated DNS records.
2. Add .com (and optionally www) to the correct Vercel project, following its displayed DNS instructions. Verify certificate and all paths before switching.
3. Choose one canonical .com hostname; set VITE_SITE_URL to its HTTPS origin. Build and verify same-origin canonicals, robots and sitemap on every tool.
4. Set the old .in apex and www to permanent path-preserving redirects to the matching new .com URL; remove any reverse forwarding rule so there is no loop. Keep old domain registration and redirects if possible, for at least one year to preserve crawl signals. Do not renew automatically without permission.
5. Verify both apex/www, deep tool paths, query preservation, old aliases, real 404, Search Console ownership and sitemap. Submit Change of Address only once the old redirects work and new domain is verified. Update social profiles, AdSense, API origin, Firebase Auth authorized domains and support mailbox separately.
6. Monitor crawling/traffic and availability; restore previous configuration if new deployment fails. Neither search-engine ranking nor indexing is guaranteed.
Official guide: https://developers.google.com/search/docs/crawling-indexing/site-move-with-url-changes
