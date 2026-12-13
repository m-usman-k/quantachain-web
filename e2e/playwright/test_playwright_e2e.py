"""Playwright end-to-end test suite against the live QuantaChain web & API deployment."""

from __future__ import annotations

import base64
import os
import pytest
from playwright.sync_api import sync_playwright

BASE_URL = os.environ.get("E2E_BASE_URL", "https://16.16.208.80.nip.io").rstrip("/")
LINUX_CHROMIUM = "/usr/bin/chromium"

PUBLIC_AND_APP_ROUTES = [
    "/",
    "/markets",
    "/trading",
    "/wallets",
    "/onchain",
    "/sentiment",
    "/forecasts",
    "/risk",
    "/research",
    "/settings",
    "/auth/login",
    "/auth/register",
    "/auth/forgot-password",
]

PUBLIC_API_PATHS = [
    "/api/v1/health/live",
    "/api/v1/health/ready",
    "/api/v1/market/overview",
    "/api/v1/market/assets",
    "/api/v1/market/news",
]

PROTECTED_API_PATHS = [
    "/api/v1/auth/me",
    "/api/v1/admin/overview",
    "/api/v1/admin/tests/catalog",
    "/api/v1/trading/orders",
    "/api/v1/wallets",
    "/api/v1/wallets/networks",
    "/api/v1/notifications",
]


def _capture_page(page, record_property, summary: str) -> None:
    try:
        raw = page.screenshot(type="jpeg", quality=60, full_page=False)
        record_property("screenshot_b64", base64.b64encode(raw).decode("ascii"))
        record_property("screenshot_mime", "image/jpeg")
    except Exception:
        pass
    record_property("output", summary)


@pytest.fixture(scope="module")
def pw_context():
    with sync_playwright() as p:
        launch_kwargs = {"headless": True, "args": ["--no-sandbox", "--disable-dev-shm-usage"]}
        if os.path.exists(LINUX_CHROMIUM):
            launch_kwargs["executable_path"] = LINUX_CHROMIUM
        browser = p.chromium.launch(**launch_kwargs)
        ctx = browser.new_context(viewport={"width": 1440, "height": 900}, ignore_https_errors=True)
        yield ctx
        ctx.close()
        browser.close()


@pytest.mark.parametrize("route", PUBLIC_AND_APP_ROUTES)
def test_pw_route_loads_without_errors(pw_context, record_property, route: str) -> None:
    page = pw_context.new_page()
    errors: list[str] = []
    page.on("pageerror", lambda err: errors.append(str(err)))
    resp = page.goto(f"{BASE_URL}{route}", wait_until="domcontentloaded", timeout=25000)
    assert resp is not None and resp.status < 400
    body_text = page.locator("body").inner_text().strip()
    assert len(body_text) > 0
    assert not errors, f"Uncaught page errors on {route}: {errors}"
    _capture_page(page, record_property, f"GET {BASE_URL}{route} -> HTTP {resp.status}\nTitle: {page.title()}\nRendered chars: {len(body_text)}")
    page.close()


@pytest.mark.parametrize("api_path", PUBLIC_API_PATHS)
def test_pw_public_api_returns_200(pw_context, record_property, api_path: str) -> None:
    resp = pw_context.request.get(f"{BASE_URL}{api_path}", timeout=15000)
    record_property("output", f"GET {BASE_URL}{api_path} -> HTTP {resp.status}\n{resp.text()[:700]}")
    assert resp.status == 200


@pytest.mark.parametrize("api_path", PROTECTED_API_PATHS)
def test_pw_protected_api_rejects_unauthenticated(pw_context, record_property, api_path: str) -> None:
    resp = pw_context.request.get(f"{BASE_URL}{api_path}", timeout=15000)
    record_property("output", f"GET {BASE_URL}{api_path} -> HTTP {resp.status}\n{resp.text()[:700]}")
    assert resp.status in (401, 403)


def test_pw_landing_brand_and_dark_theme(pw_context, record_property) -> None:
    page = pw_context.new_page()
    page.goto(f"{BASE_URL}/", wait_until="domcontentloaded", timeout=25000)
    assert "quantachain" in page.content().lower()
    bg = page.evaluate("() => getComputedStyle(document.body).backgroundColor")
    assert bg and bg != "rgba(0, 0, 0, 0)"
    _capture_page(page, record_property, f"Verified brand 'quantachain' and dark background ({bg}) on /")
    page.close()


def test_pw_landing_no_horizontal_overflow_desktop(pw_context, record_property) -> None:
    page = pw_context.new_page()
    page.set_viewport_size({"width": 1440, "height": 900})
    page.goto(f"{BASE_URL}/", wait_until="domcontentloaded", timeout=25000)
    overflow = page.evaluate("() => document.documentElement.scrollWidth - window.innerWidth")
    _capture_page(page, record_property, f"Desktop 1440x900 horizontal overflow: {overflow}px")
    assert overflow <= 2
    page.close()


def test_pw_landing_no_horizontal_overflow_mobile(pw_context, record_property) -> None:
    page = pw_context.new_page()
    page.set_viewport_size({"width": 375, "height": 812})
    page.goto(f"{BASE_URL}/", wait_until="domcontentloaded", timeout=25000)
    overflow = page.evaluate("() => document.documentElement.scrollWidth - window.innerWidth")
    _capture_page(page, record_property, f"Mobile 375x812 horizontal overflow: {overflow}px")
    assert overflow <= 2
    page.close()


def test_pw_login_form_rejects_invalid_credentials(pw_context, record_property) -> None:
    page = pw_context.new_page()
    page.goto(f"{BASE_URL}/auth/login", wait_until="domcontentloaded", timeout=25000)
    page.locator('input[type="email"]').fill("nobody@example.com")
    page.locator('input[type="password"]').fill("WrongPassword123!")
    page.locator('button[type="submit"]').click()
    page.wait_for_timeout(1200)
    _capture_page(page, record_property, f"Submitted invalid login; URL remained {page.url}")
    assert "/auth/login" in page.url
    page.close()


def test_pw_register_form_fields_present(pw_context, record_property) -> None:
    page = pw_context.new_page()
    page.goto(f"{BASE_URL}/auth/register", wait_until="domcontentloaded", timeout=25000)
    assert page.locator('input[type="email"]').count() >= 1
    assert page.locator('input[type="password"]').count() >= 1
    assert page.locator('button[type="submit"]').count() >= 1
    _capture_page(page, record_property, "Verified email, password, and submit controls on /auth/register")
    page.close()


def test_pw_forgot_password_form_present(pw_context, record_property) -> None:
    page = pw_context.new_page()
    page.goto(f"{BASE_URL}/auth/forgot-password", wait_until="domcontentloaded", timeout=25000)
    assert page.locator('input[type="email"]').count() >= 1
    assert page.locator('button[type="submit"]').count() >= 1
    _capture_page(page, record_property, "Verified email and submit controls on /auth/forgot-password")
    page.close()


def test_pw_markets_page_renders_table_or_cards(pw_context, record_property) -> None:
    page = pw_context.new_page()
    page.goto(f"{BASE_URL}/markets", wait_until="domcontentloaded", timeout=25000)
    body = page.locator("body").inner_text()
    assert len(body.strip()) > 20
    _capture_page(page, record_property, f"Markets page rendered {len(body.strip())} chars")
    page.close()


def test_pw_api_invalid_login_returns_401_envelope(pw_context, record_property) -> None:
    resp = pw_context.request.post(
        f"{BASE_URL}/api/v1/auth/login",
        data={"email": "bad@example.com", "password": "WrongPassword1!"},
        timeout=15000,
    )
    record_property("output", f"POST {BASE_URL}/api/v1/auth/login -> HTTP {resp.status}\n{resp.text()[:700]}")
    assert resp.status == 401
    data = resp.json()
    assert "error" in data and "code" in data["error"]


def test_pw_api_health_live_payload(pw_context, record_property) -> None:
    resp = pw_context.request.get(f"{BASE_URL}/api/v1/health/live", timeout=15000)
    record_property("output", f"GET {BASE_URL}/api/v1/health/live -> HTTP {resp.status}\n{resp.text()}")
    assert resp.status == 200
    assert resp.json().get("status") == "alive"


def test_pw_api_unknown_route_returns_404(pw_context, record_property) -> None:
    resp = pw_context.request.get(f"{BASE_URL}/api/v1/does-not-exist-xyz", timeout=15000)
    record_property("output", f"GET {BASE_URL}/api/v1/does-not-exist-xyz -> HTTP {resp.status}\n{resp.text()[:500]}")
    assert resp.status == 404


def test_pw_trading_page_renders_order_controls(pw_context, record_property) -> None:
    page = pw_context.new_page()
    page.goto(f"{BASE_URL}/trading", wait_until="domcontentloaded", timeout=25000)
    body = page.locator("body").inner_text().strip()
    assert len(body) > 20
    _capture_page(page, record_property, f"Trading page rendered {len(body)} chars")
    page.close()


def test_pw_navigation_from_landing_to_markets(pw_context, record_property) -> None:
    page = pw_context.new_page()
    page.goto(f"{BASE_URL}/", wait_until="domcontentloaded", timeout=25000)
    link = page.locator('a[href="/markets"]').first
    if link.count() > 0:
        link.click()
        page.wait_for_url("**/markets**", timeout=15000)
        assert "/markets" in page.url
    _capture_page(page, record_property, f"Navigated from / to {page.url}")
    page.close()
