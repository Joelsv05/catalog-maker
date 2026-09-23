from pathlib import Path
p=Path('backend/app/db/demo_data.py');s=p.read_text(encoding='utf-8')
start=s.index('    # Record source connection metadata'); end=s.index('    # Set business settings defaults',start)
s=s[:start]+s[end:]
s=s.replace('"source_type": "shopify"','"source_type": "manual"').replace('"source_type": "woocommerce"','"source_type": "manual"')
s=s.replace('source_url=item["source_url"],','source_url=None,')
s=s.replace('"Demo products successfully imported for evaluation & development."','"Local demo data only; no provider connection or real import was performed."')
p.write_text(s,encoding='utf-8')
