"""Optional Playwright smoke test for a local synthetic CRM running in demo mode."""
import os
from playwright.sync_api import sync_playwright, expect

origin = f"http://127.0.0.1:{int(os.getenv('LOCAL_REVIEW_PORT', '4321'))}"
path = "/api/marketing/live"
with sync_playwright() as playwright:
    browser = playwright.chromium.launch(executable_path=os.getenv("CHROMIUM_PATH"))
    page = browser.new_page(viewport={"width": 390, "height": 844})
    assert page.request.get(origin + path).status == 401
    page.goto(origin + "/clients/marketing/live")
    expect(page).to_have_url(origin + "/clients/login")
    page.locator("[name=username]").fill(os.environ["LOCAL_REVIEW_USER"])
    page.locator("[name=password]").fill(os.environ["LOCAL_REVIEW_PASSWORD"])
    page.locator("button[type=submit]").click()
    page.wait_for_url("**/clients/dashboard")
    fixture = page.request.get(origin + path).json()
    assert fixture["pages"] and fixture["actions"]
    page.get_by_role("link", name="תנועה באתר", exact=True).click()
    page.wait_for_url("**/clients/marketing/analytics")
    page.clock.install()
    requests = []

    def respond(route):
        requests.append(route.request.method)
        report = {"at": "2026-12-06T08:30:00Z", "five": 3, "thirty": 9,
                  "devices": [{"name": "נייד", "users": 7}],
                  "pages": [{"name": "גלריית צילומי זוגיות", "count": 12}],
                  "actions": [{"name": "לחיצה ליצירת קשר", "count": 3}]}
        if len(requests) == 2:
            route.fulfill(status=503, json={"error": "שגיאה זמנית"})
        else:
            if len(requests) == 3:
                report.update(five=4, devices=None, pages=None, actions=[])
            if len(requests) == 1:
                report.update(actions=None)
            route.fulfill(json=report)

    page.route(origin + path, respond)
    page.get_by_role("link", name="מבקרים בזמן אמת").click()
    expect(page.locator(".m-demo")).to_be_visible()
    panel = page.locator("live-visitors")
    expect(panel.locator("[data-five]")).to_have_text("3")
    expect(panel.locator("[data-thirty]")).to_have_text("9")
    expect(panel.locator("[data-note=actions]")).to_contain_text("אינם זמינים")
    expect(panel.locator("[data-table=pages]")).to_contain_text("12")
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
    assert page.locator("html").get_attribute("dir") == "rtl"
    page.clock.fast_forward(60000)
    expect(panel.get_by_role("status")).to_contain_text("נתונים שמורים")
    expect(panel.locator("[data-five]")).to_have_text("3")
    expect(panel.locator("[data-table=pages]")).to_contain_text("12")
    expect(panel.locator("[data-note=pages]")).to_contain_text("לא עודכנה")
    page.evaluate("""Object.defineProperty(document,'hidden',{configurable:true,value:true});
                  document.dispatchEvent(new Event('visibilitychange'));""")
    page.clock.fast_forward(180000)
    assert len(requests) == 2
    page.evaluate("delete document.hidden; document.dispatchEvent(new Event('visibilitychange'));")
    expect(panel.locator("[data-five]")).to_have_text("4")
    expect(panel.locator("[data-device-status]")).to_contain_text("הפילוח לא עודכן")
    expect(panel.locator("[data-devices]")).to_contain_text("7")
    expect(panel.locator("[data-note=pages]")).to_contain_text("לא עודכנה")
    expect(panel.locator("[data-table=pages]")).to_contain_text("12")
    expect(panel.locator("[data-note=actions]")).to_contain_text("לא דווחה פעילות")
    page.clock.fast_forward(60000)
    expect(panel.locator("[data-device-status]")).to_be_empty()
    expect(panel.get_by_role("status")).to_contain_text("עדכון אחרון")
    expect(panel.locator("[data-note=pages]")).to_be_empty()
    expect(panel.locator("[data-table=actions]")).to_contain_text("לחיצה ליצירת קשר")
    assert len(requests) == 4
    browser.close()
    print("PASS mobile RTL, authentication, 60-second visible polling, stale data and recovery")
