"""
Backend test suite.
Uses pytest-asyncio with an in-memory SQLite database.
"""
import os

# Explicit test-only configuration; production code has no credential defaults.
os.environ['SHOPIFY_SHOP'] = 'test'
os.environ['SHOPIFY_CLIENT_ID'] = 'test-client'
os.environ['SHOPIFY_CLIENT_SECRET'] = 'test-secret'
os.environ['SHOPIFY_API_VERSION'] = '2026-07'

os.environ['ADMIN_EMAIL'] = 'admin@catalogmaker.com'
os.environ['ADMIN_PASSWORD'] = 'admin1234'
os.environ['JWT_SECRET_KEY'] = 'test-only-secret-for-isolated-backend-tests'

import pytest
import pytest_asyncio
from httpx import AsyncClient, ASGITransport
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine

from app.main import app
from app.core.deps import get_db
from app.db.session import Base
from app.models import all_models  # ensure all models registered


# In-memory SQLite for tests
TEST_DATABASE_URL = "sqlite+aiosqlite:///:memory:"


@pytest_asyncio.fixture(scope="session")
def anyio_backend():
    return "asyncio"


@pytest_asyncio.fixture(scope="session")
async def test_engine():
    engine = create_async_engine(TEST_DATABASE_URL, connect_args={"check_same_thread": False})
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
    yield engine
    await engine.dispose()


@pytest_asyncio.fixture(scope="session")
async def test_session_factory(test_engine):
    return async_sessionmaker(
        test_engine, class_=AsyncSession, expire_on_commit=False, autoflush=False
    )


@pytest_asyncio.fixture
async def db(test_session_factory):
    async with test_session_factory() as session:
        yield session
        await session.rollback()


@pytest_asyncio.fixture
async def client(test_session_factory):
    async def override_get_db():
        async with test_session_factory() as session:
            yield session

    app.dependency_overrides[get_db] = override_get_db

    # Seed settings and admin for tests
    async with test_session_factory() as session:
        from app.db.seed import _seed_admin, _seed_settings
        await _seed_admin(session)
        await _seed_settings(session)
        await session.commit()

    async with AsyncClient(
        transport=ASGITransport(app=app), base_url="http://test"
    ) as ac:
        yield ac

    app.dependency_overrides.clear()


async def get_admin_token(client: AsyncClient) -> str:
    resp = await client.post(
        "/api/v1/auth/login",
        data={"username": "admin@catalogmaker.com", "password": "admin1234"},
    )
    return resp.json()["access_token"]


@pytest.fixture(autouse=True)
def isolated_shopify_token_cache(monkeypatch):
    from app.integrations.shopify import auth
    monkeypatch.setattr(auth, 'token_cache', auth.TokenCache())
