"""Selenium WebDriver end-to-end test suite against the live QuantaChain deployment."""

from __future__ import annotations

import os
import pytest
from selenium import webdriver
from selenium.webdriver.chrome.options import Options
from selenium.webdriver.chrome.service import Service
from selenium.webdriver.common.by import By

BASE_URL = os.environ.get("E2E_BASE_URL", "https://16.16.208.80.nip.io").rstrip("/")
LINUX_CHROMIUM = "/usr/bin/chromium"
LINUX_CHROMEDRIVER = "/usr/bin/chromedriver"

ROUTES = [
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
]


def _capture(driver, record_property, summary: str) -> None:
    try:
        record_property("screenshot_b64", driver.get_screenshot_as_base64())
        record_property("screenshot_mime", "image/png")
    except Exception:
        pass
    record_property("output", summary)


@pytest.fixture(scope="module")
def driver():
    opts = Options()
    opts.add_argument("--headless=new")
    opts.add_argument("--no-sandbox")
    opts.add_argument("--disable-dev-shm-usage")
    opts.add_argument("--ignore-certificate-errors")
    opts.add_argument("--window-size=1440,900")
    if os.path.exists(LINUX_CHROMIUM):
        opts.binary_location = LINUX_CHROMIUM
    if os.path.exists(LINUX_CHROMEDRIVER):
        drv = webdriver.Chrome(service=Service(LINUX_CHROMEDRIVER), options=opts)
    else:
        drv = webdriver.Chrome(options=opts)
    drv.set_page_load_timeout(25)
    yield drv
    drv.quit()


@pytest.mark.parametrize("route", ROUTES)
def test_sel_route_renders_complete_dom(driver, record_property, route: str) -> None:
    driver.get(f"{BASE_URL}{route}")
    assert driver.execute_script("return document.readyState") == "complete"
    body = driver.find_element(By.TAG_NAME, "body").text.strip()
    assert len(body) > 0
    assert driver.current_url.startswith("http")
    _capture(driver, record_property, f"URL: {driver.current_url} | readyState: complete | Body chars: {len(body)}")


def test_sel_landing_title_and_brand(driver, record_property) -> None:
    driver.get(f"{BASE_URL}/")
    assert "quantachain" in driver.page_source.lower()
    _capture(driver, record_property, f"Verified brand 'quantachain' in DOM on {driver.current_url}")


def test_sel_landing_has_navigation_links(driver, record_property) -> None:
    driver.get(f"{BASE_URL}/")
    links = driver.find_elements(By.TAG_NAME, "a")
    assert len(links) >= 3
    _capture(driver, record_property, f"Found {len(links)} anchor links on /")


def test_sel_dark_theme_background_applied(driver, record_property) -> None:
    driver.get(f"{BASE_URL}/")
    bg = driver.execute_script("return getComputedStyle(document.body).backgroundColor")
    assert bg and bg != "rgba(0, 0, 0, 0)"
    _capture(driver, record_property, f"Computed body background: {bg}")


def test_sel_desktop_viewport_no_horizontal_overflow(driver, record_property) -> None:
    driver.set_window_size(1440, 900)
    driver.get(f"{BASE_URL}/")
    overflow = driver.execute_script("return document.documentElement.scrollWidth - window.innerWidth")
    _capture(driver, record_property, f"Desktop 1440x900 horizontal overflow: {overflow}px")
    assert overflow <= 2


def test_sel_mobile_viewport_no_horizontal_overflow(driver, record_property) -> None:
    driver.set_window_size(390, 844)
    driver.get(f"{BASE_URL}/")
    overflow = driver.execute_script("return document.documentElement.scrollWidth - window.innerWidth")
    _capture(driver, record_property, f"Mobile 390x844 horizontal overflow: {overflow}px")
    assert overflow <= 2
    driver.set_window_size(1440, 900)


def test_sel_login_page_has_email_and_password_inputs(driver, record_property) -> None:
    driver.get(f"{BASE_URL}/auth/login")
    emails = driver.find_elements(By.CSS_SELECTOR, 'input[type="email"]')
    passwords = driver.find_elements(By.CSS_SELECTOR, 'input[type="password"]')
    assert len(emails) >= 1 and len(passwords) >= 1
    _capture(driver, record_property, f"Found {len(emails)} email and {len(passwords)} password inputs on /auth/login")


def test_sel_login_invalid_submission_stays_on_login(driver, record_property) -> None:
    driver.get(f"{BASE_URL}/auth/login")
    email_el = driver.find_element(By.CSS_SELECTOR, 'input[type="email"]')
    pw_el = driver.find_element(By.CSS_SELECTOR, 'input[type="password"]')
    email_el.clear()
    email_el.send_keys("invalid@example.com")
    pw_el.clear()
    pw_el.send_keys("WrongPass123!")
    driver.find_element(By.CSS_SELECTOR, 'button[type="submit"]').click()
    _capture(driver, record_property, f"Submitted invalid credentials; URL is {driver.current_url}")
    assert "/auth/login" in driver.current_url


def test_sel_register_page_has_inputs_and_submit(driver, record_property) -> None:
    driver.get(f"{BASE_URL}/auth/register")
    assert len(driver.find_elements(By.CSS_SELECTOR, 'input[type="email"]')) >= 1
    assert len(driver.find_elements(By.CSS_SELECTOR, 'button[type="submit"]')) >= 1
    _capture(driver, record_property, "Verified registration form controls on /auth/register")


def test_sel_forgot_password_page_has_email_input(driver, record_property) -> None:
    driver.get(f"{BASE_URL}/auth/forgot-password")
    assert len(driver.find_elements(By.CSS_SELECTOR, 'input[type="email"]')) >= 1
    _capture(driver, record_property, "Verified email input on /auth/forgot-password")


def test_sel_markets_page_has_content(driver, record_property) -> None:
    driver.get(f"{BASE_URL}/markets")
    txt = driver.find_element(By.TAG_NAME, "body").text.strip()
    assert len(txt) > 20
    _capture(driver, record_property, f"/markets rendered {len(txt)} chars")


def test_sel_forecasts_page_loads(driver, record_property) -> None:
    driver.get(f"{BASE_URL}/forecasts")
    assert driver.execute_script("return document.readyState") == "complete"
    _capture(driver, record_property, "Loaded /forecasts")


def test_sel_risk_page_loads(driver, record_property) -> None:
    driver.get(f"{BASE_URL}/risk")
    assert driver.execute_script("return document.readyState") == "complete"
    _capture(driver, record_property, "Loaded /risk")


def test_sel_research_page_loads(driver, record_property) -> None:
    driver.get(f"{BASE_URL}/research")
    assert driver.execute_script("return document.readyState") == "complete"
    _capture(driver, record_property, "Loaded /research")


def test_sel_onchain_page_loads(driver, record_property) -> None:
    driver.get(f"{BASE_URL}/onchain")
    assert driver.execute_script("return document.readyState") == "complete"
    _capture(driver, record_property, "Loaded /onchain")


def test_sel_sentiment_page_loads(driver, record_property) -> None:
    driver.get(f"{BASE_URL}/sentiment")
    assert driver.execute_script("return document.readyState") == "complete"
    _capture(driver, record_property, "Loaded /sentiment")


def test_sel_trading_page_loads(driver, record_property) -> None:
    driver.get(f"{BASE_URL}/trading")
    assert driver.execute_script("return document.readyState") == "complete"
    _capture(driver, record_property, "Loaded /trading")


def test_sel_wallets_page_loads(driver, record_property) -> None:
    driver.get(f"{BASE_URL}/wallets")
    assert driver.execute_script("return document.readyState") == "complete"
    _capture(driver, record_property, "Loaded /wallets")
