import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { buildWhatsAppUrl } from '../src/lib/whatsapp.ts';

test('multi-product enquiry is correctly encoded and deep links target this catalog', () => {
  const url = new URL(buildWhatsAppUrl('+91 99887-76655', 'https://catalog.example.com', [
    {id: 1, name: 'Rug & Silk'}, {id: 2, name: 'Blue / Gold ₹'},
  ]));
  assert.equal(url.hostname, 'wa.me');
  assert.equal(url.pathname, '/919988776655');
  assert.equal(url.searchParams.get('text'), 'Hi, I am interested in the following products:\n\n1. Rug & Silk - https://catalog.example.com/?product=1\n2. Blue / Gold ₹ - https://catalog.example.com/?product=2\n\nPlease share more details and pricing.');
  assert.equal([...url.searchParams.keys()].length, 1);
});

test('no fabricated destination when the phone is missing', () => {
  assert.equal(buildWhatsAppUrl('', 'https://catalog.example.com', []), '');
});
