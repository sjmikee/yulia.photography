"""Check a loopback-only demo through the real CRM login and navigation."""
import os
from datetime import datetime, timedelta
from zoneinfo import ZoneInfo
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright, expect

origin = f"http://127.0.0.1:{int(os.getenv('LOCAL_REVIEW_PORT', '4321'))}"
prefix = "/clients/marketing/"
pages = ["analytics", "live", "seo"]
mutations = ["inspect"]
api = origin + "/api/marketing/"

with sync_playwright() as playwright:
    browser = playwright.chromium.launch(executable_path=os.getenv("CHROMIUM_PATH"))
    for width in [390, 1440]:
        context = browser.new_context(viewport={"width": width, "height": 844})
        context.route("**/*", lambda route: route.continue_()
                      if urlsplit(route.request.url).netloc == urlsplit(origin).netloc
                      else route.abort())
        page = context.new_page()
        request = context.request
        for slug in pages:
            response = request.get(origin + prefix + slug, max_redirects=0)
            assert response.status in (302, 303, 307)
            assert response.headers["location"].endswith("/clients/login")
        for slug in ["live"]:
            assert request.get(api + slug).status == 401
        for slug in mutations:
            assert request.post(api + slug, headers={"Origin": origin}).status == 401
        page.goto(origin + "/clients/dashboard")
        page.locator("[name=username]").fill(os.environ["LOCAL_REVIEW_USER"])
        page.locator("[name=password]").fill(os.environ["LOCAL_REVIEW_PASSWORD"])
        page.locator("button[type=submit]").click()
        page.wait_for_url("**/clients/dashboard")
        menu = page.get_by_role("navigation", name="ניהול לקוחות")
        entry = menu.get_by_role("link", name="תנועה באתר")
        expect(menu.locator('a[href*="/marketing/"]')).to_have_count(1)
        default_url = origin + prefix + "analytics"
        expect(menu.get_by_role("link").last).to_have_text("תנועה באתר")
        entry.click()
        expect(page).to_have_url(default_url)
        today = datetime.now(ZoneInfo("Asia/Jerusalem")).date()
        yesterday = today - timedelta(days=1)
        assert page.locator("select[name=preset]").input_value() == "today"
        expect(page.locator(".m-range summary")).to_contain_text("היום")
        expect(page.locator(".m-dates")).to_contain_text(f"{today} – {today}")
        expect(page.locator(".m-dates")).to_contain_text(f"{yesterday} – {yesterday}")
        expect(page.get_by_text("הנתונים להיום חלקיים", exact=False)).to_be_visible()
        page.goto(default_url + "?preset=custom&start=2025-05-02&end=2025-05-06&compare=year")
        assert page.locator("select[name=preset]").input_value() == "custom"
        assert page.locator("select[name=compare]").input_value() == "year"
        expect(page.locator(".m-dates")).to_contain_text("2025-05-02 – 2025-05-06")
        expect(page.locator(".m-dates")).to_contain_text("2024-05-02 – 2024-05-06")
        expect(page.get_by_text("הנתונים להיום חלקיים", exact=False)).to_have_count(0)
        page.goto(default_url + "?preset=28")
        assert page.locator("select[name=preset]").input_value() == "28"
        expect(page.locator(".m-dates")).to_contain_text(f"{today - timedelta(days=28)} – {yesterday}")
        click_table = page.get_by_role("table", name="לחיצות ליצירת קשר לפי עמוד", exact=True)
        expect(click_table.get_by_role("columnheader", name="לחיצות")).to_be_visible()
        expect(click_table.get_by_role("cell", name="/pricing/couples", exact=True)).to_be_visible()
        assert int(click_table.locator("tbody tr").first.locator("td").last.inner_text()) > 0
        tabs = page.get_by_role("navigation", name="תצוגות תנועה באתר")
        expect(tabs.get_by_role("link")).to_have_count(3)
        for slug in pages:
            link = tabs.locator(f'a[href="{prefix}{slug}"]')
            link.click()
            expect(link).to_have_attribute("aria-current", "page")
            assert link.evaluate("(a) => getComputedStyle(a).backgroundColor") == "rgb(224, 0, 4)"
            expect(entry).to_have_attribute("aria-current", "page" if slug == "analytics" else "location")
            expect(page.locator(".m-demo").first).to_be_visible()
            assert page.locator("html").get_attribute("dir") == "rtl"
            assert page.evaluate("document.documentElement.scrollWidth <= innerWidth"), slug
            assert page.locator('meta[name=referrer][content=no-referrer]').count()
            if slug in ["analytics", "seo"]:
                chart = page.locator(".m-chart svg").first
                assert chart.locator("path[stroke-width]").evaluate("(p) => getComputedStyle(p).stroke") == "rgb(224, 0, 4)"
                assert chart.locator("path").nth(1).evaluate("""p => {
                    const sample = document.createElement('i');
                    sample.style.color = getComputedStyle(p).getPropertyValue('--m-tint');
                    p.closest('.m-chart').append(sample);
                    const match = getComputedStyle(p).fill === getComputedStyle(sample).color;
                    sample.remove();
                    return match;
                }""")
                page.locator(".m-range summary").click()
                page.locator("select[name=preset]").select_option("7")
                page.locator(".m-range button").click()
                page.wait_for_url("**/*preset=7*")
                expect(link).to_have_attribute("aria-current", "page")
                assert page.locator("select[name=preset]").input_value() == "7"
            assert "no-store" in request.get(origin + prefix + slug).headers["cache-control"]
        for slug in mutations:
            assert request.post(api + slug, headers={"Origin": "https://unrelated.invalid"}).status == 403
        # The production adapter smoke checks retired URLs. In dev the prerendered
        # catch-all can discard cookies while rendering its 404, redirecting to login.
        page.goto(origin + "/")
        page.evaluate("""() => {window.navigationCanary = true; const a=document.createElement('a');
                      a.href='/clients/marketing/analytics'; a.id='private-boundary'; a.textContent='CRM';
                      document.body.prepend(a);}""")
        page.locator("#private-boundary").click()
        expect(page.locator(".m-demo").first).to_be_visible()
        assert page.evaluate("window.navigationCanary === undefined")
        context.close()
        print(f"PASS {width}px authentication, route guards, RTL navigation and private document")
    browser.close()
