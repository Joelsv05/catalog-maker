from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
def edit(path, old, new):
    p = ROOT / path
    s = p.read_text(encoding='utf-8')
    assert old in s, (path, old[:80])
    p.write_text(s.replace(old, new), encoding='utf-8')

edit('frontend/vite.config.ts', "import react", "import tailwindcss from '@tailwindcss/vite'\nimport react")
edit('frontend/vite.config.ts', 'plugins: [react()]', 'plugins: [react(), tailwindcss()]')
p = ROOT / 'frontend/src/index.css'
s = p.read_text(encoding='utf-8')
s = s[:s.index('/* Utility Layouts */')]
s = s.replace('/* Base reset */', '@layer base {\n/* Base reset */').replace('/* Animations */', '}\n/* Animations */')
p.write_text('@import "tailwindcss";\n' + s + '\n@layer base { button { cursor: pointer; } input:focus, textarea:focus, select:focus { outline: 2px solid #b45309; } }\n', encoding='utf-8')
edit('frontend/src/App.tsx', 'import React, {', 'import {')
edit('frontend/src/App.tsx', '!devBarDismissed &&', 'import.meta.env.DEV && !devBarDismissed &&')
edit('frontend/src/App.tsx', "const [devBarDismissed", "const [, setAuthRevision] = useState(0);\n  const [devBarDismissed")
edit('frontend/src/App.tsx', "onLoginSuccess={() => setView('admin')}", "onLoginSuccess={() => { setAuthRevision(n => n + 1); setView('admin'); }}")
edit('frontend/src/components/admin/AdminCategories.tsx', '(cat, idx)', '(cat)')
edit('frontend/src/components/admin/AdminIntegrations.tsx', '[loadingRunId, setLoadingRunId]', '[, setLoadingRunId]')
edit('frontend/src/components/admin/AdminSettings.tsx', '[settings, setSettings]', '[, setSettings]')
edit('backend/app/core/config.py', 'from pydantic_settings', 'from pydantic import model_validator\nfrom pydantic_settings')
edit('backend/app/core/config.py', 'shopify_store_domain: str', 'shopify_api_version: str = "2026-07"\n    shopify_store_domain: str')
edit('backend/app/core/config.py', '\n\nsettings = Settings()', '''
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

settings = Settings()''')
edit('backend/app/api/v1/admin.py', '    from app.db.demo_data import seed_demo_catalog', '    from app.core.config import settings\n    if settings.app_env == "production":\n        raise HTTPException(status_code=404, detail="Not found")\n    from app.db.demo_data import seed_demo_catalog')
edit('backend/app/integrations/shopify/client.py', 'SHOPIFY_API_VERSION = "2024-10"', 'from app.integrations.timestamps import parse_timestamp')
edit('backend/app/integrations/shopify/client.py', '{SHOPIFY_API_VERSION}', '{settings.shopify_api_version}')
edit('backend/app/integrations/shopify/client.py', '            data = resp.json()', '            resp.raise_for_status()\n            data = resp.json()')
edit('backend/app/integrations/shopify/client.py', '"source_updated_at": node.get("updatedAt"),', '"source_updated_at": parse_timestamp(node.get("updatedAt")),\n        "sku": variants[0].get("sku") if variants else None,\n        "stock": sum(v["stock"] or 0 for v in variants) if variants else None,')
edit('backend/app/integrations/woocommerce/client.py', 'from app.core.config import settings', 'from app.core.config import settings\nfrom app.integrations.timestamps import parse_timestamp')
edit('backend/app/integrations/woocommerce/client.py', '            for product in products:\n                yield product', '''            for product in products:
                if product.get("type") == "variable":
                    product["variation_details"] = []
                    variation_page = 1
                    while True:
                        resp = await client.get(
                            f"{_woo_base_url()}/products/{product['id']}/variations",
                            auth=_auth(), params={"page": variation_page, "per_page": 100},
                        )
                        resp.raise_for_status()
                        variations = resp.json()
                        product["variation_details"].extend(variations)
                        if len(variations) < 100:
                            break
                        variation_page += 1
                yield product''')
edit('backend/app/integrations/woocommerce/client.py', '    for attr in product.get("attributes", []):\n        pass  # Variations need a separate API call; handled in sync engine if needed', '''    for v in product.get("variation_details", []):
        options = [a.get("option", "") for a in v.get("attributes", [])]
        variants.append({
            "external_variant_id": str(v["id"]), "sku": v.get("sku"),
            "title": " / ".join(options),
            "price": float(v["price"]) if v.get("price") else None,
            "compare_at_price": float(v["regular_price"]) if v.get("sale_price") and v.get("regular_price") else None,
            "stock": v.get("stock_quantity"),
            "is_available": v.get("stock_status") in ("instock", "onbackorder"),
            **{f"option{i+1}": options[i] if i < len(options) else None for i in range(3)},
        })''')
edit('backend/app/integrations/woocommerce/client.py', '"source_updated_at": product.get("date_modified"),', '"source_updated_at": parse_timestamp(product.get("date_modified_gmt") or product.get("date_modified")),')
edit('backend/app/integrations/woocommerce/client.py', 'availability = "in_stock" if in_stock else "out_of_stock"', 'availability = "preorder" if stock_status == "onbackorder" else ("in_stock" if in_stock else "out_of_stock")')

