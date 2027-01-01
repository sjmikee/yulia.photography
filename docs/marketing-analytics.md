# Website traffic in the CRM

From the signed-in CRM dashboard choose **תנועה באתר**, the last menu item. The traffic section has three linked views.

| Tab             | URL                            | What it shows                                                                                                               |
| --------------- | ------------------------------ | --------------------------------------------------------------------------------------------------------------------------- |
| סקירת תנועה     | `/clients/marketing/analytics` | Historical GA4 visitors, acquisition, landing pages, page views, active engagement and events. Opens by default.            |
| מבקרים בזמן אמת | `/clients/marketing/live`      | Active web users in the last 5 and 30 minutes, plus devices, page titles and actions. Refreshes while visible.              |
| חיפוש בגוגל     | `/clients/marketing/seo`       | Search Console clicks, impressions, queries, pages, trends and opportunities, plus sitemap status and on-demand inspection. |

The tabs share the CRM session and use read-only Google access. Historical views retain their own date and comparison parameters in the URL. Traffic uses the GA4 property's reporting timezone. Search uses Pacific reporting dates. The three views require no new database tables or migrations.

[Local verification](marketing-preview.md) · [GA4 setup](marketing-ga4.md) · [Google Search setup](marketing-search.md)
