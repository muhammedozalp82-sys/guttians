import type { CustomerServicePageCMS, StoreSettings } from './types';

export type Language = 'en' | 'tr';

const CATEGORY_TR: Record<string, string> = {
  'New Arrivals': 'Yeni Gelenler',
  Dresses: 'Elbiseler',
  Tops: 'Üst Giyim',
  Shirts: 'Gömlekler',
  Blouses: 'Bluzlar',
  'T-Shirts': 'Tişörtler',
  Bottoms: 'Alt Giyim',
  Trousers: 'Pantolonlar',
  Jeans: 'Jean & Denim',
  Skirts: 'Etekler',
  Shorts: 'Şortlar',
  Knitwear: 'Triko',
  Sweaters: 'Kazaklar',
  Cardigans: 'Hırkalar',
  Outerwear: 'Dış Giyim',
  Blazers: 'Blazer Ceketler',
  Coats: 'Kabanlar',
  Jackets: 'Ceketler',
  'Matching Sets': 'Takımlar',
  'Two-Piece Sets': 'İkili Takımlar',
  Eveningwear: 'Abiye & Gece',
  All: 'Tümü',
};

export function localizeCategory(name: string, lang: Language): string {
  if (lang === 'en') return name;
  return CATEGORY_TR[name] || name;
}

export const CORPORATE_FALLBACK: StoreSettings = {
  storeName: 'GUTTIANS',
  slogan: 'WHERE CIVILIZATION BEGINS.',
  companyName: 'MUHAMMED ÖZALP',
  taxOffice: 'CİZRE VERGİ DAİRESİ',
  taxNumber: '6630606152',
  currency: 'USD',
  market: 'United States',
  supportEmail: 'guttians@gmail.com',
  pressEmail: 'guttians@gmail.com',
  phoneNumbers: '+90 545 850 33 96 / +44 7846 861639',
  studioAddress: 'KALE MAH. MEYDANBAŞI CAD. BEYAZSARAY APT. NO: 91 / C CİZRE / ŞIRNAK',
  supportHours: 'Monday – Sunday: Open 24/7',
  instagramUrl: 'https://www.instagram.com/guttians/',
  tiktokUrl: 'https://www.tiktok.com/@guttians',
  linkedinUrl: 'https://uk.linkedin.com/in/guttians-ltd-31a662298',
  standardShippingRate: 18,
  expressShippingRate: 38,
};

export function getBilingualPolicyPage(
  slug: string,
  lang: Language,
  settings: StoreSettings | null,
  cmsPage?: CustomerServicePageCMS
): CustomerServicePageCMS | null {
  const s = { ...CORPORATE_FALLBACK, ...(settings || {}) };
  const company = s.companyName || CORPORATE_FALLBACK.companyName!;
  const taxOffice = s.taxOffice || CORPORATE_FALLBACK.taxOffice!;
  const taxNumber = s.taxNumber || CORPORATE_FALLBACK.taxNumber!;
  const address = s.studioAddress || CORPORATE_FALLBACK.studioAddress;
  const email = s.supportEmail || CORPORATE_FALLBACK.supportEmail;
  const phones = s.phoneNumbers || CORPORATE_FALLBACK.phoneNumbers!;

  if (lang === 'en') {
    if (slug === 'company-info') {
      return {
        slug,
        title: 'Company & Corporate Information',
        subtitle: 'Official Business Entity, Tax Registry & Headquarters',
        sections: [
          {
            heading: 'Official Commercial Identity',
            body: `Registered Entity / Legal Title: ${company}\nBrand Name: GUTTIANS ("Where Civilization Begins.")\nTax Office & Tax ID: ${taxOffice} / ${taxNumber}`,
          },
          {
            heading: 'Registered Business Address',
            body: `${address}, TÜRKİYE`,
          },
          {
            heading: 'Customer Care & 24/7 Direct Channels',
            body: `Email: ${email}\nTelephone / WhatsApp: ${phones}\nOperating Hours: Monday – Sunday, Open 24/7`,
          },
          {
            heading: 'Verified Social & Corporate Channels',
            body: `Instagram: ${s.instagramUrl}\nTikTok: ${s.tiktokUrl}\nLinkedIn: ${s.linkedinUrl}`,
          },
        ],
      };
    }

    if (slug === 'shipping') {
      return {
        slug,
        title: 'Delivery & Shipping Policy',
        subtitle: 'United States & Türkiye Carrier Partners, Processing & Tracking',
        sections: [
          {
            heading: 'United States Authorized Carriers',
            body: 'All United States orders are shipped in USD with insured end-to-end tracking via USPS (United States Postal Service) and DHL Express.',
          },
          {
            heading: 'Türkiye Authorized Carriers',
            body: 'Deliveries across Türkiye are fulfilled through our partnered logistics network: HEPSİJET, SÜRAT KARGO, DHL eCommerce, Yurtiçi Kargo, and UPS Express Kargo (Türkiye).',
          },
          {
            heading: 'Shipping Rates & Checkout Selection',
            body: `Standard Shipping ($${s.standardShippingRate} USD) and Express Priority Shipping ($${s.expressShippingRate} USD) are presented transparently at checkout prior to payment confirmation.`,
          },
          {
            heading: 'Dispatch, Tracking & Inspection on Delivery',
            body: 'Once payment is authorized through PayTR, your order is prepared for dispatch and a tracking number is provided via email and your Client Account. Please inspect packages upon arrival and contact our 24/7 Client Care team immediately if outer packaging appears damaged.',
          },
        ],
      };
    }

    if (slug === 'returns') {
      return {
        slug,
        title: 'Cancellation, Return & Refund Policy',
        subtitle: '14-Day Right of Withdrawal, Return Shipping & Refund Process',
        sections: [
          {
            heading: '14-Day Return Window',
            body: 'Customers are entitled to request a cancellation, return, or exchange within 14 calendar days from the date of delivery. Returned garments must be unworn, unwashed, unaltered, undamaged, and accompanied by all original GUTTIANS tags, labels, and protective packaging.',
          },
          {
            heading: 'Pre-Dispatch Order Cancellation',
            body: `If your order has not yet been handed over to the carrier, you may request an immediate cancellation 24/7 by emailing ${email} or calling ${phones} with your order number.`,
          },
          {
            heading: 'Return Shipping Costs',
            body: 'In accordance with GUTTIANS sales policies, return shipping and freight costs are borne by the buyer.',
          },
          {
            heading: 'Variable Return Warehouse Address',
            body: `The return destination address is NOT fixed to our corporate headquarters address and varies depending on the fulfillment origin, product group, and customer region. Before shipping any item back, you must contact Client Care (${email} / ${phones}) so we can assign and confirm your designated return warehouse address.`,
          },
          {
            heading: 'Refund Timeline',
            body: 'Once the returned product reaches the designated warehouse and passes quality inspection, the refund is approved and transmitted to the payment gateway. The exact number of business days required for the refunded amount to reflect on your credit card or bank account varies depending on the payment institution and card-issuing bank.',
          },
        ],
      };
    }

    if (slug === 'distance-sales-agreement') {
      return {
        slug,
        title: 'Distance Sales Agreement & Sales Policies',
        subtitle: 'Preliminary Information Form & Binding E-Commerce Terms',
        sections: [
          {
            heading: 'Article 1 — Parties & Seller Identification',
            body: `Seller Legal Name: ${company}\nBrand: GUTTIANS\nAddress: ${address}\nTax Office & Tax ID: ${taxOffice} / ${taxNumber}\nCustomer Service Email: ${email}\nTelephone / WhatsApp: ${phones}\nService Hours: Monday – Sunday, Open 24/7\nBuyer: The individual or entity placing an order via www.guttians.com with the billing and delivery details declared at checkout.`,
          },
          {
            heading: 'Article 2 — Subject & Product Information',
            body: 'This Distance Sales Agreement governs the rights and obligations of the Seller and Buyer regarding the online sale and delivery of GUTTIANS apparel ordered through www.guttians.com, including garment specifications, quantities, USD pricing, shipping fees, and payment method selected by the Buyer at checkout.',
          },
          {
            heading: 'Article 3 — Delivery & Authorized Logistics Partners',
            body: 'Orders are delivered to the shipping address designated by the Buyer at checkout. United States shipments are fulfilled via USPS (United States Postal Service) and DHL Express. Türkiye shipments are fulfilled via HEPSİJET, SÜRAT KARGO, DHL eCommerce, Yurtiçi Kargo, and UPS Express Kargo (Türkiye).',
          },
          {
            heading: 'Article 4 — Payment Infrastructure & Pricing',
            body: 'All product prices are displayed in USD. Card transactions are executed securely through PayTR’s PCI-DSS certified 3D Secure iFrame infrastructure. GUTTIANS does not store raw payment card details on its own servers.',
          },
          {
            heading: 'Article 5 — Right of Withdrawal (14 Days)',
            body: 'The Buyer may exercise the right of withdrawal within 14 calendar days from the delivery of the product to the Buyer or the designated recipient, without providing any justification, provided the product remains unworn, unwashed, unaltered, with all tags and original packaging intact.',
          },
          {
            heading: 'Article 6 — Return Shipping Costs & Variable Return Address',
            body: `To initiate a withdrawal or return, the Buyer must notify the Seller via ${email} or ${phones}. Return shipping costs are borne by the Buyer. Because the designated return depot varies by fulfillment location and is not fixed to the corporate headquarters address, the Seller will provide the applicable return address upon approval of the return request.`,
          },
          {
            heading: 'Article 7 — Refund Processing Time',
            body: 'Following receipt and verification of the returned item, the Seller initiates the refund order through the payment gateway. The duration for the refunded funds to appear on the Buyer’s card or bank statement varies depending on the payment institution and card-issuing bank.',
          },
          {
            heading: 'Article 8 — Dispute Resolution & Enforcement',
            body: 'For any consumer complaints or requests, the Buyer may contact the Seller 24/7 via guttians@gmail.com. In disputes arising from this Agreement, the competent Consumer Arbitration Committees and Consumer Courts shall have jurisdiction up to statutory monetary limits.',
          },
        ],
      };
    }

    if (slug === 'terms') {
      return {
        slug,
        title: 'Terms & Conditions & Sales Policies',
        subtitle: `Governing Terms of Use — ${company} / GUTTIANS`,
        sections: [
          {
            heading: 'Operator & Legal Identity',
            body: `This digital flagship (www.guttians.com) is owned and operated by ${company} (${taxOffice} / Tax ID: ${taxNumber}), headquartered at ${address}.`,
          },
          {
            heading: 'Orders, Pricing & Payment Authorization',
            body: 'All product prices are listed in United States Dollars (USD). Orders become binding upon inventory verification and completed authorization via PayTR. Standard and express shipping fees are clearly itemized prior to final payment.',
          },
          {
            heading: 'Shipping, Cancellations & Returns Summary',
            body: 'Deliveries are handled by USPS and DHL Express in the United States, and by HEPSİJET, SÜRAT KARGO, DHL eCommerce, Yurtiçi Kargo, and UPS Express Kargo in Türkiye. Customers hold a 14-day return right from delivery; return freight is covered by the buyer, return addresses vary and are issued upon request, and refund posting timelines depend on the payment institution.',
          },
          {
            heading: 'Intellectual Property',
            body: `All trademarks, the GUTTIANS wordmark and emblem, editorial photography, garment designs, and software code belong exclusively to ${company} / GUTTIANS.`,
          },
        ],
      };
    }

    if (slug === 'privacy') {
      return {
        slug,
        title: 'Privacy Policy',
        subtitle: `Data Stewardship & Security — ${company}`,
        sections: [
          {
            heading: 'Data Controller Information',
            body: `Data Controller: ${company} (GUTTIANS) · Tax Office / ID: ${taxOffice} / ${taxNumber} · Address: ${address} · Contact: ${email} / ${phones} (24/7).`,
          },
          {
            heading: 'Information Collected & Purpose',
            body: 'We process contact, billing, shipping, and order history details strictly to fulfill purchases, coordinate courier deliveries, provide 24/7 customer care, and send newsletter communications when explicitly requested.',
          },
          {
            heading: 'Payment Security',
            body: 'GUTTIANS never collects or stores raw payment card numbers, CVV codes, or banking passwords on its servers. All online payments are encrypted and processed via PayTR PCI-DSS certified infrastructure.',
          },
          {
            heading: 'Your Rights & 24/7 Data Inquiries',
            body: `You may request access, correction, or deletion of your personal data at any time by writing to ${email}.`,
          },
        ],
      };
    }

    return cmsPage || null;
  }

  // TURKISH CORPORATE & POLICY PAGES
  switch (slug) {
    case 'company-info':
      return {
        slug,
        title: 'Firma ve Adres Bilgileri',
        subtitle: 'Resmi Ticari Ünvan, Vergi Kaydı ve Merkez Bilgileri',
        sections: [
          {
            heading: 'Resmi Firma ve Vergi Bilgileri',
            body: `Resmi Firma / Ticari Ünvan: ${company}\nMarka Adı: GUTTIANS ("Where Civilization Begins.")\nVergi Dairesi ve Vergi Numarası: ${taxOffice} / ${taxNumber}`,
          },
          {
            heading: 'Açık Merkez Adresi',
            body: `${address}, TÜRKİYE`,
          },
          {
            heading: '7/24 Müşteri Hizmetleri ve İletişim Kanalları',
            body: `Müşteri Hizmetleri E-Postası: ${email}\nTelefon / WhatsApp: ${phones}\nÇalışma Gün ve Saatleri: Pazartesi – Pazar : 7/24 Açık`,
          },
          {
            heading: 'Resmi Sosyal Medya Hesapları',
            body: `Instagram: ${s.instagramUrl}\nTikTok: ${s.tiktokUrl}\nLinkedIn: ${s.linkedinUrl}`,
          },
        ],
      };

    case 'shipping':
      return {
        slug,
        title: 'Teslimat ve Kargo Koşulları',
        subtitle: 'ABD ve Türkiye Kargo Firmaları, Gönderim ve Takip Süreci',
        sections: [
          {
            heading: 'Amerika Birleşik Devletleri Kargo Firmaları',
            body: 'Amerika Birleşik Devletleri (ABD) yönüne verilen tüm siparişler USD para birimiyle işlenir ve takip numaralı, sigortalı gönderim kapsamında USPS (United States Postal Service) ve DHL Express aracılığıyla teslim edilir.',
          },
          {
            heading: 'Türkiye Kargo Firmaları',
            body: 'Türkiye içi teslimatlar anlaşmalı lojistik iş ortaklarımız olan HEPSİJET, SÜRAT KARGO, DHL eCommerce, Yurtiçi Kargo ve UPS Express Kargo (Türkiye) firmaları ile gerçekleştirilmektedir.',
          },
          {
            heading: 'Kargo Ücretleri ve Sipariş Hazırlık Süreci',
            body: `Ödeme sayfasında Standart Kargo ($${s.standardShippingRate} USD) ve Express Öncelikli Kargo ($${s.expressShippingRate} USD) seçenekleri ödeme öncesinde şeffaf biçimde sunulur. PayTR üzerinden ödeme onayı alındıktan hemen sonra siparişiniz hazırlanır ve kargo takip kodu hesabınız ile e-posta üzerinden paylaşılır.`,
          },
          {
            heading: 'Teslimat Anında Kontrol',
            body: `Kargo paketiniz teslim edildiğinde dış ambalajda hasar veya açılma tespit ederseniz kargo görevlisine tutanak tutturarak derhal 7/24 aktif olan ${email} veya ${phones} üzerinden bizimle iletişime geçiniz.`,
          },
        ],
      };

    case 'returns':
      return {
        slug,
        title: 'İptal, İade ve Geri Ödeme Koşulları',
        subtitle: '14 Gün Cayma Hakkı, İade Kargo ve Ücret İadesi Esasları',
        sections: [
          {
            heading: '14 Gün İade ve Cayma Hakkı',
            body: 'Müşterilerimiz, ürünün kendilerine veya belirttikleri adrese teslim edildiği tarihten itibaren 14 gün içerisinde iade veya değişim talebinde bulunabilirler. İade edilecek ürünlerin kullanılmamış, yıkanmamış, tadilat görmemiş olması ve tüm orijinal GUTTIANS etiketleri ile koruyucu ambalajının eksiksiz bulunması gerekmektedir.',
          },
          {
            heading: 'Kargo Öncesi Sipariş İptali',
            body: `Henüz kargoya verilmemiş siparişlerinizi Pazartesi – Pazar 7/24 ${email} adresine yazarak veya ${phones} numaralarını arayarak sipariş numaranızla birlikte iptal edebilirsiniz.`,
          },
          {
            heading: 'İade Kargo Masrafı',
            body: 'Satış ve iade politikalarımız gereği, iade gönderimlerinde ortaya çıkan kargo masrafları alıcı tarafından karşılanır.',
          },
          {
            heading: 'İade Adresi (Değişkenlik Gösteren İade Depoları)',
            body: `İade gönderim adresi firma merkez adresiyle aynı değildir; ürünün çıkış deposuna ve teslimat bölgesine göre değişkenlik göstermektedir. Bu nedenle iade kargonuzu göndermeden önce mutlaka ${email} veya ${phones} üzerinden Müşteri Hizmetlerimiz ile iletişime geçerek siparişinize özel geçerli iade adresini teyit etmeniz gerekmektedir.`,
          },
          {
            heading: 'Geri Ödeme Süreci ve Karta Yansıma Süresi',
            body: 'İade edilen ürün ilgili depomuza ulaşıp kalite ve hijyen kontrolünden geçtikten sonra iade onayı verilir ve tutar ödeme kuruluşu aracılığıyla karta iade edilir. İade tutarının kartınıza veya banka hesabınıza yansıma süresi ödeme kuruluşuna ve ilgili bankaya bağlı olarak değişkenlik göstermektedir.',
          },
        ],
      };

    case 'distance-sales-agreement':
      return {
        slug,
        title: 'Mesafeli Satış Sözleşmesi ve Satış Politikaları',
        subtitle: 'Ön Bilgilendirme ve Resmi Mesafeli Satış Hükümleri',
        sections: [
          {
            heading: 'Madde 1 — Taraflar ve Satıcı Bilgileri',
            body: `Satıcı Resmi Ünvanı: ${company}\nMarka: GUTTIANS\nAdres: ${address}\nVergi Dairesi ve Vergi No: ${taxOffice} / ${taxNumber}\nMüşteri Hizmetleri E-Posta: ${email}\nTelefon / WhatsApp: ${phones}\nHizmet Saatleri: Pazartesi – Pazar : 7/24 Açık\nAlıcı: www.guttians.com üzerinden sipariş oluşturarak fatura ve teslimat bilgilerini beyan eden müşteri.`,
          },
          {
            heading: 'Madde 2 — Sözleşmenin Konusu',
            body: 'İşbu Mesafeli Satış Sözleşmesi, Alıcı’nın www.guttians.com internet sitesinden elektronik ortamda siparişini verdiği ürünlerin satışı ve teslimi ile ilgili olarak 6502 sayılı Tüketicinin Korunması Hakkında Kanun ve Mesafeli Sözleşmeler Yönetmeliği uyarınca tarafların hak ve yükümlülüklerini düzenler.',
          },
          {
            heading: 'Madde 3 — Teslimat ve Yetkili Kargo Firmaları',
            body: 'Siparişler, Alıcı tarafından ödeme adımında bildirilen teslimat adresine gönderilir. Amerika Birleşik Devletleri gönderimleri USPS (United States Postal Service) ve DHL Express ile; Türkiye gönderimleri ise HEPSİJET, SÜRAT KARGO, DHL eCommerce, Yurtiçi Kargo ve UPS Express Kargo (Türkiye) aracılığıyla gerçekleştirilir.',
          },
          {
            heading: 'Madde 4 — Fiyatlandırma ve Güvenli Ödeme',
            body: 'Tüm ürün fiyatları USD cinsindendir. Ödeme işlemleri PayTR PCI-DSS sertifikalı güvenli 3D Secure iFrame altyapısı üzerinden gerçekleştirilir; kart bilgileri GUTTIANS sunucularında saklanmaz.',
          },
          {
            heading: 'Madde 5 — Cayma Hakkı (Teslimattan İtibaren 14 Gün)',
            body: 'Alıcı, ürünün kendisine veya gösterdiği kişiye tesliminden itibaren 14 (on dört) gün içinde herhangi bir gerekçe göstermeksizin cayma hakkını kullanabilir. Cayma hakkının kullanılabilmesi için ürünün giyilmemiş, yıkanmamış, hasar görmemiş ve orijinal etiketleriyle birlikte yeniden satılabilir durumda olması şarttır.',
          },
          {
            heading: 'Madde 6 — İade Kargo Masrafı ve Değişken İade Adresi',
            body: `Alıcı cayma veya iade talebini 7/24 ${email} veya ${phones} üzerinden Satıcı’ya iletir. İade kargo ücreti Alıcı tarafından karşılanır. İade gönderim adresi sabit olmayıp ürün grubuna ve gönderim merkezine göre değişkenlik gösterdiğinden, iade talebi sonrasında Müşteri Hizmetleri tarafından Alıcı’ya güncel iade adresi bildirilir.`,
          },
          {
            heading: 'Madde 7 — Ücret İadesi Süresi',
            body: 'İade edilen ürünün incelenip onaylanmasının ardından ödeme iadesi başlatılır. İade tutarının Alıcı’nın kredi kartına veya banka hesabına yansıma süresi ödeme kuruluşuna ve kartı veren bankaya bağlı olarak değişkenlik göstermektedir.',
          },
          {
            heading: 'Madde 8 — Yetkili Merciler ve Uyuşmazlık Çözümü',
            body: 'İşbu sözleşmeden doğabilecek uyuşmazlıklarda yasal parasal sınırlar dâhilinde Alıcı’nın veya Satıcı’nın yerleşim yerindeki Tüketici Hakem Heyetleri ve Tüketici Mahkemeleri yetkilidir.',
          },
        ],
      };

    case 'terms':
      return {
        slug,
        title: 'Kullanım Koşulları ve Satış Politikaları',
        subtitle: `Resmi Kullanım ve Ticari Satış Şartları — ${company}`,
        sections: [
          {
            heading: 'İşletmeci ve Resmi Kimlik',
            body: `www.guttians.com alan adlı e-ticaret mağazası ${company} (${taxOffice} / Vergi No: ${taxNumber}) tarafından işletilmektedir. Merkez Adres: ${address}.`,
          },
          {
            heading: 'Siparişler, Kargo ve İade Özeti',
            body: 'Siparişler stok uygunluğu ve PayTR ödeme onayı sonrası kesinleşir. ABD’ye USPS ve DHL Express; Türkiye’ye HEPSİJET, SÜRAT KARGO, DHL eCommerce, Yurtiçi Kargo ve UPS Express Kargo ile teslimat yapılır. Teslimattan itibaren 14 gün içinde iade hakkı mevcuttur; iade kargo bedeli alıcıya aittir, iade adresi değişkenlik gösterir ve iade tutarının karta yansıması ödeme kuruluşuna göre değişir.',
          },
          {
            heading: 'Fikri Mülkiyet Hakları',
            body: `GUTTIANS markası, logosu, görselleri, ürün tasarımları ve tüm site içerikleri ${company} / GUTTIANS mülkiyetindedir; izinsiz kopyalanamaz.`,
          },
        ],
      };

    case 'privacy':
      return {
        slug,
        title: 'Gizlilik Politikası',
        subtitle: `Kişisel Verilerin Korunması — ${company} / GUTTIANS`,
        sections: [
          {
            heading: 'Veri Sorumlusu Bilgileri',
            body: `Veri Sorumlusu: ${company} · Vergi Dairesi / No: ${taxOffice} / ${taxNumber} · Adres: ${address} · 7/24 İletişim: ${email} / ${phones}.`,
          },
          {
            heading: 'Toplanan Veriler ve Kullanım Amacı',
            body: 'Ad-soyad, iletişim, teslimat adresi ve sipariş bilgileriniz yalnızca siparişinizin hazırlanması, kargo teslimatı, fatura süreçleri ve 7/24 müşteri desteğinin sağlanması amacıyla işlenir.',
          },
          {
            heading: 'Ödeme Güvenliği',
            body: 'GUTTIANS hiçbir kredi kartı numarasını veya güvenlik kodunu kendi sunucularında kaydetmez. Tüm ödemeler PayTR PCI-DSS sertifikalı güvenli ödeme altyapısı üzerinden şifrelenerek gerçekleştirilir.',
          },
        ],
      };

    case 'faq':
      return {
        slug,
        title: 'Sıkça Sorulan Sorular',
        subtitle: 'Müşteri Desteği, Kargo ve İade Hakkında',
        sections: [
          {
            heading: 'Hangi kargo firmaları ile gönderim yapıyorsunuz?',
            body: 'Amerika Birleşik Devletleri siparişleri USPS ve DHL Express ile; Türkiye siparişleri ise HEPSİJET, SÜRAT KARGO, DHL eCommerce, Yurtiçi Kargo ve UPS Express Kargo (Türkiye) ile gönderilmektedir.',
          },
          {
            heading: 'İade ve geri ödeme koşulları nelerdir?',
            body: `Teslimattan itibaren 14 gün içinde kullanılmamış ve etiketli ürünler için iade talebi açabilirsiniz. İade kargo masrafı alıcıya aittir. İade adresi değişkenlik gösterdiği için gönderim öncesi ${email} veya ${phones} üzerinden iade adresi almanız gerekir. Geri ödemenin karta yansıması ödeme kuruluşuna göre değişir.`,
          },
          {
            heading: 'Müşteri hizmetlerine ne zaman ulaşabilirim?',
            body: `Müşteri hizmetlerimiz Pazartesi – Pazar 7/24 açıktır. Bize her zaman ${email} veya ${phones} üzerinden ulaşabilirsiniz.`,
          },
        ],
      };

    case 'size-guide':
      return {
        slug,
        title: 'Beden Rehberi',
        subtitle: 'ABD Kadın Giyim Ölçüleri ve Kalıp Bilgisi',
        sections: [
          {
            heading: 'Ölçü Dönüşümleri ve Kalıp',
            body: 'GUTTIANS tasarımları XS (US 0–2), S (US 4), M (US 6–8), L (US 10), XL (US 12–14) ve XXL (US 16) ölçülerinde hazırlanır. Her ürün sayfasında model ölçüleri ve ürün detay ölçüleri ayrıca belirtilir.',
          },
          {
            heading: 'Kalıp Yaklaşımı',
            body: 'Kaban ve ceketler triko üzerine rahatça giyilebilecek mimari bir payla kesilmiştir. Verev kesim ipek elbiseler vücut formuna doğal olarak uyum sağlar.',
          },
        ],
      };

    case 'accessibility':
      return {
        slug,
        title: 'Erişilebilirlik Beyanı',
        subtitle: 'Kapsayıcı Dijital Deneyim',
        sections: [
          {
            heading: 'Taahhüdümüz',
            body: 'GUTTIANS, tüm ziyaretçilerin mağazamızda klavye navigasyonu, ekran okuyucu uyumu ve yüksek kontrastlı tipografi ile sorunsuz alışveriş yapabilmesini hedefler.',
          },
          {
            heading: '7/24 Destek',
            body: `Erişimle ilgili herhangi bir sorun yaşarsanız 7/24 ${email} veya ${phones} üzerinden bize ulaşabilirsiniz.`,
          },
        ],
      };

    default:
      return cmsPage || null;
  }
}

export const UI_TEXT = {
  en: {
    nav: {
      newArrivals: 'New Arrivals',
      clothing: 'Clothing',
      collections: 'Collections',
      about: 'About',
      search: 'Search',
      account: 'Account',
      wishlist: 'Wishlist',
      bag: 'Bag',
      clientCare: 'Client Care',
      dressesTops: 'Dresses & Tops',
      bottomsKnitwear: 'Bottoms & Knitwear',
      outerwearTailoring: 'Outerwear & Tailoring',
      debutCampaign: 'Debut Architectural Collection',
      tailoringCampaign: 'Tailoring & Outerwear',
    },
    home: {
      brandPhilosophy: 'Brand Philosophy',
      latestReleases: 'Latest Releases',
      newArrivalsTitle: 'THE NEW ARRIVALS',
      newArrivalsDesc: 'Discover the latest expression of GUTTIANS.',
      viewAllNewArrivals: 'View All New Arrivals',
      curatedWardrobe: 'Curated Wardrobe',
      shopByCategory: 'SHOP BY CATEGORY',
      categorySubtitle:
        'Silhouettes conceived for contemporary life, from structured wool tailoring to draped silk eveningwear.',
      campaignLookbook: 'Campaign Film & Lookbook',
      signaturePieces: 'Signature Pieces',
      iconsTitle: 'THE GUTTIANS ICONS.',
      privateInvitations: 'Private Invitations',
      enterWorld: 'ENTER THE WORLD OF GUTTIANS.',
      newsletterDesc:
        'Be the first to discover new collections, exclusive releases, and stories from our world.',
      newsletterPlaceholder: 'Enter your email address',
      joinWorld: 'JOIN THE WORLD',
      subscribing: 'Subscribing...',
    },
    product: {
      newArrivalBadge: 'New Arrival',
      selectSize: 'Select Size',
      quickAdd: 'Quick Add',
      quickView: 'Quick View',
      viewFullDetails: 'View Full Product Details',
      color: 'Color',
      usSize: 'US Size',
      sizeGuide: 'Size Guide',
      addToBag: 'Add to Bag',
      outOfStock: 'Out of Stock',
      inStockReady: 'In stock — ready for dispatch',
      onlyLeft: (n: number, s: string) => `Only ${n} remaining in size ${s}`,
      unavailableSize: (s: string) => `Size ${s} currently unavailable`,
      home: 'Home',
      description: 'Description',
      composition: 'Details & Composition',
      fit: 'Size & Fit',
      shippingReturns: 'Shipping & Returns',
      shippingReturnsBody:
        'US orders ship via USPS & DHL Express; Türkiye orders via HEPSİJET, SÜRAT KARGO, DHL eCommerce, Yurtiçi Kargo & UPS Express Kargo. 14-day return right from delivery (return shipping borne by buyer).',
      care: 'Care Instructions',
      youMayAlsoLike: 'YOU MAY ALSO LIKE',
      recentlyViewed: 'RECENTLY VIEWED',
      notFound: 'Piece Not Found',
      notFoundSub: 'This garment may have moved to another seasonal archive.',
      browseCollections: 'Browse Collections',
    },
    cart: {
      title: 'Shopping Bag',
      item: 'item',
      items: 'items',
      emptyTitle: 'Your bag is currently empty',
      emptyDesc:
        'Discover architectural silhouettes, fine-gauge cashmere, and tailored essentials from our latest collection.',
      exploreCollection: 'Explore Collection',
      size: 'Size',
      subtotal: 'Subtotal',
      estimatedShipping: 'Estimated Standard Shipping',
      taxNote: 'Shipping options and final totals are confirmed at checkout.',
      proceedCheckout: 'Proceed to Checkout',
    },
    search: {
      placeholder: 'Search dresses, tailoring, silk, cashmere...',
      recent: 'Recent Searches',
      suggested: 'Suggested Searches',
      popularCategories: 'Popular Categories',
      noMatch: (q: string) => `No pieces matched “${q}”`,
      noMatchDesc: 'Try searching by silhouette, fabric such as silk or wool, or browse all collections.',
      viewAll: 'View All Pieces',
      resultsFound: (n: number) => `${n} ${n === 1 ? 'result' : 'results'} found`,
      filterAll: 'Filter All Results',
    },
    collections: {
      wardrobe: 'GUTTIANS Wardrobe',
      filters: 'Filters',
      filterWardrobe: 'Filter Wardrobe',
      piece: 'Piece',
      pieces: 'Pieces',
      sort: 'Sort:',
      featured: 'Featured',
      newest: 'Newest',
      bestselling: 'Bestselling',
      priceAsc: 'Price: Low to High',
      priceDesc: 'Price: High to Low',
      category: 'Category',
      collection: 'Collection',
      size: 'Size',
      color: 'Color',
      allShades: 'All Shades',
      style: 'Style',
      maxPrice: 'Max Price',
      inStockOnly: 'In Stock Only',
      resetFilters: 'Reset All Filters',
      showResults: (n: number) => `Show ${n} Results`,
      noMatch: 'No pieces match your current selection',
      noMatchSub: 'Clear one or more filters to explore the complete GUTTIANS collection.',
      allCollections: 'All Collections',
      defaultDesc: 'Contemporary silhouettes crafted in mulberry silk, virgin wool, and fine cashmere.',
    },
    checkout: {
      emptyTitle: 'Your Shopping Bag is Empty',
      emptySub: 'Add pieces from our collections before proceeding to checkout.',
      explore: 'Explore Collection',
      marketSubtitle: 'GUTTIANS Checkout · USD',
      title: 'Checkout',
      protectedBy: 'Protected by PayTR Secure Payment iFrame',
      shippingHeader: '1. Client & Shipping Address (United States)',
      firstName: 'First Name *',
      lastName: 'Last Name *',
      email: 'Email *',
      phone: 'Phone *',
      street: 'Street Address *',
      apartment: 'Apartment / Suite (Optional)',
      city: 'City *',
      state: 'State *',
      zip: 'ZIP Code *',
      shippingMethodHeader: '2. Shipping Selection (USPS / DHL Express)',
      standardTitle: 'Standard Insured Shipping (USPS / DHL)',
      standardSub: 'Tracked delivery to your door',
      expressTitle: 'Express Priority Air Shipping (DHL Express)',
      expressSub: 'Priority expedited dispatch',
      paymentHeader: '3. Payment via PayTR',
      paymentNote:
        'Payment is processed inside PayTR’s PCI-DSS certified 3D Secure iFrame in USD. Raw card numbers never touch GUTTIANS servers.',
      agreePrefix: 'I have read and agree to the',
      agreeDistance: 'Distance Sales Agreement',
      agreeReturns: 'Cancellation, Return & Refund Policy',
      agreeTerms: 'Terms & Conditions',
      agreeError: 'Please review and accept the Distance Sales Agreement and Return Policy before continuing.',
      submitting: 'Initializing PayTR Checkout...',
      continuePayment: 'Continue to Secure PayTR Payment',
      orderSummary: 'Order Summary',
      qty: 'Qty',
      promoPlaceholder: 'Gift or promo code',
      apply: 'Apply',
      appliedCode: 'Applied code:',
      subtotal: 'Subtotal',
      discount: 'Discount',
      shipping: 'Shipping',
      total: 'Total (USD)',
      editShipping: 'Edit Shipping Details',
    },
    footer: {
      desc: 'Contemporary luxury womenswear defined by architectural poise, quiet restraint, and timeless femininity.',
      joinTitle: 'Join the GUTTIANS World',
      emailPlaceholder: 'Email address',
      join: 'Join',
      joining: 'Joining...',
      shop: 'Shop',
      customerCare: 'Customer Care & Policies',
      corporate: 'Company & Legal',
      followUs: 'Follow Us & Direct Care',
      hoursLabel: '24/7 Client Support',
      taxLabel: 'Tax Office / ID',
      rights: 'All rights reserved.',
      marketCurrency: 'Market: Global & United States · Currency: USD ($)',
    },
    contact: {
      kicker: '24/7 Client Care & Corporate Office',
      title: 'Contact & Company Information',
      intro:
        'Our Client Care team is available 24/7 (Monday – Sunday) for order support, sizing advice, shipping inquiries, or return authorizations.',
      legalTitle: 'Official Business Entity',
      taxLabel: 'Tax Office & Tax ID',
      addressLabel: 'Registered Address',
      emailLabel: 'Customer Care Email',
      phoneLabel: 'Phone / WhatsApp',
      hoursLabel: 'Operating Hours',
      carriersLabel: 'Logistics Partners',
      carriersUS: 'US: USPS (United States Postal Service), DHL Express',
      carriersTR: 'Türkiye: HEPSİJET, SÜRAT KARGO, DHL eCommerce, Yurtiçi Kargo, UPS Express Kargo',
      formTitle: 'Send a Message',
      name: 'Name *',
      email: 'Email *',
      subject: 'Subject *',
      message: 'Message *',
      sending: 'Sending...',
      send: 'Send Inquiry',
      sentMsg: 'Your inquiry has been received by GUTTIANS Client Care.',
    },
  },
  tr: {
    nav: {
      newArrivals: 'Yeni Gelenler',
      clothing: 'Giyim',
      collections: 'Koleksiyonlar',
      about: 'Hakkımızda',
      search: 'Ara',
      account: 'Hesabım',
      wishlist: 'Favoriler',
      bag: 'Sepet',
      clientCare: 'Müşteri Hizmetleri',
      dressesTops: 'Elbise & Üst Giyim',
      bottomsKnitwear: 'Alt Giyim & Triko',
      outerwearTailoring: 'Dış Giyim & Terzilik',
      debutCampaign: 'İlk Mimari Koleksiyon',
      tailoringCampaign: 'Dış Giyim & Takımlar',
    },
    home: {
      brandPhilosophy: 'Marka Felsefesi',
      latestReleases: 'Son Çıkanlar',
      newArrivalsTitle: 'YENİ GELENLER',
      newArrivalsDesc: 'GUTTIANS dünyasının en yeni tasarımlarını keşfedin.',
      viewAllNewArrivals: 'Tüm Yeni Gelenleri Gör',
      curatedWardrobe: 'Seçkin Gardırop',
      shopByCategory: 'KATEGORİYE GÖRE ALIŞVERİŞ',
      categorySubtitle:
        'Yapılandırılmış yün dış giyimden dökümlü ipek akşam elbiselerine kadar çağdaş yaşam için tasarlanmış silüetler.',
      campaignLookbook: 'Kampanya & Lookbook',
      signaturePieces: 'İkonik Parçalar',
      iconsTitle: 'GUTTIANS İKONLARI.',
      privateInvitations: 'Özel Davetler',
      enterWorld: 'GUTTIANS DÜNYASINA KATILIN.',
      newsletterDesc:
        'Yeni koleksiyonlardan, özel tasarımlardan ve markamızın hikâyelerinden ilk siz haberdar olun.',
      newsletterPlaceholder: 'E-posta adresinizi yazın',
      joinWorld: 'DÜNYAYA KATIL',
      subscribing: 'Kaydediliyor...',
    },
    product: {
      newArrivalBadge: 'Yeni Sezon',
      selectSize: 'Beden Seçin',
      quickAdd: 'Hızlı Ekle',
      quickView: 'Hızlı İncele',
      viewFullDetails: 'Tüm Ürün Detaylarını Gör',
      color: 'Renk',
      usSize: 'Beden',
      sizeGuide: 'Beden Rehberi',
      addToBag: 'Sepete Ekle',
      outOfStock: 'Stokta Yok',
      inStockReady: 'Stokta mevcut — gönderime hazır',
      onlyLeft: (n: number, s: string) => `${s} bedeninde son ${n} adet`,
      unavailableSize: (s: string) => `${s} bedeni şu an tükenmiştir`,
      home: 'Ana Sayfa',
      description: 'Ürün Açıklaması',
      composition: 'İçerik ve Materyal',
      fit: 'Beden ve Kalıp',
      shippingReturns: 'Teslimat ve İade',
      shippingReturnsBody:
        'ABD siparişleri USPS & DHL Express; Türkiye siparişleri HEPSİJET, SÜRAT KARGO, DHL eCommerce, Yurtiçi Kargo ve UPS Express Kargo ile gönderilir. Teslimattan itibaren 14 gün iade hakkı mevcuttur (iade kargo masrafı alıcıya aittir).',
      care: 'Bakım Talimatları',
      youMayAlsoLike: 'BUNLARI DA BEĞENEBİLİRSİNİZ',
      recentlyViewed: 'SON İNCELEDİKLERİNİZ',
      notFound: 'Ürün Bulunamadı',
      notFoundSub: 'Bu parça başka bir sezon arşivine taşınmış olabilir.',
      browseCollections: 'Koleksiyonları İncele',
    },
    cart: {
      title: 'Alışveriş Sepeti',
      item: 'ürün',
      items: 'ürün',
      emptyTitle: 'Sepetiniz şu an boş',
      emptyDesc:
        'Yeni koleksiyonumuzdan mimari silüetleri, ince kaşmir trikoları ve zamansız dış giyim parçalarını keşfedin.',
      exploreCollection: 'Koleksiyonu Keşfet',
      size: 'Beden',
      subtotal: 'Ara Toplam',
      estimatedShipping: 'Tahmini Standart Kargo',
      taxNote: 'Kargo seçenekleri ve kesin toplam tutar ödeme adımında hesaplanır.',
      proceedCheckout: 'Ödeme Adımına Geç',
    },
    search: {
      placeholder: 'Elbise, ceket, ipek, kaşmir ara...',
      recent: 'Son Aramalar',
      suggested: 'Önerilen Aramalar',
      popularCategories: 'Popüler Kategoriler',
      noMatch: (q: string) => `“${q}” için eşleşen ürün bulunamadı`,
      noMatchDesc: 'Farklı bir ürün adı, ipek/yün gibi kumaş türü arayın veya tüm koleksiyonlara göz atın.',
      viewAll: 'Tüm Ürünleri Gör',
      resultsFound: (n: number) => `${n} sonuç bulundu`,
      filterAll: 'Tüm Sonuçları Filtrele',
    },
    collections: {
      wardrobe: 'GUTTIANS Koleksiyonu',
      filters: 'Filtreler',
      filterWardrobe: 'Koleksiyonu Filtrele',
      piece: 'Parça',
      pieces: 'Parça',
      sort: 'Sırala:',
      featured: 'Öne Çıkanlar',
      newest: 'En Yeniler',
      bestselling: 'Çok Satanlar',
      priceAsc: 'Fiyat: Artan',
      priceDesc: 'Fiyat: Azalan',
      category: 'Kategori',
      collection: 'Koleksiyon',
      size: 'Beden',
      color: 'Renk',
      allShades: 'Tüm Tonlar',
      style: 'Stil',
      maxPrice: 'Maksimum Fiyat',
      inStockOnly: 'Yalnızca Stoktakiler',
      resetFilters: 'Filtreleri Sıfırla',
      showResults: (n: number) => `${n} Sonucu Göster`,
      noMatch: 'Seçiminize uygun ürün bulunamadı',
      noMatchSub: 'Tüm GUTTIANS koleksiyonunu görmek için filtrelerden birini temizleyin.',
      allCollections: 'Tüm Koleksiyonlar',
      defaultDesc: 'Dut ipeği, saf yün ve ince kaşmirden üretilen çağdaş silüetler.',
    },
    checkout: {
      emptyTitle: 'Alışveriş Sepetiniz Boş',
      emptySub: 'Ödeme adımına geçmeden önce koleksiyonlarımızdan ürün ekleyin.',
      explore: 'Koleksiyonu Keşfet',
      marketSubtitle: 'GUTTIANS Güvenli Ödeme · USD',
      title: 'Ödeme',
      protectedBy: 'PayTR Güvenli 3D Ödeme iFrame Altyapısı ile Korunur',
      shippingHeader: '1. Alıcı ve Teslimat Adresi (Amerika Birleşik Devletleri)',
      firstName: 'Ad *',
      lastName: 'Soyad *',
      email: 'E-posta *',
      phone: 'Telefon *',
      street: 'Açık Adres *',
      apartment: 'Daire / Suite (Opsiyonel)',
      city: 'Şehir *',
      state: 'Eyalet *',
      zip: 'Posta Kodu (ZIP) *',
      shippingMethodHeader: '2. Kargo Seçimi (USPS / DHL Express)',
      standardTitle: 'Standart Sigortalı Kargo (USPS / DHL)',
      standardSub: 'Adresinize takipli teslimat',
      expressTitle: 'Express Öncelikli Hava Kargosu (DHL Express)',
      expressSub: 'Hızlandırılmış öncelikli gönderim',
      paymentHeader: '3. PayTR ile Güvenli Ödeme',
      paymentNote:
        'Ödemeniz PayTR’nin PCI-DSS sertifikalı 3D Secure iFrame penceresinde USD cinsinden işlenir. Kart bilgileriniz GUTTIANS sunucularında saklanmaz.',
      agreePrefix: 'Ödeme öncesinde',
      agreeDistance: 'Mesafeli Satış Sözleşmesi',
      agreeReturns: 'İptal, İade ve Geri Ödeme Koşulları',
      agreeTerms: 'Satış ve Kullanım Politikalarını',
      agreeError: 'Lütfen devam etmeden önce Mesafeli Satış Sözleşmesi ve İade Koşullarını onaylayın.',
      submitting: 'PayTR Ödeme Ekranı Hazırlanıyor...',
      continuePayment: 'PayTR Güvenli Ödemeye Devam Et',
      orderSummary: 'Sipariş Özeti',
      qty: 'Adet',
      promoPlaceholder: 'İndirim / promosyon kodu',
      apply: 'Uygula',
      appliedCode: 'Uygulanan kod:',
      subtotal: 'Ara Toplam',
      discount: 'İndirim',
      shipping: 'Kargo',
      total: 'Toplam (USD)',
      editShipping: 'Teslimat Bilgilerini Düzenle',
    },
    footer: {
      desc: 'Mimari zarafet, sade güç ve zamansız feminenliği bir araya getiren çağdaş lüks kadın giyim markası.',
      joinTitle: 'GUTTIANS Dünyasına Katılın',
      emailPlaceholder: 'E-posta adresiniz',
      join: 'Katıl',
      joining: 'Kaydediliyor...',
      shop: 'Alışveriş',
      customerCare: 'Müşteri Hizmetleri & Politikalar',
      corporate: 'Kurumsal & Sözleşmeler',
      followUs: 'Bizi Takip Edin & 7/24 Destek',
      hoursLabel: '7/24 Canlı Destek',
      taxLabel: 'Vergi Dairesi / No',
      rights: 'Tüm hakları saklıdır.',
      marketCurrency: 'Pazar: Global & ABD · Para Birimi: USD ($)',
    },
    contact: {
      kicker: '7/24 Müşteri Hizmetleri ve Resmi Merkez',
      title: 'İletişim ve Firma Bilgileri',
      intro:
        'Sipariş takibi, beden danışmanlığı, kargo süreçleri veya iade talepleriniz için ekibimiz Pazartesi – Pazar 7/24 hizmetinizdedir.',
      legalTitle: 'Resmi Firma / Ticari Ünvan',
      taxLabel: 'Vergi Dairesi ve Vergi No',
      addressLabel: 'Resmi Adres',
      emailLabel: 'Müşteri Hizmetleri E-Postası',
      phoneLabel: 'Telefon / WhatsApp',
      hoursLabel: 'Çalışma Saatleri',
      carriersLabel: 'Anlaşmalı Kargo Firmaları',
      carriersUS: 'ABD: USPS (United States Postal Service), DHL Express',
      carriersTR: 'Türkiye: HEPSİJET, SÜRAT KARGO, DHL eCommerce, Yurtiçi Kargo, UPS Express Kargo (Türkiye)',
      formTitle: 'Mesaj Gönderin',
      name: 'Ad Soyad *',
      email: 'E-posta *',
      subject: 'Konu *',
      message: 'Mesajınız *',
      sending: 'Gönderiliyor...',
      send: 'Mesajı Gönder',
      sentMsg: 'Mesajınız GUTTIANS Müşteri Hizmetleri ekibine iletildi.',
    },
  },
} as const;
