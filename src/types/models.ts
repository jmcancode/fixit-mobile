/**
 * Shapes returned by fixit-server. Keep in step with DATA_MODEL.md and the
 * server's services (toProfile, toCustomerView, toJobView).
 */

export type Role = 'customer' | 'technician' | 'admin';

export interface Roles {
  isAdmin: boolean;
  isCustomer: boolean;
  isTechnician: boolean;
}

export interface NotifyPrefs {
  push: boolean;
  sms: boolean;
  email: boolean;
}

export interface Home {
  line1?: string | null;
  line2?: string | null;
  city?: string | null;
  state?: string | null;
  zip?: string | null;
  accessNotes?: string | null;
  details?: string | null;
}

export interface UserProfile {
  uid: string;
  email: string | null;
  firstName: string | null;
  lastName: string | null;
  displayName: string | null;
  phone: string | null;
  roles: Roles;
  notify: NotifyPrefs;
  home: Home;
  plan: MemberPlan | null;
}

/** users/{uid}.plan, mirrored from Stripe by fixit-server's webhook. */
export interface MemberPlan {
  id: string;
  interval?: BillingInterval;
  status?: MemberStatus;
  renewsAt?: string | null;
  cancelAtPeriodEnd?: boolean;
}

export type MemberStatus =
  | 'active'
  | 'trialing'
  | 'past_due'
  | 'unpaid'
  | 'incomplete'
  | 'incomplete_expired'
  | 'paused'
  | 'canceled';

export type ProfilePatch = Partial<{
  firstName: string;
  lastName: string;
  phone: string;
  home: Home;
  notify: Partial<NotifyPrefs>;
  fcmToken: string | null;
}>;

// ---- Content (GET /v1/content) ----

export interface ChecklistItem {
  id: string;
  label: string;
  // 'repeat' keeps coming back and counts toward a plan; 'once' is a one-time
  // fix, quoted for the first visit. Missing (older content): 'repeat'.
  kind?: 'repeat' | 'once';
  // Dollars a year booked one at a time, for the value line. Null: none.
  estimate?: number | null;
}

export interface ChecklistCategory {
  id: string;
  name: string;
  icon: string;
  items: ChecklistItem[];
}

export interface Checklist {
  title: string;
  subtitle: string;
  threshold: number;
  metMessage: string;
  notMetMessage: string;
  // Optional lines: blank or missing hides them. {total} in valueMessage.
  onceMessage?: string;
  valueMessage?: string;
  onceTag?: string;
  categories: ChecklistCategory[];
}

export interface PlanTier {
  id: string;
  name: string;
  blurb: string;
  priceMonthly: number | null;
  // Paid up front for a year. Null or missing: monthly only.
  priceAnnual?: number | null;
  // Maintenance + repair, worked out by the server.
  visitsPerYear: number | null;
  // Schedule A of the plan agreement. Null hides the line; missing on content
  // from a server older than these fields.
  // Maintenance visits are the seasonal visits; laborHoursPerVisit is how
  // long a repair visit is.
  maintenanceVisitsPerYear?: number | null;
  maintenanceHoursPerVisit?: number | null;
  repairVisitsPerYear?: number | null;
  laborHoursPerVisit?: number | null;
  emergencyResponseHours?: number | null;
  // Shown instead of the hours when set, like "Same day".
  emergencyResponseText?: string | null;
  outsideWorkDiscountPercent?: number | null;
  features: string[];
  available: boolean;
}

export interface ServiceLimit {
  id: string;
  service: string;
  limit: string;
}

export interface OutsideWorkRates {
  hourlyRate: number;
  partsMarkupPercent: number;
  tripFee: number;
  afterHoursFee: number;
}

export interface Content {
  config: {
    brandName: string;
    operatedBy: string;
    // Oldest version allowed to run. Older installs must update.
    minAppVersion: string;
    // What is live in each store. Older installs get an optional prompt.
    latestAppVersion?: {ios?: string | null; android?: string | null};
    guaranteeDays: number;
    support: {phone: string; email: string};
    links: {
      site: string;
      terms: string;
      privacy: string;
      deleteAccount: string;
      xtm: string;
      appStore?: string | null;
      playStore?: string | null;
    };
    features: Record<string, boolean>;
    announcement: {
      text: string;
      tone?: 'info' | 'warning';
      url?: string;
    } | null;
  };
  checklist: Checklist;
  plans: {
    currency: string;
    disclaimer: string;
    includedInEvery: string[];
    tiers: PlanTier[];
    serviceLimits?: ServiceLimit[];
    outsideWork?: OutsideWorkRates;
    notIncluded?: string[];
    agreement?: Record<string, number>;
  };
  faq: {items: {q: string; a: string}[]};
  landing: Record<string, unknown>;
}

// ---- Requests and visit reports ----

export type RequestStatus =
  | 'requested'
  | 'scheduled'
  | 'on_the_way'
  | 'done'
  | 'canceled';

export type TimeWindow = 'mornings' | 'afternoons' | 'any';

export interface Photo {
  path: string;
  url: string;
}

export interface Material {
  name: string;
  spec?: string;
  qty: number;
  included?: boolean;
  unitPrice?: number | null;
}

export interface FixRequest {
  id: string;
  status: RequestStatus;
  categoryId: string;
  categoryName: string;
  itemId: string;
  title: string;
  room: string;
  notes: string;
  timeWindow: TimeWindow;
  scheduledStart: string | null;
  techName: string | null;
  techNotes: string;
  materials: Material[];
  rating: number | null;
  createdAt: string | null;
  completedAt: string | null;
  // Only on GET /me/requests/:id (signed, short-lived URLs).
  customerPhotos?: Photo[];
  beforePhotos?: Photo[];
  afterPhotos?: Photo[];
}

export interface NewRequestInput {
  categoryId: string;
  itemId: string;
  room?: string;
  notes?: string;
  timeWindow: TimeWindow;
  photoPaths: string[];
}

// ---- Crew mode ----

export interface Job {
  id: string;
  status: RequestStatus;
  categoryName: string;
  title: string;
  room: string;
  notes: string;
  timeWindow: TimeWindow;
  scheduledStart: string | null;
  customer: {
    name: string | null;
    phone: string | null;
    address: string;
    accessNotes: string;
    details: string;
  } | null;
  customerPhotos: Photo[];
  beforePhotos: Photo[];
  afterPhotos: Photo[];
  materials: Material[];
  techNotes: string;
  completedAt: string | null;
}

export interface CompleteJobInput {
  techNotes: string;
  materials: Material[];
  beforePhotos: string[];
  afterPhotos: string[];
}

// ---- Billing (POST /v1/billing/*) ----

export type BillingInterval = 'month' | 'year';

export interface SubscriptionSession {
  subscriptionId: string;
  clientSecret: string;
  customerId: string;
  publishableKey: string;
  merchantName: string;
  plan?: string;
  planName?: string;
  interval?: BillingInterval;
  amount?: number;
  // Bank (ACH) debit offered; it takes a few days to clear.
  allowsBankDebit?: boolean;
  // Set once Apple Pay is set up for the app; null keeps it off.
  applePayMerchantId?: string | null;
  googlePay?: boolean;
  testMode?: boolean;
}

/** Where the billing portal opens. */
export type PortalFlow = 'change_plan' | 'cancel' | 'payment_method';

// ---- Admin (/v1/admin/*), shared with the XTM admin console ----

export type WaitingType = 'request' | 'payment' | 'quote' | 'message';

export interface WaitingItem {
  type: WaitingType;
  id: string;
  title: string;
  detail: string;
  who: string | null;
  since: string | null;
}

export interface AdminRequestRow {
  id: string;
  status: RequestStatus;
  title: string;
  categoryName: string;
  room: string;
  timeWindow: TimeWindow;
  photoCount: number;
  customer: {
    uid: string;
    name: string | null;
    plan: MemberStatus | null;
  } | null;
  techName: string | null;
  assignedTechId: string | null;
  scheduledStart: string | null;
  scheduledEnd: string | null;
  windowLabel: string | null;
  createdAt: string | null;
  completedAt: string | null;
}

export interface AdminRequest extends Omit<AdminRequestRow, 'customer'> {
  itemId: string;
  categoryId: string;
  notes: string;
  crewNote: string;
  techNotes: string;
  materials: Material[];
  rating: number | null;
  cancelReason: string | null;
  windowId: string | null;
  customer: {
    uid: string;
    name: string | null;
    email: string | null;
    phone: string | null;
    home: Home;
    plan: MemberPlan | null;
    visitsThisYear: number;
  } | null;
  customerPhotos: Photo[];
  beforePhotos: Photo[];
  afterPhotos: Photo[];
}

export interface ActivityItem {
  kind: 'request' | 'report' | 'member' | 'canceled' | 'quote' | 'admin';
  business: 'fixit' | 'xtm';
  at: string;
  actor: string | null;
  subject: string | null;
  detail?: string | null;
  refId?: string;
}

export interface AdminSummary {
  generatedAt: string;
  timezone: string;
  fixit: {
    openRequests: number;
    needsTime: number;
    visitsToday: number;
    doneThisWeek: number;
    members: {
      active: number;
      pastDue: number;
      newThisMonth: number;
      canceledThisMonth: number;
      monthlyRecurring: number;
    };
  };
  xtm: {
    openQuotes: number;
    newQuotes: number;
    inProgress: number;
    completed: number;
    waitingMessages: number;
  };
  waiting: WaitingItem[];
  today: AdminRequestRow[];
  membersByMonth: {month: string; count: number}[];
  pipeline: {status: QuoteStatus; count: number}[];
  activity: ActivityItem[];
}

export interface VisitWindow {
  id: string;
  label: string;
  start: string; // HH:MM, business time
  end: string;
}

export interface CrewBoard {
  timezone: string;
  windows: VisitWindow[];
  days: string[]; // YYYY-MM-DD work days, business time
  crew: {
    uid: string;
    name: string | null;
    firstName: string | null;
    booked: Record<string, string[]>; // day -> window ids
  }[];
}

export interface Member {
  uid: string;
  name: string | null;
  email: string | null;
  phone: string | null;
  plan: string;
  status: MemberStatus;
  amountMonthly: number | null;
  currentPeriodEnd: string | null;
  cancelAtPeriodEnd: boolean;
  startedAt: string | null;
  visitsThisYear: number;
}

export type QuoteStatus =
  | 'new'
  | 'in_review'
  | 'scheduled'
  | 'in_progress'
  | 'completed'
  | 'cancelled';

export interface XtmQuote {
  id: string;
  name: string | null;
  email: string | null;
  phone: string | null;
  serviceType: string | null;
  timeframe: string | null;
  title: string | null;
  project: string | null;
  budget: string | null;
  address: string | null;
  targetDate: string | null;
  hasAccount: boolean;
  status: QuoteStatus;
  createdAt: string | null;
}

export interface XtmMessage {
  id: string;
  name: string | null;
  email: string | null;
  phone: string | null;
  service: string | null;
  preview: string;
  status: string;
  lastReplyRole: 'admin' | 'customer' | null;
  lastReplyAt: string | null;
  hasAccount: boolean;
  createdAt: string | null;
}

export interface XtmThread extends XtmMessage {
  message: string;
  replies: {
    id: string;
    body: string;
    role: 'admin' | 'customer';
    authorName: string | null;
    createdAt: string | null;
  }[];
}

export interface AuditEntry {
  id: string;
  action: string;
  label: string;
  target: string;
  details: Record<string, unknown>;
  actor: {uid: string; name: string | null};
  at: string;
}
