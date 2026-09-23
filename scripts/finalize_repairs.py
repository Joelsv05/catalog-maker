from pathlib import Path
import json

def edit(path, old, new):
 p=Path(path);s=p.read_text(encoding='utf-8');assert old in s,(path,old[:60]);p.write_text(s.replace(old,new),encoding='utf-8')

p=Path('frontend/src/context/CatalogContext.tsx');s=p.read_text(encoding='utf-8');start=s.index('    const rawNumber =');end=s.index('\n  };',start)
s=s[:start]+'''    return buildWhatsAppUrl(settings?.whatsapp_number || '', window.location.origin, itemsToEnquire || enquiryItems);'''+s[end:]
s=s.replace('singleNote?: string\n  ): string', '_singleNote?: string\n  ): string')
s="import { buildWhatsAppUrl } from '../lib/whatsapp';\n"+s;p.write_text(s,encoding='utf-8')
p=Path('frontend/package.json');obj=json.loads(p.read_text());obj['scripts']['test']='node --experimental-strip-types --test tests/*.test.ts';obj['scripts']['typecheck']='tsc -b';p.write_text(json.dumps(obj,indent=2)+'\n')
edit('frontend/src/components/admin/AdminLogin.tsx','<p className="text-[11px] text-stone-400">','<p hidden={!import.meta.env.DEV} className="text-[11px] text-stone-400">')
edit('backend/app/core/config.py','env_file=".env",','env_file=(str(__import__("pathlib").Path(__file__).resolve().parents[3] / ".env"), ".env"),')
edit('backend/app/services/product_service.py','from sqlalchemy.orm import selectinload','from sqlalchemy.orm import selectinload, load_only')
edit('backend/app/services/product_service.py','            selectinload(Product.images),\n            selectinload(Product.product_categories),','            load_only(Product.id, Product.name, Product.slug, Product.price, Product.compare_at_price, Product.availability, Product.is_active, Product.source_type),\n            selectinload(Product.images),\n            selectinload(Product.product_categories),')
edit('backend/app/services/product_service.py','q.order_by(Product.created_at.desc())','q.order_by(Product.created_at.desc(), Product.id.desc())')
edit('backend/app/db/session.py','echo=settings.app_env == "development",','echo=settings.log_level.upper() == "DEBUG",')
edit('scripts/test_live_sync.py','import sys\nimport asyncio','import sys\nfrom pathlib import Path\nimport os\nROOT = Path(__file__).resolve().parents[1]\nsys.path.insert(0, str(ROOT / "backend"))\nos.chdir(ROOT / "backend")\nimport asyncio')
