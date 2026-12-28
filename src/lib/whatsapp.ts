const DEFAULT_WHATSAPP_NUMBER = '5492346303743';

/**
 * Builds a WhatsApp link (https://wa.me/...) with a prefilled message.
 * Uses PUBLIC_WHATSAPP_NUMBER when configured, falling back to Casa Maturo's default number.
 */
export function buildWhatsAppUrl(message: string): string {
  const raw = import.meta.env.PUBLIC_WHATSAPP_NUMBER || DEFAULT_WHATSAPP_NUMBER;
  const phone = raw.replace(/\D/g, '') || DEFAULT_WHATSAPP_NUMBER;
  const encoded = encodeURIComponent(message);
  return `https://wa.me/${phone}?text=${encoded}`;
}

export function buildBikeInquiryUrl(bikeName: string, bikeNumber?: number | null): string {
  const ref = bikeNumber != null ? `${bikeName} (#${bikeNumber})` : bikeName;
  return buildWhatsAppUrl(`Hola Casa Maturo! Quería consultar por la bicicleta ${ref}.`);
}
