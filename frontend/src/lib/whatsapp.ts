import type { WhatsAppEnquiryItem } from '../types/catalog';

export function buildWhatsAppUrl(
  whatsappNumber: string,
  origin: string,
  items: WhatsAppEnquiryItem[]
): string {
  const phone = whatsappNumber.replace(/\D/g, '');

  const lines = items.map((item, index) => {
    const productUrl = `${origin}/?product=${item.id}`;

    const price =
      item.price !== null && item.price !== undefined
        ? `₹${item.price.toLocaleString('en-IN')}`
        : 'Price on request';

    return `${index + 1}. ${item.name} - ${price} - ${productUrl}`;
  });

  const message = [
    'Hi, I am interested in the following products:',
    '',
    ...lines,
    '',
    'Please share more details and pricing.',
  ].join('\n');

  return `https://wa.me/${phone}?text=${encodeURIComponent(message)}`;
}