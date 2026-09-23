from pathlib import Path
import re
ROOT=Path(__file__).resolve().parents[1]
def edit(path, old, new):
 p=ROOT/path; s=p.read_text(encoding='utf-8'); assert old in s, (path,old[:70]); p.write_text(s.replace(old,new),encoding='utf-8')
for p in (ROOT/'frontend/src').rglob('*.tsx'):
 s=p.read_text(encoding='utf-8')
 def clean(m):
  names=m[1].split(','); rest=s[:m.start()]+s[m.end():]
  return 'import '+('type ' if m[0].startswith('import type') else '')+'{ '+', '.join(n.strip() for n in names if n.strip() and re.search(r'\b'+re.escape(n.strip().split(' as ')[-1])+r'\b',rest))+' } from '+m[2]
 s=re.sub(r'import (?:type )?\{([^}]+)\} from ([^;]+;)',clean,s)
 p.write_text(s,encoding='utf-8')
edit('backend/app/services/product_service.py','product_id: int) -> Optional[ProductDetail]', 'product_id: int, public: bool = True) -> Optional[ProductDetail]')
edit('backend/app/services/product_service.py','.where(Product.id == product_id, Product.is_active == True)', '.where(Product.id == product_id)\n        .where(Product.is_active == True if public else True)')
edit('backend/app/api/v1/admin.py','get_product_detail(db, product_id)', 'get_product_detail(db, product_id, public=False)')
edit('backend/app/api/v1/admin.py','get_product_detail(db, product.id)', 'get_product_detail(db, product.id, public=False)')
edit('backend/app/api/v1/admin.py','data.model_dump(exclude_none=True)\n    category_ids', 'data.model_dump(exclude_unset=True)\n    category_ids')
edit('frontend/src/context/CatalogContext.tsx','return stored ? JSON.parse(stored) : [];','const parsed = stored ? JSON.parse(stored) : [];\n      return Array.isArray(parsed) ? parsed.filter(item => item && Number.isInteger(item.id) && typeof item.name === "string") : [];')
edit('frontend/src/context/CatalogContext.tsx','useState<number | null>(null);','useState<number | null>(() => { const id = Number(new URLSearchParams(location.search).get("product")); return id > 0 ? id : null; });')
edit('frontend/src/context/CatalogContext.tsx','    fetchCategories();\n  }, []);','    fetchCategories();\n    const refresh = () => { void fetchSettings(); };\n    window.addEventListener("focus", refresh);\n    const timer = window.setInterval(refresh, 30000);\n    return () => { window.removeEventListener("focus", refresh); clearInterval(timer); };\n  }, []);')
edit('frontend/src/context/CatalogContext.tsx',"const rawNumber = settings?.whatsapp_number || '+919876543210';", "const rawNumber = settings?.whatsapp_number || '';\n    if (!rawNumber.replace(/[^0-9]/g, '')) return ''; ")
edit('frontend/src/context/CatalogContext.tsx','const activeDesign = designOverride ||', 'const activeDesign = (import.meta.env.DEV ? designOverride : null) ||')
edit('frontend/src/components/common/ProductDetailModal.tsx','const [loading, setLoading]', "const [error, setError] = useState(false);\n  const [loading, setLoading]")
edit('frontend/src/components/common/ProductDetailModal.tsx','    setLoading(true);','    let cancelled = false;\n    setError(false);\n    setProduct(null);\n    setLightboxOpen(false);\n    setSelectedVariantId(null);\n    setLoading(true);')
edit('frontend/src/components/common/ProductDetailModal.tsx','      .then(([detail, rel]) => {','      .then(([detail, rel]) => {\n        if (cancelled) return;')
edit('frontend/src/components/common/ProductDetailModal.tsx','        console.error(\'Failed to load product detail:\', err);', '        if (!cancelled) setError(true);\n        console.error(\'Failed to load product detail:\', err);')
edit('frontend/src/components/common/ProductDetailModal.tsx','        setLoading(false);\n      });', '        if (!cancelled) setLoading(false);\n      });\n    return () => { cancelled = true; };')
edit('frontend/src/components/common/ProductDetailModal.tsx','max-h-[92vh] bg-white','max-h-[92dvh] bg-white')
edit('frontend/src/components/common/ProductDetailModal.tsx','md:flex-row overflow-hidden','md:flex-row overflow-y-auto')
edit('frontend/src/components/common/ProductDetailModal.tsx','relative aspect-square w-full bg-stone-100 group','relative aspect-square max-h-[45dvh] md:max-h-none shrink-0 w-full bg-stone-100 group')
edit('frontend/src/components/common/ProductDetailModal.tsx','md:w-1/2 bg-stone-50', 'md:w-1/2 shrink-0 bg-stone-50')
edit('frontend/src/components/common/ProductDetailModal.tsx','md:w-1/2 flex flex-col p-5 sm:p-6 overflow-y-auto max-h-[85vh]', 'md:w-1/2 shrink-0 min-w-0 flex flex-col p-5 sm:p-6 md:overflow-y-auto md:max-h-[85dvh]')
edit('frontend/src/components/common/ProductDetailModal.tsx','{loading || !product ? (','{error ? <p role="alert" className="p-12">Could not load this product. Close this window and try again.</p> : loading || !product ? (')
edit('frontend/src/components/common/ProductDetailModal.tsx',"window.open(url, '_blank');", "if (url) window.open(url, '_blank', 'noopener,noreferrer');\n    else alert('WhatsApp contact is not configured yet.');")
edit('frontend/src/components/common/ProductDetailModal.tsx',"    : [{ id: 0, url: 'https://images.unsplash.com/photo-1600121848594-d8644e57abab', is_primary: true, position: 0 }];", "    : [{ id: 0, url: '/image-placeholder.svg', is_primary: true, position: 0 }];")
p=ROOT/'frontend/src/components/common/ProductDetailModal.tsx';s=p.read_text(encoding='utf-8');s=re.sub(r'<div\s+dangerouslySetInnerHTML=\{\{.*?\}\}\s*/>', '<p className="whitespace-pre-line">{new DOMParser().parseFromString(product.description, "text/html").body.textContent}</p>',s,flags=re.S);p.write_text(s,encoding='utf-8')
edit('frontend/src/components/common/ImageWithFallback.tsx',"fallbackSrc = 'https://images.unsplash.com/photo-1600121848594-d8644e57abab?auto=format&fit=crop&w=600&q=80'", "fallbackSrc = '/image-placeholder.svg'")
edit('frontend/src/components/common/ImageWithFallback.tsx',"loaded ? 'opacity-100'", "loaded || error || !src ? 'opacity-100'")
edit('frontend/src/components/common/ImageWithFallback.tsx','        alt={alt}', '''        srcSet={!error && src?.includes('images.unsplash.com') ? [320, 640, 960].map(w => `${src.replace(/([?&])w=\\d+/, '$1w=' + w)} ${w}w`).join(', ') : undefined}
        sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 400px"
        alt={alt}''')
for design in ('A','B'):
 path=f'frontend/src/components/designs/Design{design}/Design{design}.tsx'
 edit(path,'const [loading, setLoading]', 'const [error, setError] = useState(false);\n  const [loading, setLoading]')
 edit(path,'    setLoading(true);', '    let cancelled = false;\n    setError(false);\n    setLoading(true);')
 edit(path,'.then((data) => {', '.then((data) => {\n        if (cancelled) return;')
 edit(path,'.catch((err) => {', '.catch((err) => {\n        if (!cancelled) setError(true);')
 edit(path,'        setLoading(false);\n      });','        if (!cancelled) setLoading(false);\n      });\n    return () => { cancelled = true; };')
 edit(path,'{loading ? (','{error ? <p role="alert" className="p-8 text-center">Unable to load products. Please refresh to try again.</p> : loading ? (')
edit('frontend/src/components/admin/AdminProducts.tsx',"import React, { useEffect, useState }", "import React, { useEffect, useState, useCallback }")
edit('frontend/src/components/admin/AdminProducts.tsx','const loadProducts = () => {','const loadProducts = useCallback(() => {')
edit('frontend/src/components/admin/AdminProducts.tsx','  };\n\n  useEffect(() => {\n    loadProducts();\n  }, [page, debouncedSearch, selectedCat, sourceType, availability]);','  }, [page, debouncedSearch, selectedCat, sourceType, availability]);\n\n  useEffect(() => {\n    loadProducts();\n  }, [loadProducts]);')
