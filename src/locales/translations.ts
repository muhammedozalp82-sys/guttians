export const LANGUAGE_LABELS: Record<string, { native: string; code: string; rtl?: boolean }> = {
  en: { native: 'English', code: 'EN' },
  tr: { native: 'Türkçe', code: 'TR' },
  ar: { native: 'العربية', code: 'AR', rtl: true },
  de: { native: 'Deutsch', code: 'DE' },
  fr: { native: 'Français', code: 'FR' },
  nl: { native: 'Nederlands', code: 'NL' },
  es: { native: 'Español', code: 'ES' },
  pt: { native: 'Português', code: 'PT' },
  it: { native: 'Italiano', code: 'IT' },
  el: { native: 'Ελληνικά', code: 'EL' },
  bg: { native: 'Български', code: 'BG' },
  cs: { native: 'Čeština', code: 'CS' },
  da: { native: 'Dansk', code: 'DA' },
  et: { native: 'Eesti', code: 'ET' },
  fi: { native: 'Suomi', code: 'FI' },
  hr: { native: 'Hrvatski', code: 'HR' },
  hu: { native: 'Magyar', code: 'HU' },
  he: { native: 'עברית', code: 'HE', rtl: true },
  ja: { native: '日本語', code: 'JA' },
  lv: { native: 'Latviešu', code: 'LV' },
  lt: { native: 'Lietuvių', code: 'LT' },
  lb: { native: 'Lëtzebuergesch', code: 'LB' },
  mt: { native: 'Malti', code: 'MT' },
  ur: { native: 'اردو', code: 'UR', rtl: true },
  pl: { native: 'Polski', code: 'PL' },
  ro: { native: 'Română', code: 'RO' },
  sk: { native: 'Slovenčina', code: 'SK' },
  sl: { native: 'Slovenščina', code: 'SL' },
  sv: { native: 'Svenska', code: 'SV' },
};

export function isRtlLanguage(lang: string): boolean {
  const base = lang.toLowerCase().split('-')[0];
  return base === 'ar' || base === 'he' || base === 'ur';
}

export interface GlobalUiStrings {
  selectCountry: string;
  countryLanguageCurrency: string;
  displayCurrencyNote: string;
  settlementCurrencyNote: string;
  freeShippingUnlocked: string;
  compare: string;
  compareSelected: string;
  israelModalTitle: string;
  israelBadge: string;
  dismiss: string;
  suggestedCountryPrompt: string;
  stayWithCurrent: string;
  switchToSuggested: string;
  reviewsTitle: string;
  writeReview: string;
  verifiedPurchase: string;
  notifyMeBackInStock: string;
  stockAlertSuccess: string;
  noReviewsYet: string;
}

export const GLOBAL_UI_STRINGS: Record<string, Partial<GlobalUiStrings>> = {
  en: {
    selectCountry: 'Country & Region',
    countryLanguageCurrency: 'Country · Language · Currency',
    displayCurrencyNote: 'Prices are shown in your selected country currency for convenience.',
    settlementCurrencyNote: 'All transactions settle securely in USD ($).',
    freeShippingUnlocked: 'Complimentary standard shipping unlocked',
    compare: 'Compare',
    compareSelected: 'Compare Pieces',
    israelModalTitle: 'GUTTIANS Commercial & Ethical Policy',
    israelBadge: 'Orders Unavailable',
    dismiss: 'Close',
    suggestedCountryPrompt: 'We detected you may be browsing from',
    stayWithCurrent: 'Keep Current',
    switchToSuggested: 'Switch',
    reviewsTitle: 'Client Reviews',
    writeReview: 'Submit a Review',
    verifiedPurchase: 'Verified Purchase',
    notifyMeBackInStock: 'Notify me when back in stock',
    stockAlertSuccess: 'We will email you as soon as this size returns.',
    noReviewsYet: 'No verified reviews yet for this silhouette.',
  },
  tr: {
    selectCountry: 'Ülke ve Bölge',
    countryLanguageCurrency: 'Ülke · Dil · Para Birimi',
    displayCurrencyNote: 'Fiyatlar kolaylık için seçili ülkenin para biriminde gösterilir.',
    settlementCurrencyNote: 'Tüm ödemeler güvenli şekilde USD ($) üzerinden tahsil edilir.',
    freeShippingUnlocked: 'Ücretsiz standart kargo hakkı kazandınız',
    compare: 'Karşılaştır',
    compareSelected: 'Ürünleri Karşılaştır',
    israelModalTitle: 'GUTTIANS Etik ve Ticari Politikası',
    israelBadge: 'Satışa Kapalı',
    dismiss: 'Kapat',
    suggestedCountryPrompt: 'Ziyaret ettiğiniz bölge algılandı:',
    stayWithCurrent: 'Mevcut Kalsın',
    switchToSuggested: 'Geçiş Yap',
    reviewsTitle: 'Müşteri Değerlendirmeleri',
    writeReview: 'Değerlendirme Yaz',
    verifiedPurchase: 'Doğrulanmış Alışveriş',
    notifyMeBackInStock: 'Stoka gelince haber ver',
    stockAlertSuccess: 'Bu beden yeniden stoklara girdiğinde size e-posta göndereceğiz.',
    noReviewsYet: 'Bu parça için henüz değerlendirme bulunmuyor.',
  },
  de: {
    selectCountry: 'Land & Region',
    countryLanguageCurrency: 'Land · Sprache · Währung',
    displayCurrencyNote: 'Preise werden in Ihrer Landeswährung angezeigt.',
    settlementCurrencyNote: 'Die Abrechnung erfolgt sicher in USD ($).',
    freeShippingUnlocked: 'Kostenloser Standardversand freigeschaltet',
    compare: 'Vergleichen',
    compareSelected: 'Produkte vergleichen',
    israelModalTitle: 'GUTTIANS Handels- und Ethikrichtlinie',
    israelBadge: 'Bestellung nicht möglich',
    dismiss: 'Schließen',
    suggestedCountryPrompt: 'Erkannte Region:',
    stayWithCurrent: 'Beibehalten',
    switchToSuggested: 'Wechseln',
    reviewsTitle: 'Kundenbewertungen',
    writeReview: 'Bewertung schreiben',
    verifiedPurchase: 'Verifizierter Kauf',
    notifyMeBackInStock: 'Benachrichtigen, wenn verfügbar',
    stockAlertSuccess: 'Wir informieren Sie per E-Mail, sobald diese Größe wieder vorrätig ist.',
    noReviewsYet: 'Noch keine Bewertungen für dieses Stück.',
  },
  fr: {
    selectCountry: 'Pays et Région',
    countryLanguageCurrency: 'Pays · Langue · Devise',
    displayCurrencyNote: 'Les prix sont affichés dans la devise de votre pays.',
    settlementCurrencyNote: 'Le règlement s’effectue en toute sécurité en USD ($).',
    freeShippingUnlocked: 'Livraison standard offerte débloquée',
    compare: 'Comparer',
    compareSelected: 'Comparer les pièces',
    israelModalTitle: 'Politique Éthique et Commerciale GUTTIANS',
    israelBadge: 'Ventes suspendues',
    dismiss: 'Fermer',
    suggestedCountryPrompt: 'Région détectée :',
    stayWithCurrent: 'Conserver',
    switchToSuggested: 'Changer',
    reviewsTitle: 'Avis Clients',
    writeReview: 'Publier un avis',
    verifiedPurchase: 'Achat vérifié',
    notifyMeBackInStock: 'M’alerter dès le retour en stock',
    stockAlertSuccess: 'Vous recevrez un e-mail dès le réassort de cette taille.',
    noReviewsYet: 'Aucun avis pour cette pièce pour le moment.',
  },
  es: {
    selectCountry: 'País y Región',
    countryLanguageCurrency: 'País · Idioma · Moneda',
    displayCurrencyNote: 'Los precios se muestran en su moneda local.',
    settlementCurrencyNote: 'Todos los pagos se procesan de forma segura en USD ($).',
    freeShippingUnlocked: 'Envío estándar gratuito activado',
    compare: 'Comparar',
    compareSelected: 'Comparar prendas',
    israelModalTitle: 'Política Ética y Comercial de GUTTIANS',
    israelBadge: 'No disponible',
    dismiss: 'Cerrar',
    suggestedCountryPrompt: 'Región detectada:',
    stayWithCurrent: 'Mantener',
    switchToSuggested: 'Cambiar',
    reviewsTitle: 'Reseñas de Clientes',
    writeReview: 'Escribir reseña',
    verifiedPurchase: 'Compra verificada',
    notifyMeBackInStock: 'Avisarme cuando vuelva a estar disponible',
    stockAlertSuccess: 'Te notificaremos por correo cuando esta talla regrese.',
    noReviewsYet: 'Aún no hay reseñas para esta pieza.',
  },
  it: {
    selectCountry: 'Paese e Regione',
    countryLanguageCurrency: 'Paese · Lingua · Valuta',
    displayCurrencyNote: 'I prezzi sono mostrati nella valuta locale selezionata.',
    settlementCurrencyNote: 'Tutti i pagamenti vengono elaborati in USD ($).',
    freeShippingUnlocked: 'Spedizione standard gratuita sbloccata',
    compare: 'Confronta',
    compareSelected: 'Confronta capi',
    israelModalTitle: 'Politica Etica e Commerciale GUTTIANS',
    israelBadge: 'Non disponibile',
    dismiss: 'Chiudi',
    reviewsTitle: 'Recensioni Clienti',
    writeReview: 'Scrivi una recensione',
    verifiedPurchase: 'Acquisto verificato',
    notifyMeBackInStock: 'Avvisami quando torna disponibile',
    stockAlertSuccess: 'Ti invieremo un’email appena questa taglia sarà disponibile.',
  },
  ar: {
    selectCountry: 'الدولة والمنطقة',
    countryLanguageCurrency: 'الدولة · اللغة · العملة',
    displayCurrencyNote: 'يتم عرض الأسعار بعملة دولتك لسهولة التصفح.',
    settlementCurrencyNote: 'تتم تسوية جميع المدفوعات بأمان بالدولار الأمريكي (USD).',
    freeShippingUnlocked: 'تم تفعيل الشحن القياسي المجاني',
    compare: 'مقارنة',
    compareSelected: 'مقارنة القطع',
    israelModalTitle: 'السياسة الأخلاقية والتجارية لدار غوتيانز',
    israelBadge: 'البيع غير متاح',
    dismiss: 'إغلاق',
    suggestedCountryPrompt: 'تم رصد منطقتك:',
    stayWithCurrent: 'الإبقاء',
    switchToSuggested: 'تغيير',
    reviewsTitle: 'تقييمات العملاء',
    writeReview: 'إضافة تقييم',
    verifiedPurchase: 'عملية شراء موثقة',
    notifyMeBackInStock: 'أعلمني عند التوفر مجدداً',
    stockAlertSuccess: 'سنرسل لك بريداً إلكترونياً فور توفر هذا المقاس.',
    noReviewsYet: 'لا توجد تقييمات لهذه القطعة حتى الآن.',
  },
  nl: {
    selectCountry: 'Land & Regio',
    displayCurrencyNote: 'Prijzen worden weergegeven in uw geselecteerde valuta.',
    settlementCurrencyNote: 'Betalingen worden veilig verwerkt in USD ($).',
    compare: 'Vergelijken',
    reviewsTitle: 'Klantbeoordelingen',
  },
  pt: {
    selectCountry: 'País e Região',
    displayCurrencyNote: 'Os preços são exibidos na moeda do seu país.',
    settlementCurrencyNote: 'Todos os pagamentos são liquidados em USD ($).',
    compare: 'Comparar',
    reviewsTitle: 'Avaliações de Clientes',
  },
  ja: {
    selectCountry: '国・地域',
    displayCurrencyNote: '表示価格は現地通貨の参考価格です。',
    settlementCurrencyNote: 'すべてのお支払いは安全に USD ($) で決済されます。',
    compare: '比較する',
    reviewsTitle: 'カスタマーレビュー',
  },
  pl: {
    selectCountry: 'Kraj i Region',
    displayCurrencyNote: 'Ceny są wyświetlane w walucie wybranego kraju.',
    settlementCurrencyNote: 'Wszystkie płatności są rozliczane w USD ($).',
    compare: 'Porównaj',
  },
  he: {
    selectCountry: 'מדינה ואזור',
    displayCurrencyNote: 'המחירים מוצגים במטבע המקומי.',
    settlementCurrencyNote: 'התשלום מתבצע בדולר ארה"ב (USD).',
    israelBadge: 'המכירה אינה זמינה',
    dismiss: 'סגור',
  },
  ur: {
    selectCountry: 'ملک اور علاقہ',
    displayCurrencyNote: 'قیمتیں آپ کے منتخب کردہ ملک کی کرنسی میں دکھائی جا رہی ہیں۔',
    settlementCurrencyNote: 'تمام ادائیگیاں USD ($) میں محفوظ طریقے سے مکمل ہوتی ہیں۔',
    dismiss: 'بند کریں',
  },
};

export function getGlobalUiString<K extends keyof GlobalUiStrings>(
  lang: string,
  key: K
): string {
  const base = lang.toLowerCase().split('-')[0];
  return (
    GLOBAL_UI_STRINGS[lang]?.[key] ||
    GLOBAL_UI_STRINGS[base]?.[key] ||
    GLOBAL_UI_STRINGS.en[key] ||
    ''
  );
}

// Navigation / Storefront quick dictionary for common non-EN/TR languages (fallback cleanly to EN)
export const MULTILANG_NAV_OVERRIDES: Record<
  string,
  Partial<{
    newArrivals: string;
    clothing: string;
    collections: string;
    about: string;
    search: string;
    account: string;
    wishlist: string;
    bag: string;
    addToBag: string;
    outOfStock: string;
    subtotal: string;
    proceedCheckout: string;
    checkoutTitle: string;
    continuePayment: string;
    orderSummary: string;
    exploreCollection: string;
  }>
> = {
  de: {
    newArrivals: 'Neuheiten',
    clothing: 'Bekleidung',
    collections: 'Kollektionen',
    about: 'Über uns',
    search: 'Suche',
    account: 'Konto',
    wishlist: 'Wunschliste',
    bag: 'Warenkorb',
    addToBag: 'In den Warenkorb',
    outOfStock: 'Ausverkauft',
    subtotal: 'Zwischensumme',
    proceedCheckout: 'Zur Kasse',
    checkoutTitle: 'Kasse',
    continuePayment: 'Weiter zur sicheren Zahlung',
    orderSummary: 'Bestellübersicht',
    exploreCollection: 'Kollektion entdecken',
  },
  fr: {
    newArrivals: 'Nouveautés',
    clothing: 'Vêtements',
    collections: 'Collections',
    about: 'À propos',
    search: 'Rechercher',
    account: 'Compte',
    wishlist: 'Favoris',
    bag: 'Panier',
    addToBag: 'Ajouter au panier',
    outOfStock: 'Épuisé',
    subtotal: 'Sous-total',
    proceedCheckout: 'Passer commande',
    checkoutTitle: 'Paiement',
    continuePayment: 'Continuer vers le paiement sécurisé',
    orderSummary: 'Récapitulatif',
    exploreCollection: 'Explorer la collection',
  },
  es: {
    newArrivals: 'Novedades',
    clothing: 'Prendas',
    collections: 'Colecciones',
    about: 'Nosotros',
    search: 'Buscar',
    account: 'Cuenta',
    wishlist: 'Favoritos',
    bag: 'Bolsa',
    addToBag: 'Añadir a la bolsa',
    outOfStock: 'Agotado',
    subtotal: 'Subtotal',
    proceedCheckout: 'Finalizar compra',
    checkoutTitle: 'Pago',
    continuePayment: 'Continuar al pago seguro',
    orderSummary: 'Resumen del pedido',
    exploreCollection: 'Explorar colección',
  },
  it: {
    newArrivals: 'Nuovi Arrivi',
    clothing: 'Abbigliamento',
    collections: 'Collezioni',
    about: 'Chi Siamo',
    search: 'Cerca',
    account: 'Account',
    wishlist: 'Preferiti',
    bag: 'Borsa',
    addToBag: 'Aggiungi alla borsa',
    outOfStock: 'Esaurito',
    subtotal: 'Subtotale',
    proceedCheckout: 'Procedi al checkout',
    checkoutTitle: 'Checkout',
    continuePayment: 'Procedi al pagamento sicuro',
    orderSummary: 'Riepilogo ordine',
    exploreCollection: 'Esplora la collezione',
  },
  ar: {
    newArrivals: 'وصل حديثاً',
    clothing: 'الأزياء',
    collections: 'المجموعات',
    about: 'عن الدار',
    search: 'بحث',
    account: 'الحساب',
    wishlist: 'المفضلة',
    bag: 'الحقيبة',
    addToBag: 'أضف إلى الحقيبة',
    outOfStock: 'نفدت الكمية',
    subtotal: 'المجموع الفرعي',
    proceedCheckout: 'إتمام الطلب',
    checkoutTitle: 'الدفع الآمن',
    continuePayment: 'المتابعة للدفع الآمن',
    orderSummary: 'ملخص الطلب',
    exploreCollection: 'استكشف المجموعة',
  },
  nl: {
    newArrivals: 'Nieuw Binnen',
    clothing: 'Kleding',
    collections: 'Collecties',
    about: 'Over ons',
    search: 'Zoeken',
    account: 'Account',
    wishlist: 'Verlanglijst',
    bag: 'Tas',
    addToBag: 'Toevoegen aan tas',
    proceedCheckout: 'Afrekenen',
    exploreCollection: 'Ontdek collectie',
  },
  pt: {
    newArrivals: 'Novidades',
    clothing: 'Vestuário',
    collections: 'Coleções',
    about: 'Sobre',
    search: 'Buscar',
    account: 'Conta',
    wishlist: 'Favoritos',
    bag: 'Sacola',
    addToBag: 'Adicionar à sacola',
    proceedCheckout: 'Finalizar compra',
    exploreCollection: 'Explorar coleção',
  },
  ja: {
    newArrivals: '新着アイテム',
    clothing: 'ウェア',
    collections: 'コレクション',
    about: 'ブランドについて',
    search: '検索',
    account: 'アカウント',
    wishlist: 'お気に入り',
    bag: 'バッグ',
    addToBag: 'バッグに追加',
    outOfStock: '在庫切れ',
    subtotal: '小計',
    proceedCheckout: 'レジに進む',
    checkoutTitle: 'お支払い',
    exploreCollection: 'コレクションを見る',
  },
  pl: {
    newArrivals: 'Nowości',
    clothing: 'Odzież',
    collections: 'Kolekcje',
    about: 'O marce',
    search: 'Szukaj',
    account: 'Konto',
    wishlist: 'Ulubione',
    bag: 'Torba',
    addToBag: 'Dodaj do torby',
    proceedCheckout: 'Przejdź do kasy',
  },
};
