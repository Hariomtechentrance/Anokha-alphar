export type Role = "customer" | "admin";

export type User = {
  id: number;
  name: string;
  email: string;
  phone: string | null;
  role: Role;
  created_at: string;
  phone_verified_at?: string | null;
  google_sub?: string | null;
  avatar_url?: string | null;
  referral_code?: string | null;
};

export type Category = {
  id: number;
  name: string;
  slug: string;
  description: string | null;
  sort_order: number;
  product_count?: number;
};

export type Product = {
  id: number;
  name: string;
  slug: string;
  category_id: number | null;
  category_name?: string | null;
  category_slug?: string | null;
  short_description: string | null;
  description: string | null;
  price: number;
  mrp: number | null;
  unit: string | null;
  image: string | null;
  stock: number | null;
  is_available: number;
  is_featured: number;
  is_veg: number;
  tags: string | null;
  sort_order: number;
  created_at: string;
  updated_at: string;
};

export const ORDER_STATUSES = [
  "pending",
  "confirmed",
  "preparing",
  "out_for_delivery",
  "delivered",
  "cancelled",
] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];

export type PaymentMethod = "cod" | "upi";
export type PaymentStatus = "unpaid" | "paid" | "refunded";
export type Fulfillment = "delivery" | "pickup";

export type Order = {
  id: number;
  order_number: string;
  access_token: string;
  user_id: number | null;
  customer_name: string;
  customer_phone: string;
  customer_email: string | null;
  fulfillment: Fulfillment;
  address_line: string | null;
  landmark: string | null;
  city: string | null;
  pincode: string | null;
  notes: string | null;
  subtotal: number;
  discount: number;
  delivery_fee: number;
  total: number;
  coupon_code: string | null;
  payment_method: PaymentMethod;
  payment_status: PaymentStatus;
  upi_ref: string | null;
  status: OrderStatus;
  source: string;
  rider_name: string | null;
  rider_phone: string | null;
  /** Estimated delivery (or ready-for-pickup) time, ISO */
  eta_at: string | null;
  created_at: string;
  updated_at: string;
  item_count?: number;
};

export type Notification = {
  id: number;
  order_id: number;
  user_id: number | null;
  kind: string;
  title: string;
  body: string;
  read_at: string | null;
  created_at: string;
  order_number?: string;
  access_token?: string;
};

export type OrderItem = {
  id: number;
  order_id: number;
  product_id: number | null;
  name: string;
  unit: string | null;
  image: string | null;
  price: number;
  quantity: number;
  line_total: number;
};

export type OrderEvent = {
  id: number;
  order_id: number;
  status: string;
  note: string | null;
  created_at: string;
};

export type Coupon = {
  id: number;
  code: string;
  description: string | null;
  type: "percent" | "flat";
  value: number;
  min_order: number;
  max_discount: number | null;
  usage_limit: number | null;
  used_count: number;
  is_active: number;
  expires_at: string | null;
  created_at: string;
  user_id: number | null;
  is_public: number;
  per_user_limit: number | null;
  first_order_only: number;
  owner_name?: string | null;
};

export const REFUND_REASONS = {
  missing: "Item missing",
  wrong: "Wrong item delivered",
  damaged: "Spilled or damaged packing",
  quality: "Food quality problem",
  late: "Very late / not delivered",
  cancelled: "Order cancelled",
  other: "Something else",
} as const;
export type RefundReason = keyof typeof REFUND_REASONS;
export type RefundStatus = "requested" | "approved" | "rejected" | "refunded";

export type RefundRequest = {
  id: number;
  order_id: number;
  user_id: number | null;
  reason: RefundReason;
  details: string | null;
  amount: number;
  approved_amount: number | null;
  refund_to: string | null;
  status: RefundStatus;
  admin_note: string | null;
  refund_ref: string | null;
  due_at: string;
  created_at: string;
  decided_at: string | null;
  refunded_at: string | null;
  // joined from orders in admin lists
  order_number?: string;
  access_token?: string;
  customer_name?: string;
  customer_phone?: string;
  order_total?: number;
  payment_method?: PaymentMethod;
  payment_status?: PaymentStatus;
};

export type Settings = {
  store_name: string;
  tagline: string;
  announcement: string;
  phone: string;
  whatsapp: string;
  email: string;
  address: string;
  hours: string;
  delivery_fee: number;
  free_delivery_above: number;
  min_order: number;
  delivery_eta: string;
  store_open: boolean;
  enable_cod: boolean;
  enable_upi: boolean;
  enable_pickup: boolean;
  upi_id: string;
  upi_name: string;
  referral_enabled: boolean;
  referral_friend_reward: number;
  referral_reward: number;
  referral_min_order: number;
  fssai_number: string;
  refund_window_hours: number;
  refund_days: number;
  customer_cancel: boolean;
};

/** What the browser sends for a cart line. Prices are always re-read on the server. */
export type CartLineInput = { productId: number; quantity: number };

export type QuoteLine = {
  productId: number;
  name: string;
  unit: string | null;
  image: string | null;
  price: number;
  mrp: number | null;
  quantity: number;
  lineTotal: number;
  available: boolean;
  maxQuantity: number | null;
  problem?: string;
};

export type Quote = {
  lines: QuoteLine[];
  subtotal: number;
  discount: number;
  deliveryFee: number;
  total: number;
  coupon: { code: string; description: string | null } | null;
  couponError: string | null;
  problems: string[];
  freeDeliveryAbove: number;
  minOrder: number;
};
