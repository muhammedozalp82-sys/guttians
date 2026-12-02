export type SizeCode = 'XS' | 'S' | 'M' | 'L' | 'XL' | 'XXL';

export interface ProductColor {
  name: string;
  hex: string;
}

export interface Product {
  id: string;
  slug: string;
  name: string;
  price: number;
  category: string;
  subcategory: string;
  collection: string;
  style: string;
  description: string;
  composition: string;
  careInstructions: string;
  modelMeasurements: string;
  garmentMeasurements: string;
  sizes: SizeCode[];
  colors: ProductColor[];
  images: string[];
  stockBySize: Partial<Record<SizeCode, number>>;
  totalStock: number;
  status: 'active' | 'draft' | 'archived';
  isNewArrival: boolean;
  isFeatured: boolean;
  isBestseller: boolean;
  tags: string[];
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
  headline: string;
  subheading: string;
  primaryCtaLabel: string;
  primaryCtaHref: string;
  secondaryCtaLabel: string;
  secondaryCtaHref: string;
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
  status: 'pending' | 'processing' | 'shipped' | 'delivered' | 'cancelled';
  paymentStatus: 'paid' | 'unpaid' | 'refunded';
  stripeSessionId?: string;
  trackingNumber?: string;
  customer: OrderCustomer;
  shippingMethod: 'standard' | 'express';
  shippingCost: number;
  discountCode?: string;
  discountAmount: number;
  subtotal: number;
  taxAmount: number;
  total: number;
  items: OrderItem[];
}

export interface CustomerRecord {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  createdAt: string;
}

export interface NewsletterSubscriber {
  id: string;
  email: string;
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
  market: 'United States';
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

export interface StorePublicPayload {
  products: Product[];
  categories: CategoryItem[];
  collections: CollectionItem[];
  homepage: HomepageCMS;
  pages: Record<string, CustomerServicePageCMS>;
  settings: StoreSettings;
}
