"""
Application configuration — reads from environment variables / .env file.
"""
import os
from typing import List
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        case_sensitive=False,
        extra="ignore",
    )

    # ── Database ────────────────────────────────────────────────────────────
    database_url: str = "sqlite+aiosqlite:///./catalog_maker.db"

    # ── Admin ───────────────────────────────────────────────────────────────
    admin_email: str = "admin@catalogmaker.com"
    admin_password: str = "admin1234"

    # ── JWT ─────────────────────────────────────────────────────────────────
    jwt_secret_key: str = "dev-secret-please-change-in-production"
    jwt_algorithm: str = "HS256"
    jwt_access_token_expire_minutes: int = 1440  # 24 hours

    # ── CORS ─────────────────────────────────────────────────────────────────
    cors_origins: str = "http://localhost:5173,http://localhost:3000,http://localhost:4173"

    @property
    def cors_origins_list(self) -> List[str]:
        return [o.strip() for o in self.cors_origins.split(",") if o.strip()]

    # ── Shopify ──────────────────────────────────────────────────────────────
    shopify_store_domain: str = ""
    shopify_admin_access_token: str = ""

    # ── WooCommerce ──────────────────────────────────────────────────────────
    woocommerce_store_url: str = ""
    woocommerce_consumer_key: str = ""
    woocommerce_consumer_secret: str = ""

    # ── General ──────────────────────────────────────────────────────────────
    app_env: str = "development"
    log_level: str = "INFO"
    port: int = 8000


settings = Settings()
