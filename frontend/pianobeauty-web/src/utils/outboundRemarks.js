// Presentation only: keep the original remarks intact when saving an order.
export const displayOutboundRemarks = (remarks) => String(remarks || '')
  .replace(/\[(DELIVERY_INFO|ON_SITE_REPAIR|DIRECT_RETURN|PAYMENT_CONFIRMED):[\s\S]*?:\1\]/g, '')
  .replace(/\n[\t ]*\n(?:[\t ]*\n)+/g, '\n\n')
  .trim();
