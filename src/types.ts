export type SizeCode = 'XS' | 'S' | 'M' | 'L' | 'XL' | 'XXL';

export interface ProductColor {
  name: string;
  hex: string;
}

export interface ProductTranslation {
  name?: string;
  description?: string;
  composition?: string;
  careInstructions?: string;
  seoTitle?: string;
  seoDescription?: string;
}

export interface Product {
  id: string;
  slug: string;
  name: string;
  price: number;
  compareAtPrice?: number;
  category: string;
  subcategory: string;
  collection: string;
  style: string;
  description: string;
  descriptionHtml?: string;
  composition: string;
  careInstructions: string;
  modelMeasurements: string;
  garmentMeasurements: string;
  sizes: SizeCode[];
  colors: ProductColor[];
  images: string[];
  imageFocalPoints?: Record<string, string>;
  weightKg?: number;
  sku?: string;
  barcode?: string;
  brand?: string;
  seoTitle?: string;
  seoDescription?: string;
  stockBySize: Partial<Record<SizeCode, number>>;
  totalStock: number;
  status: 'active' | 'draft' | 'archived';
  isNewArrival: boolean;
  isFeatured: boolean;
  isBestseller: boolean;
  tags: string[];
  translations?: Record<string, ProductTranslation>;
  createdAt: string;
}

export interface CategoryItem {
  id: string;
  slug: string;
  name: string;
  description: string;
  image: string;
  featuredOnHome: boolean;
}

export interface CollectionItem {
  id: string;
  slug: string;
  name: string;
  subtitle: string;
  description: string;
  bannerImage: string;
}

export interface HeroSlide {
  id: string;
  image: string;
  tabletImage?: string;
  mobileImage?: string;
  headline: string;
  subheading: string;
  primaryCtaLabel: string;
  primaryCtaHref: string;
  secondaryCtaLabel: string;
  secondaryCtaHref: string;
  startsAt?: string;
  endsAt?: string;
  animation?: 'fade' | 'slide' | 'none';
  active?: boolean;
}

export interface BannerItem {
  id: string;
  placement: 'hero' | 'campaign' | 'promo';
  title: string;
  subtitle: string;
  ctaLabel: string;
  ctaHref: string;
  desktopImage: string;
  tabletImage?: string;
  mobileImage?: string;
  order: number;
  startsAt?: string;
  endsAt?: string;
  animation: 'fade' | 'slide' | 'none';
  active: boolean;
}

export interface AnnouncementMessage {
  id: string;
  text: string;
  translations?: Record<string, string>;
  countryCodes?: string[];
  order: number;
  active: boolean;
}

export interface HomepageCMS {
  heroSlides: HeroSlide[];
  marqueeMessages: string[];
  editorialStory: {
    headline: string;
    body: string;
    ctaLabel: string;
    ctaHref: string;
    image: string;
  };
  campaignBanner: {
    headline: string;
    description: string;
    ctaLabel: string;
    ctaHref: string;
    image: string;
  };
  brandStatement: {
    title: string;
    subtitle: string;
  };
}

export interface CustomerServicePageSection {
  heading: string;
  body: string;
}

export interface CustomerServicePageCMS {
  slug: string;
  title: string;
  subtitle: string;
  editorialImage?: string;
  notice?: string;
  sections: CustomerServicePageSection[];
}

export interface DiscountCode {
  id: string;
  code: string;
  type: 'percentage' | 'fixed';
  value: number;
  active: boolean;
  description: string;
}

export type RoundingRule = 'two_decimals' | 'nearest_int' | 'point_99' | 'nearest_5';

export interface ShippingMethodConfig {
  id: string;
  code: 'standard' | 'express';
  label: string;
  carrier: string;
  estimatedDays: string;
  rateUsd: number;
  active: boolean;
}

export interface OrderValueShippingTier {
  minSubtotalUsd: number;
  maxSubtotalUsd: number | null;
  rateUsd: number;
}

export interface CountryShippingConfig {
  enabled: boolean;
  flatRateUsd: number;
  freeShippingEnabled: boolean;
  freeShippingThresholdUsd: number;
  minOrderUsd: number;
  weightRatePerKgUsd: number;
  orderValueTiers: OrderValueShippingTier[];
  methods: ShippingMethodConfig[];
  excludedProductIds: string[];
  excludedRegions: string[];
  campaign?: {
    active: boolean;
    title: string;
    discountPercent: number;
    freeShipping: boolean;
    startsAt?: string;
    endsAt?: string;
  };
}

export interface CountryTaxConfig {
  enabled: boolean;
  taxName: string;
  ratePercent: number;
  includedInPrice: boolean;
  taxShipping: boolean;
  categoryRates: Record<string, number>;
  regionRates: Record<string, number>;
  dutyRatePercent: number;
  collectDutiesAtCheckout: boolean;
  exemptThresholdUsd: number;
  regulationNote: string;
  lastReviewedAt?: string;
}

export interface CountryRule {
  code: string;
  name: string;
  salesEnabled: boolean;
  restrictedPolicy?: boolean;
  restrictionReason?: string;
  defaultLang: string;
  supportedLangs: string[];
  currency: string;
  roundingRule: RoundingRule;
  useManualRate: boolean;
  manualRate?: number;
  marginPercent: number;
  shipping: CountryShippingConfig;
  tax: CountryTaxConfig;
}

export interface ExchangeRatesState {
  baseCurrency: string;
  source: string;
  lastUpdatedAt: string;
  nextRefreshAt?: string;
  status: 'live' | 'cached_fallback';
  lastError?: string;
  globalMarginPercent: number;
  rates: Record<string, number>;
  rawRates: Record<string, number>;
}

export interface ThemeConfig {
  presetName: string;
  mode: 'light' | 'dark';
  canvasBg: string;
  surfaceBg: string;
  surfaceAltBg: string;
  textPrimary: string;
  textSecondary: string;
  textMuted: string;
  borderColor: string;
  accentBg: string;
  accentText: string;
  editorialFont: string;
  bodyFont: string;
  headingScale: number;
  bodySizePx: number;
  buttonRadiusPx: number;
  cardRadiusPx: number;
  sectionSpacing: 'compact' | 'editorial' | 'airy';
}

export interface BrandingAssets {
  mainLogo: string;
  mobileLogo: string;
  whiteLogo: string;
  blackLogo: string;
  footerLogo: string;
  favicon: string;
  appleTouchIcon: string;
  pwaIcon192: string;
  pwaIcon512: string;
  ogImage: string;
}

export interface MarketingConfig {
  ga4MeasurementId: string;
  gscVerificationCode: string;
  metaPixelId: string;
  merchantCenterEnabled: boolean;
}

export type EmailTemplateKey =
  | 'order_confirmation'
  | 'shipping_update'
  | 'delivery_confirmation'
  | 'password_reset'
  | 'welcome'
  | 'abandoned_cart'
  | 'campaign'
  | 'stock_alert';

export interface EmailTemplate {
  key: EmailTemplateKey;
  label: string;
  subject: string;
  body: string;
  translations?: Record<string, { subject: string; body: string }>;
  active: boolean;
}

export interface EmailLogEntry {
  id: string;
  templateKey: string;
  to: string;
  lang: string;
  subject: string;
  status: 'sent' | 'logged_unconfigured' | 'failed';
  provider: string;
  error?: string;
  createdAt: string;
}

export interface ProductReview {
  id: string;
  productId: string;
  authorName: string;
  rating: number;
  comment: string;
  countryCode?: string;
  verifiedPurchase?: boolean;
  approved: boolean;
  createdAt: string;
}

export interface StockAlertRequest {
  id: string;
  productId: string;
  productName: string;
  size: SizeCode;
  email: string;
  lang: string;
  notified: boolean;
  createdAt: string;
}

export interface AbandonedCartRecord {
  id: string;
  email: string;
  countryCode: string;
  lang: string;
  displayCurrency: string;
  subtotalUsd: number;
  items: CartItem[];
  recovered: boolean;
  reminderSentAt?: string;
  updatedAt: string;
}

export interface AuditLogEntry {
  id: string;
  timestamp: string;
  actor: string;
  action: string;
  target: string;
  ip: string;
  details?: string;
}

export interface ErrorLogEntry {
  id: string;
  timestamp: string;
  route: string;
  message: string;
}

export interface OrderItem {
  productId: string;
  name: string;
  slug: string;
  image: string;
  price: number;
  quantity: number;
  size: SizeCode;
  color: string;
}

export interface OrderCustomer {
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  countryCode?: string;
  countryName?: string;
  billingCountryCode?: string;
  street: string;
  apartment?: string;
  city: string;
  state: string;
  zip: string;
}

export interface OrderRecord {
  id: string;
  orderNumber: string;
  createdAt: string;
  status: 'pending' | 'processing' | 'shipped' | 'delivered' | 'cancelled' | 'returned';
  paymentStatus: 'paid' | 'unpaid' | 'refunded';
  stripeSessionId?: string;
  trackingNumber?: string;
  carrierName?: string;
  customer: OrderCustomer;
  countryCode?: string;
  lang?: string;
  shippingMethod: 'standard' | 'express';
  shippingCost: number;
  discountCode?: string;
  discountAmount: number;
  subtotal: number;
  taxAmount: number;
  dutyAmount?: number;
  total: number;
  settlementCurrency?: 'USD';
  displayCurrency?: string;
  fxRateAtPurchase?: number;
  displayTotal?: number;
  items: OrderItem[];
}

export interface CustomerRecord {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  preferredCountry?: string;
  preferredLang?: string;
  createdAt: string;
}

export interface NewsletterSubscriber {
  id: string;
  email: string;
  countryCode?: string;
  lang?: string;
  subscribedAt: string;
}

export interface ContactInquiry {
  id: string;
  name: string;
  email: string;
  subject: string;
  message: string;
  createdAt: string;
  status: 'new' | 'reviewed';
}

export interface StoreSettings {
  storeName: string;
  slogan: string;
  companyName?: string;
  taxOffice?: string;
  taxNumber?: string;
  currency: 'USD';
  baseCurrency?: string;
  market: string;
  supportEmail: string;
  pressEmail: string;
  phoneNumbers?: string;
  studioAddress: string;
  supportHours: string;
  instagramUrl?: string;
  tiktokUrl?: string;
  linkedinUrl?: string;
  standardShippingRate: number;
  expressShippingRate: number;
  adminRouteSlug?: string;
}

export interface CartItem {
  productId: string;
  slug: string;
  name: string;
  price: number;
  image: string;
  size: SizeCode;
  color: string;
  quantity: number;
}

export interface CheckoutQuoteResponse {
  allowed: boolean;
  restrictedPolicy?: boolean;
  restrictionMessage?: string;
  countryCode: string;
  countryName: string;
  displayCurrency: string;
  fxRate: number;
  roundingRule: RoundingRule;
  settlementCurrency: 'USD';
  subtotalUsd: number;
  discountUsd: number;
  shippingUsd: number;
  taxUsd: number;
  dutyUsd: number;
  totalUsd: number;
  displaySubtotal: number;
  displayDiscount: number;
  displayShipping: number;
  displayTax: number;
  displayDuty: number;
  displayTotal: number;
  taxName: string;
  taxIncludedInPrice: boolean;
  minOrderUsd: number;
  freeShippingThresholdUsd: number;
  freeShippingEnabled: boolean;
  availableMethods: ShippingMethodConfig[];
  selectedMethod?: ShippingMethodConfig;
  warnings: string[];
}

export interface StorePublicPayload {
  products: Product[];
  categories: CategoryItem[];
  collections: CollectionItem[];
  homepage: HomepageCMS;
  pages: Record<string, CustomerServicePageCMS>;
  settings: StoreSettings;
  countries: CountryRule[];
  fx: ExchangeRatesState;
  theme: ThemeConfig;
  branding: BrandingAssets;
  announcements: AnnouncementMessage[];
  banners: BannerItem[];
  marketing: MarketingConfig;
  reviews: ProductReview[];
  translations: Record<string, Record<string, string>>;
  suggestedCountryCode?: string;
}
