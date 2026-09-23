"""
Application configuration — reads from environment variables / .env file.
"""
import os
from typing import List
from pydantic import model_validator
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
    shopify_api_version: str = "2026-07"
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

    @model_validator(mode="after")
    def secure_production(self):
        if self.app_env == "production":
            if self.admin_password == "admin1234" or len(self.admin_password) < 12:
                raise ValueError("Production ADMIN_PASSWORD must be unique and at least 12 characters")
            if self.jwt_secret_key == "dev-secret-please-change-in-production" or len(self.jwt_secret_key) < 32:
                raise ValueError("Production JWT_SECRET_KEY must be random and at least 32 characters")
            if not self.cors_origins_list or any(not o.startswith("https://") or "*" in o or "localhost" in o for o in self.cors_origins_list):
                raise ValueError("Production CORS_ORIGINS must contain explicit HTTPS origins")
            if not self.database_url.startswith(("postgres://", "postgresql://", "postgresql+asyncpg://")):
                raise ValueError("Production requires PostgreSQL DATABASE_URL")
        return self

settings = Settings()
