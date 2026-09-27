"""Server-only Shopify client credentials and shared GraphQL transport."""
import asyncio
import math
import re
import time

import httpx

from app.core.config import settings


class ShopifyError(RuntimeError):
    """Safe error messages that never include upstream bodies or secrets."""


def shop_domain():
    shop = settings.shopify_shop.strip()
    if not re.fullmatch(r"[a-zA-Z0-9][a-zA-Z0-9-]*", shop):
        raise ShopifyError("SHOPIFY_SHOP must be a shop slug without a URL or domain")
    return f"{shop}.myshopify.com"


class TokenCache:
    def __init__(self):
        self._lock = asyncio.Lock()
        self._token = None
        self._key = None
        self._refresh_at = 0

    def invalidate(self, token):
        if self._token == token:
            self._refresh_at = 0

    async def get(self, client):
        domain = shop_domain()
        key = (domain, settings.shopify_client_id, settings.shopify_client_secret)
        if not all(key):
            raise ShopifyError("Shopify client credentials are not configured")
        async with self._lock:
            if self._key == key and self._token and time.monotonic() < self._refresh_at:
                return self._token
            started = time.monotonic()
            try:
                response = await client.post(
                    f"https://{domain}/admin/oauth/access_token",
                    data={"grant_type": "client_credentials", "client_id": key[1], "client_secret": key[2]},
                    headers={"Content-Type": "application/x-www-form-urlencoded"},
                )
                response.raise_for_status()
                body = response.json()
                token = body["access_token"]
                ttl = float(body["expires_in"])
                if not isinstance(token, str) or not token.strip() or not math.isfinite(ttl) or ttl <= 0:
                    raise ValueError("Invalid token response")
            except (httpx.HTTPError, ValueError, KeyError, TypeError):
                raise ShopifyError("Shopify authentication failed; check client credentials and app installation") from None
            self._key, self._token = key, token
            self._refresh_at = started + ttl - min(60, ttl * 0.1)
            return token


token_cache = TokenCache()


async def graphql_request(client, query, variables=None):
    """Reuse tokens, refresh near expiry, and retry once after an explicit 401."""
    url = f"https://{shop_domain()}/admin/api/{settings.shopify_api_version}/graphql.json"
    for attempt in range(2):
        token = await token_cache.get(client)
        try:
            response = await client.post(url, headers={"X-Shopify-Access-Token": token},
                                         json={"query": query, "variables": variables or {}})
            if response.status_code == 401 and attempt == 0:
                token_cache.invalidate(token)
                continue
            response.raise_for_status()
            body = response.json()
        except (httpx.HTTPError, ValueError):
            raise ShopifyError("Shopify GraphQL request failed; check permissions and connectivity") from None
        if not isinstance(body, dict) or body.get("errors") or not isinstance(body.get("data"), dict):
            raise ShopifyError("Shopify GraphQL returned errors or invalid data")
        return body
