"""Import all models to ensure they are registered with SQLAlchemy."""
from app.models.product import Product  # noqa
from app.models.category import Category, ProductCategory  # noqa
from app.models.image import ProductImage  # noqa
from app.models.variant import ProductVariant  # noqa
from app.models.source import SourceConnection  # noqa
from app.models.sync import SyncRun, SyncError  # noqa
from app.models.settings import CatalogSettings  # noqa
from app.models.admin import AdminUser  # noqa

all_models = [
    Product,
    Category,
    ProductCategory,
    ProductImage,
    ProductVariant,
    SourceConnection,
    SyncRun,
    SyncError,
    CatalogSettings,
    AdminUser,
]
