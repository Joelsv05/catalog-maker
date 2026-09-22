"""
Development & Evaluation Demo Data Seeder.

IMPORTANT: This module is strictly for local development, automated testing,
and preview demonstrations when live external store credentials are not yet configured.
It does NOT substitute real live Shopify GraphQL or WooCommerce REST API synchronization.
"""
import logging
import asyncio
from datetime import datetime, timezone
from typing import List, Dict, Any

from sqlalchemy import select, delete
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.session import AsyncSessionLocal
from app.models.category import Category, ProductCategory
from app.models.product import Product
from app.models.image import ProductImage
from app.models.variant import ProductVariant
from app.models.source import SourceConnection
from app.models.sync import SyncRun
from app.models.settings import CatalogSettings

logger = logging.getLogger(__name__)

# High-resolution Unsplash carpet & luxury textile photos
CARPET_IMAGES = [
    "https://images.unsplash.com/photo-1600121848594-d8644e57abab?auto=format&fit=crop&w=800&q=80",
    "https://images.unsplash.com/photo-1579656381226-5fc0f0100c3b?auto=format&fit=crop&w=800&q=80",
    "https://images.unsplash.com/photo-1598928506311-c55ded91a20c?auto=format&fit=crop&w=800&q=80",
    "https://images.unsplash.com/photo-1616486338812-3dadae4b4ace?auto=format&fit=crop&w=800&q=80",
    "https://images.unsplash.com/photo-1586023492125-27b2c045efd7?auto=format&fit=crop&w=800&q=80",
    "https://images.unsplash.com/photo-1513694203232-719a280e022f?auto=format&fit=crop&w=800&q=80",
    "https://images.unsplash.com/photo-1555041469-a586c61ea9bc?auto=format&fit=crop&w=800&q=80",
    "https://images.unsplash.com/photo-1618221195710-dd6b41faaea6?auto=format&fit=crop&w=800&q=80",
    "https://images.unsplash.com/photo-1615873968403-89e068629265?auto=format&fit=crop&w=800&q=80",
    "https://images.unsplash.com/photo-1583847268964-b28dc8f51f92?auto=format&fit=crop&w=800&q=80",
]

# High-resolution Unsplash handcrafted furniture & decor photos
DECOR_IMAGES = [
    "https://images.unsplash.com/photo-1538688525198-9b88f6f53126?auto=format&fit=crop&w=800&q=80",
    "https://images.unsplash.com/photo-1540932239986-30128078f3c5?auto=format&fit=crop&w=800&q=80",
    "https://images.unsplash.com/photo-1507473885765-e6ed057f782c?auto=format&fit=crop&w=800&q=80",
    "https://images.unsplash.com/photo-1534349762230-e0cadf78f5da?auto=format&fit=crop&w=800&q=80",
    "https://images.unsplash.com/photo-1513519245088-0e12902e5a38?auto=format&fit=crop&w=800&q=80",
    "https://images.unsplash.com/photo-1567016432779-094069958ea5?auto=format&fit=crop&w=800&q=80",
    "https://images.unsplash.com/photo-1586105251261-72a756497a11?auto=format&fit=crop&w=800&q=80",
    "https://images.unsplash.com/photo-1513161455079-7dc1de15ef3e?auto=format&fit=crop&w=800&q=80",
    "https://images.unsplash.com/photo-1544457070-4cd773b4d71e?auto=format&fit=crop&w=800&q=80",
    "https://images.unsplash.com/photo-1615529182904-14819c35db37?auto=format&fit=crop&w=800&q=80",
]


SHOPIFY_CATEGORIES = [
    ("Hand-Knotted Carpets", "hand-knotted-carpets", "Mastercrafted traditional hand-knotted wool and silk floor coverings"),
    ("Pure Silk Carpets", "pure-silk-carpets", "Luxurious natural Mulberry silk rugs with lustrous sheen and ultra-high knot density"),
    ("Modern Geometric Rugs", "modern-geometric-rugs", "Contemporary designer rugs with geometric motifs and neutral palettes"),
    ("Vintage Persian Kilims", "vintage-persian-kilims", "Authentic flat-weave tribal carpets preserved from heritage weaving clusters"),
    ("Runners & Hallway Rugs", "runners-hallway-rugs", "Elongated statement runners tailored for corridors, foyers, and staircases"),
]

WOOCOMMERCE_CATEGORIES = [
    ("Handcrafted Furniture", "handcrafted-furniture", "Solid teak and sheesham artisanal seating, tables, and cabinets"),
    ("Heritage Brass & Lighting", "heritage-brass-lighting", "Pendant lanterns, brass candelabras, and ambient pendant luminaires"),
    ("Artisanal Marble Decor", "artisanal-marble-decor", "Intricate marble inlay platters, vessels, and sculpted tabletop pieces"),
    ("Handwoven Textiles & Throws", "handwoven-textiles-throws", "Organic hand-spun cotton and pashmina woven throws and cushion sets"),
    ("Botanical Ceramic Vases", "botanical-ceramic-vases", "Stoneware and terracotta glazed vessels crafted by studio potters"),
]


def _build_shopify_demo_products() -> List[Dict[str, Any]]:
    """Build exactly 52 rich Shopify products with categories, variants, and images."""
    adjectives = ["Imperial", "Royal", "Heritage", "Kashmir", "Isfahan", "Bokhara", "Tabriz", "Herat", "Nain", "Qom", "Oushak", "Anatolian", "Agra", "Jaipur"]
    patterns = ["Floral Medallion", "Tree of Life", "Geometric Lattice", "Garden Motif", "Arabesque Bloom", "Traditional Paisley", "Monochrome Border", "Abstract Wave"]
    
    products = []
    count = 0
    for cat_name, cat_slug, _ in SHOPIFY_CATEGORIES:
        for adj in adjectives:
            if count >= 52:
                break
            pat = patterns[count % len(patterns)]
            name = f"{adj} {pat} {cat_name.rstrip('s')}"
            slug = f"shopify-{cat_slug}-{adj.lower()}-{count+1}"
            sku = f"SHP-{adj[:3].upper()}-{1000 + count}"
            price = round(249.00 + (count * 37.5) % 1800, 2)
            compare_price = round(price * 1.25, 2) if count % 2 == 0 else None
            stock = 0 if count in (4, 17, 33) else (15 + (count * 7) % 40)
            availability = "out_of_stock" if stock == 0 else "in_stock"
            
            img_idx = count % len(CARPET_IMAGES)
            img_idx_2 = (count + 1) % len(CARPET_IMAGES)
            
            images = [
                {"url": CARPET_IMAGES[img_idx], "alt_text": f"{name} primary view", "position": 0, "is_primary": True},
                {"url": CARPET_IMAGES[img_idx_2], "alt_text": f"{name} texture close up", "position": 1, "is_primary": False},
            ]
            
            variants = [
                {
                    "external_variant_id": f"v-shp-{count+1}-1",
                    "title": "5 x 8 ft / Standard Wool",
                    "sku": f"{sku}-5X8",
                    "price": price,
                    "compare_at_price": compare_price,
                    "stock": stock,
                    "is_available": availability == "in_stock",
                    "option1": "5 x 8 ft",
                    "option2": "New Zealand Wool",
                },
                {
                    "external_variant_id": f"v-shp-{count+1}-2",
                    "title": "8 x 10 ft / Bamboo Silk Blend",
                    "sku": f"{sku}-8X10",
                    "price": round(price * 1.45, 2),
                    "compare_at_price": round(compare_price * 1.45, 2) if compare_price else None,
                    "stock": max(0, stock - 2),
                    "is_available": availability == "in_stock",
                    "option1": "8 x 10 ft",
                    "option2": "Bamboo Silk Blend",
                }
            ]
            
            products.append({
                "source_type": "shopify",
                "external_product_id": f"gid://shopify/Product/demo-{10000 + count}",
                "name": name,
                "slug": slug,
                "sku": sku,
                "description": f"Exquisite {name}. Meticulously knotted by generational weavers using dyed natural yarns. Designed for heritage homes and modern interiors seeking tactile warmth and enduring luxury.",
                "short_description": f"Handcrafted {name} with high knot density and plush pile.",
                "price": price,
                "compare_at_price": compare_price,
                "stock": stock,
                "availability": availability,
                "source_url": f"https://demo-shopify-store.myshopify.com/products/{slug}",
                "is_active": True,
                "category_slug": cat_slug,
                "images": images,
                "variants": variants,
            })
            count += 1
            
    return products


def _build_woocommerce_demo_products() -> List[Dict[str, Any]]:
    """Build exactly 52 rich WooCommerce products with categories, variants, and images."""
    styles = ["Nordic", "Artisan", "Mid-Century", "Jodhpur", "Kyoto", "Raw Wood", "Hand-Turned", "Antiqued", "Minimalist", "Boho Luxe", "Fluted", "Brushed", "Sculpted", "Rustic"]
    items = ["Console Table", "Lounge Armchair", "Accent Stool", "Pendant Lamp", "Floor Urn", "Wall Mirror", "Dining Bench", "Bedside Stand"]
    
    products = []
    count = 0
    for cat_name, cat_slug, _ in WOOCOMMERCE_CATEGORIES:
        for style in styles:
            if count >= 52:
                break
            item = items[count % len(items)]
            name = f"{style} {item} ({cat_name.split()[0]})"
            slug = f"woo-{cat_slug}-{style.lower().replace(' ', '-')}-{count+1}"
            sku = f"WC-{style[:3].upper()}-{2000 + count}"
            price = round(89.00 + (count * 28.5) % 950, 2)
            compare_price = round(price * 1.20, 2) if count % 3 == 0 else None
            stock = 0 if count in (6, 21, 41) else (10 + (count * 5) % 30)
            availability = "out_of_stock" if stock == 0 else "in_stock"
            
            img_idx = count % len(DECOR_IMAGES)
            img_idx_2 = (count + 2) % len(DECOR_IMAGES)
            
            images = [
                {"url": DECOR_IMAGES[img_idx], "alt_text": f"{name} studio display", "position": 0, "is_primary": True},
                {"url": DECOR_IMAGES[img_idx_2], "alt_text": f"{name} detail angle", "position": 1, "is_primary": False},
            ]
            
            variants = [
                {
                    "external_variant_id": f"v-woo-{count+1}-1",
                    "title": "Natural Matte Finish",
                    "sku": f"{sku}-NAT",
                    "price": price,
                    "compare_at_price": compare_price,
                    "stock": stock,
                    "is_available": availability == "in_stock",
                    "option1": "Natural Matte",
                },
                {
                    "external_variant_id": f"v-woo-{count+1}-2",
                    "title": "Smoked Walnut Finish",
                    "sku": f"{sku}-WAL",
                    "price": round(price * 1.15, 2),
                    "compare_at_price": round(compare_price * 1.15, 2) if compare_price else None,
                    "stock": max(0, stock - 1),
                    "is_available": availability == "in_stock",
                    "option1": "Smoked Walnut",
                }
            ]
            
            products.append({
                "source_type": "woocommerce",
                "external_product_id": f"woo-demo-{20000 + count}",
                "name": name,
                "slug": slug,
                "sku": sku,
                "description": f"Artisanal {name}. Individually sculpted and finished by master artisans. Sustainable natural raw materials accented with precision detailing.",
                "short_description": f"Designer {name} crafted for discerning interiors.",
                "price": price,
                "compare_at_price": compare_price,
                "stock": stock,
                "availability": availability,
                "source_url": f"https://demo-woocommerce-store.local/product/{slug}",
                "is_active": True,
                "category_slug": cat_slug,
                "images": images,
                "variants": variants,
            })
            count += 1
            
    return products


async def seed_demo_catalog(db: AsyncSession) -> Dict[str, Any]:
    """
    Seed 50+ Shopify demo products and 50+ WooCommerce demo products.
    Returns summary dictionary with counts.
    """
    logger.info("Seeding development/test demo products (Shopify + WooCommerce)...")
    
    # 1. Ensure categories exist
    category_map: Dict[str, Category] = {}
    all_cat_specs = SHOPIFY_CATEGORIES + WOOCOMMERCE_CATEGORIES
    for i, (name, slug, desc) in enumerate(all_cat_specs):
        res = await db.execute(select(Category).where(Category.slug == slug))
        cat = res.scalar_one_or_none()
        if not cat:
            cat = Category(name=name, slug=slug, description=desc, is_visible=True, display_order=i)
            db.add(cat)
            await db.flush()
        category_map[slug] = cat
        
    # 2. Build product sets
    shopify_data = _build_shopify_demo_products()
    woo_data = _build_woocommerce_demo_products()
    
    shopify_added = 0
    woo_added = 0
    
    for item in shopify_data + woo_data:
        # Check if already exists by source_type + external_product_id
        res = await db.execute(
            select(Product).where(
                Product.source_type == item["source_type"],
                Product.external_product_id == item["external_product_id"],
            )
        )
        existing = res.scalar_one_or_none()
        if existing:
            # Update fields
            existing.name = item["name"]
            existing.price = item["price"]
            existing.compare_at_price = item["compare_at_price"]
            existing.stock = item["stock"]
            existing.availability = item["availability"]
            existing.description = item["description"]
            product = existing
        else:
            product = Product(
                source_type=item["source_type"],
                external_product_id=item["external_product_id"],
                name=item["name"],
                slug=item["slug"],
                sku=item["sku"],
                description=item["description"],
                short_description=item["short_description"],
                price=item["price"],
                compare_at_price=item["compare_at_price"],
                stock=item["stock"],
                availability=item["availability"],
                source_url=item["source_url"],
                is_active=item["is_active"],
            )
            db.add(product)
            await db.flush()
            if item["source_type"] == "shopify":
                shopify_added += 1
            else:
                woo_added += 1
                
        # Link category
        cat_slug = item["category_slug"]
        if cat_slug in category_map:
            cat = category_map[cat_slug]
            link_res = await db.execute(
                select(ProductCategory).where(
                    ProductCategory.product_id == product.id,
                    ProductCategory.category_id == cat.id,
                )
            )
            if not link_res.scalar_one_or_none():
                db.add(ProductCategory(product_id=product.id, category_id=cat.id))
                
        # Images
        img_res = await db.execute(
            select(ProductImage).where(ProductImage.product_id == product.id)
        )
        if not img_res.scalars().all():
            for img_info in item["images"]:
                db.add(
                    ProductImage(
                        product_id=product.id,
                        url=img_info["url"],
                        alt_text=img_info["alt_text"],
                        position=img_info["position"],
                        is_primary=img_info["is_primary"],
                    )
                )
                
        # Variants
        var_res = await db.execute(
            select(ProductVariant).where(ProductVariant.product_id == product.id)
        )
        if not var_res.scalars().all():
            for v_info in item["variants"]:
                db.add(
                    ProductVariant(
                        product_id=product.id,
                        external_variant_id=v_info["external_variant_id"],
                        title=v_info["title"],
                        sku=v_info["sku"],
                        price=v_info["price"],
                        compare_at_price=v_info.get("compare_at_price"),
                        stock=v_info["stock"],
                        is_available=v_info["is_available"],
                        option1=v_info.get("option1"),
                        option2=v_info.get("option2"),
                    )
                )

    # Record source connection metadata
    now = datetime.now(timezone.utc)
    for st, count in [("shopify", len(shopify_data)), ("woocommerce", len(woo_data))]:
        sc_res = await db.execute(select(SourceConnection).where(SourceConnection.source_type == st))
        sc = sc_res.scalar_one_or_none()
        if not sc:
            sc = SourceConnection(source_type=st)
            db.add(sc)
        sc.is_connected = True
        sc.last_sync_at = now
        sc.last_sync_status = "completed"
        sc.product_count = count
        
        # Also log a completed sync run
        sr = SyncRun(
            source_type=st,
            started_at=now,
            finished_at=now,
            status="completed",
            products_discovered=count,
            products_added=count,
            products_updated=0,
            products_unchanged=0,
            products_failed=0,
            summary=f"Dev/Evaluation Demo import: {count} {st} products loaded successfully.",
        )
        db.add(sr)

    # Set business settings defaults if empty
    settings_res = await db.execute(select(CatalogSettings))
    cs = settings_res.scalar_one_or_none()
    if cs:
        if not cs.whatsapp_number:
            cs.whatsapp_number = "+919876543210"
        if not cs.business_name or cs.business_name == "My Catalog":
            cs.business_name = "Rajdhani Artisanal Living"
        if not cs.tagline:
            cs.tagline = "Hand-Knotted Carpets & Curated Heritage Interiors"

    await db.commit()
    logger.info(
        f"Seeded {len(shopify_data)} Shopify products and {len(woo_data)} WooCommerce products successfully."
    )
    return {
        "status": "success",
        "shopify_products_count": len(shopify_data),
        "woocommerce_products_count": len(woo_data),
        "total_demo_products": len(shopify_data) + len(woo_data),
        "message": "Demo products successfully imported for evaluation & development."
    }


if __name__ == "__main__":
    async def main():
        async with AsyncSessionLocal() as session:
            result = await seed_demo_catalog(session)
            print(result)
            
    asyncio.run(main())
