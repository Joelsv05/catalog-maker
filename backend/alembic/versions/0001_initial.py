"""Baseline existing Catalog Maker schema (non-destructive for existing dev databases)."""
from alembic import op
from app.db.session import Base
from app.models import all_models

revision = '0001'
down_revision = None
branch_labels = None
depends_on = None


def upgrade():
    Base.metadata.create_all(bind=op.get_bind(), checkfirst=True)


def downgrade():
    raise RuntimeError('Destructive baseline downgrade is intentionally unsupported; restore a backup.')
