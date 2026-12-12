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
  /** Offers and news pushes from Outreach. Off until the person turns it on. */
  promos: boolean;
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

// ---- Membership (GET /v1/me/plan) ----

/** One kind of visit this plan year. `included` is null when the plan sets none. */
export interface VisitAllowance {
  included: number | null;
  /** Done. */
  used: number;
  /** On the calendar (scheduled or on the way). */
  booked: number;
  /**
   * Repair visits only: how many are open so far. They open a quarter at a
   * time through the plan year, after the first seasonal visit. Missing from
   * servers before the Plan Terms update.
   */
  unlocked?: number | null;
  /** When more open, and how many are open from then. */
  nextUnlockAt?: string | null;
  nextUnlocked?: number | null;
}

/** This plan year's visits: a year from the day the plan started. */
export interface PlanUsage {
  periodStart: string;
  /** When the visits start over. */
  resetsAt: string;
  /** The first seasonal visit, which includes the home inspection, is done. */
  inspectionDone?: boolean;
  seasonal: VisitAllowance;
  repair: VisitAllowance;
}

/**
 * The member's own plan for Home's plan card, from fixit-server's billing
 * record. Null from the server when there's no plan to show.
 */
export interface Membership {
  id: string;
  name: string | null;
  status: MemberStatus;
  interval: BillingInterval;
  /** Stripe's price in dollars: the member's own, even after a price change. */
  amount: number | null;
  renewsAt: string | null;
  cancelAtPeriodEnd: boolean;
  startedAt: string | null;
  usage: PlanUsage | null;
}

/**
 * On every crew and admin view of a customer: set when they're on an active
 * Fix It plan, so staff treat them as a priority customer. Null otherwise.
 */
export interface MemberTag {
  plan: string | null;
  /** The tier's name, e.g. "Premier"; null if the plan isn't on the list. */
  planName: string | null;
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
    // The business's visit settings. Home reads the time zone, so visit
    // days read the same wherever the phone is set.
    scheduling?: {timezone?: string};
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
  scheduledEnd?: string | null;
  /** The owner's window, like "8 to 10 AM". */
  windowLabel?: string | null;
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
  /** A checklist item id, or 'custom' for Something else. */
  itemId: string;
  /** Required with itemId 'custom': the member's own words. */
  title?: string;
  room?: string;
  notes?: string;
  timeWindow: TimeWindow;
  photoPaths: string[];
}

// ---- Crew mode ----

export interface Job {
  /** A Fix It request id, or "xtm-<visit id>" for an XTM site visit. */
  id: string;
  /** 'xtm' for an XTM site visit; absent for a Fix It request. */
  kind?: 'xtm';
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
    member?: MemberTag | null;
  } | null;
  customerPhotos: Photo[];
  beforePhotos: Photo[];
  afterPhotos: Photo[];
  /** How many before photos are saved (the list only has photos on GET /tech/jobs/:id). */
  beforeCount?: number;
  materials: Material[];
  techNotes: string;
  /** When the before photos were saved: the visit has started. */
  startedAt?: string | null;
  completedAt: string | null;
  /** Where the job stands on money. null: nothing billed yet. */
  payment?: JobPayment | null;
}

/** "due" while an invoice on the job is open, "paid" once every one is paid. */
export interface JobPayment {
  status: 'due' | 'paid';
  paidAt: string | null;
}

export interface CompleteJobInput {
  techNotes: string;
  materials: Material[];
  /** Saved at the start now (POST /tech/jobs/:id/start); any here are added. */
  beforePhotos?: string[];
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
  /** Request, quote or message from a member. */
  member?: MemberTag | null;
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
    member?: MemberTag | null;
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
    member?: MemberTag | null;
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
    /** Crew, or an admin (owners can be booked too). */
    role?: 'crew' | 'admin';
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

/** The booked crew visit on an XTM quote, as the quote list shows it. */
export interface XtmVisitSummary {
  id: string | null;
  status: 'scheduled' | 'on_the_way';
  start: string | null;
  end: string | null;
  windowLabel: string | null;
  techName: string | null;
  /** "Tue, Dec 15, 8 to 10 AM" in the business's time zone. */
  when: string | null;
}

export interface XtmQuote {
  id: string;
  name: string | null;
  email: string | null;
  phone: string | null;
  serviceType: string | null;
  timeframe: string | null;
  title: string | null;
  project: string | null;
  address: string | null;
  targetDate: string | null;
  hasAccount: boolean;
  member?: MemberTag | null;
  status: QuoteStatus;
  visit: XtmVisitSummary | null;
  createdAt: string | null;
}

/** The open crew visit on a quote, for booking or moving it. */
export interface XtmVisit {
  id: string;
  status: 'scheduled' | 'on_the_way';
  assignedTechId: string | null;
  techName: string | null;
  scheduledStart: string | null;
  scheduledEnd: string | null;
  windowId: string | null;
  windowLabel: string | null;
  crewNote: string;
  onTheWayAt: string | null;
}

export interface XtmVisitReport {
  id: string;
  techName: string | null;
  scheduledStart: string | null;
  windowLabel: string | null;
  completedAt: string | null;
  techNotes: string;
  materials: Material[];
  beforePhotos: Photo[];
  afterPhotos: Photo[];
}

/** GET /admin/xtm/quotes/:id */
export interface XtmQuoteDetail extends Omit<XtmQuote, 'visit'> {
  visit: XtmVisit | null;
  reports: XtmVisitReport[];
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
  member?: MemberTag | null;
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

// ---- Admin: one member (GET /v1/admin/users/:uid) ----
export type DevicePermission =
  | 'granted'
  | 'provisional'
  | 'limited'
  | 'approximate'
  | 'denied'
  | 'skipped'
  | 'not_asked'
  | 'unavailable';

export interface AdminMemberDevice {
  /** `web` is a browser on one of the sites, registered for web push. */
  platform: 'ios' | 'android' | 'web' | null;
  brand: string | null;
  model: string | null;
  osVersion: string | null;
  appVersion: string | null;
  buildNumber: string | null;
  isEmulator: boolean;
  /** Browsers: which site, and whether it's installed to the home screen. */
  site?: 'fixit' | 'xtm' | null;
  standalone?: boolean | null;
  permissions: Partial<Record<'notifications' | 'location', DevicePermission>>;
  firstSeenAt: string | null;
  lastSeenAt: string | null;
}

export interface AdminMemberDetail {
  uid: string;
  name: string | null;
  firstName: string | null;
  lastName: string | null;
  email: string | null;
  phone: string | null;
  joinedAt: string | null;
  lastSignInAt: string | null;
  /** Firebase provider ids: 'password', 'apple.com', 'google.com'. */
  signInMethods: string[];
  roles: Roles;
  home: Home;
  notify: NotifyPrefs;
  /** A push token is on file and push isn't switched off. */
  pushReady: boolean;
  member?: MemberTag | null;
  membership: {
    plan: string;
    planName: string | null;
    interval: 'month' | 'year';
    status: MemberStatus;
    amount: number | null;
    amountMonthly: number | null;
    currentPeriodEnd: string | null;
    cancelAtPeriodEnd: boolean;
    startedAt: string | null;
    stripeCustomerId: string | null;
    livemode: boolean;
  } | null;
  visits: {thisYear: number; perYear: number | null};
  requests: AdminRequestRow[];
  devices: AdminMemberDevice[];
}

// ---- Outreach (custom pushes from the admin) ----
export type OutreachAudience =
  | 'everyone'
  | 'members'
  | 'xtm'
  | 'crew'
  | 'person';
/** `update` reaches everyone with push on; `offer` only people who opted in. */
export type OutreachKind = 'update' | 'offer';
export type OutreachOpen = 'app' | 'plans' | 'link';

export interface OutreachReach {
  /** Accounts in the audience. */
  accounts: number;
  /** Of those, people who'd get it: push on, a phone set up, opted in for offers. */
  people: number;
  phones: number;
}

export interface OutreachMessage {
  title: string;
  body: string;
  open: OutreachOpen;
  url?: string;
}

export interface OutreachSend {
  id: string;
  title: string;
  body: string;
  audience: OutreachAudience;
  audienceLabel: string;
  kind: OutreachKind;
  open: OutreachOpen;
  url: string | null;
  status: 'sending' | 'sent';
  sentBy: {uid: string | null; name: string | null};
  people: number;
  phones: number;
  delivered: number;
  failed: number;
  createdAt: string | null;
}

export interface PersonMatch {
  uid: string;
  email: string;
  name: string | null;
}

/* ------------------------- quotes and invoices -------------------------- */
// Priced by the crew on a job (an XTM quote request or a Fix It request).
// Amounts are dollars. A Home Plan member's discount is already applied.

export interface DocLine {
  description: string;
  qty: number;
  unitPrice: number;
  amount: number;
}

export interface DocLineInput {
  description: string;
  qty: number;
  unitPrice: number;
}

interface DocBase {
  id: string;
  source: 'xtm' | 'fixit';
  jobId: string;
  crewJobId: string | null;
  title: string;
  items: DocLine[];
  subtotal: number;
  discountPercent: number;
  discount: number;
  total: number;
  note: string;
  customerName: string | null;
  /** First name of the crew member who sent it, or "XTM Construction". */
  from: string | null;
  sentAt: string | null;
}

export interface QuoteDoc extends DocBase {
  kind: 'quote';
  number: string;
  status: 'sent' | 'approved' | 'declined' | 'void';
  decidedAt: string | null;
  declineReason: string | null;
  invoiceId: string | null;
  /** Who signed the approval, and the signature. Missing on older servers. */
  signedBy?: string | null;
  signature?: Signature | null;
}

// ---- Signatures and the plan agreement ----

export type Ink = 'black' | 'blue';

/** Drawn: points in a 600 by 200 box, one stroke per touch. */
export interface DrawnSignature {
  method: 'draw';
  ink: Ink;
  strokes: {p: number[]}[];
}

/** Typed: the name set in the signature script. */
export interface TypedSignature {
  method: 'type';
  ink: Ink;
  text: string;
  font: 'mrs-saint-delafield';
}

export type Signature = DrawnSignature | TypedSignature;

/** The member's saved signature: the one on their plan agreement. */
export interface SavedSignature {
  signature: Signature;
  signerName: string;
}

/** The Home Maintenance Plan Agreement, as fixit-server builds it. */
export interface AgreementDocument {
  title: string;
  version: string | null;
  details: {label: string; value: string}[];
  plan: {
    id: string;
    name: string;
    interval: BillingInterval;
    amount: number;
    currency: string;
    term: 'month' | 'year';
  };
  intro: string;
  sections: {heading: string; blocks: ({p: string} | {ul: string[]})[]}[];
}

export interface Agreement {
  id: string;
  plan: string;
  planName: string;
  interval: BillingInterval;
  amount: number;
  currency: string;
  term: 'month' | 'year';
  signerName: string;
  signature: Signature;
  signedAt: string;
  version: string | null;
  active: boolean;
  /** With GET /me/agreements/:id only. */
  document?: AgreementDocument;
  consent?: string;
}

/** GET /v1/me/agreement */
export interface AgreementState {
  agreement: Agreement | null;
  signature: SavedSignature | null;
  needsSignature: boolean;
  plan: {id: string; interval: BillingInterval} | null;
  history: Agreement[];
}

/** A refund on a paid invoice. Staff also see the office's note and who. */
export interface DocRefund {
  id: string;
  amount: number;
  status: 'pending' | 'succeeded' | 'failed' | 'canceled' | 'requires_action';
  at: string | null;
  note?: string;
  by?: string | null;
}

export type PaidMethod = 'cash' | 'check' | 'other';

export interface InvoiceDoc extends DocBase {
  kind: 'invoice';
  number: string | null;
  /** `refunded` is refunded in full; a partial refund stays `paid`. */
  status: 'open' | 'paid' | 'refunded' | 'void' | 'uncollectible';
  dueAt: string | null;
  paidAt: string | null;
  estimateId: string | null;
  /** Stripe's page: to pay while open, the receipt once paid. */
  payUrl: string | null;
  receiptUrl: string | null;
  pdfUrl: string | null;
  /** Paid outside Stripe (marked paid by the office). null when paid on Stripe. */
  paidOutside: PaidMethod | null;
  /** Dollars refunded so far. */
  refunded: number;
  refunds: DocRefund[];
  /** Staff only: what's left to refund (0 when paid outside Stripe). */
  refundable?: number;
  /** Staff only: the office's note when marking it paid. */
  paidNote?: string;
}

export interface JobDocuments {
  quotes: QuoteDoc[];
  invoices: InvoiceDoc[];
}

/** GET /admin/documents: the job's quotes and invoices, and its pricing
 * (null when the job is gone). */
export interface AdminJobDocuments extends JobDocuments {
  pricing: JobPricing | null;
}

/** What the crew's editor needs to price a job. */
export interface JobPricing {
  title: string;
  customerName: string | null;
  canSend: boolean;
  hasAccount: boolean;
  discountPercent: number;
}

/** GET /me/documents */
export interface MyDocuments extends JobDocuments {
  /** Sent to this email before the account existed; shown once it's verified. */
  verifyToSee: number;
}

// ---- The customer's XTM Construction records ----
// The same project requests and messages the xtm-construction.com dashboard
// and fixitsanantonio.com/account show (GET /me/projects, /me/messages).

/** A project request the customer sent XTM Construction. */
export interface MyProject {
  id: string;
  title: string | null;
  project: string | null;
  serviceType: string | null;
  timeframe: string | null;
  address: string | null;
  targetDate: string | null;
  status: QuoteStatus;
  visit: Omit<XtmVisitSummary, 'id'> | null;
  createdAt: string | null;
}

/** A thread the customer started with XTM Construction. */
export type MyMessage = XtmMessage & {message: string};

// ---- Notifications (GET /me/notifications) ----
// Every push sent to the customer, kept whether or not it reached a phone.
export interface AppNotification {
  id: string;
  title: string;
  body: string;
  type: string | null;
  /** The push's data: what to open when it's tapped (lib/pushRouting). */
  data: Record<string, string>;
  read: boolean;
  createdAt: string | null;
}

export interface NotificationList {
  notifications: AppNotification[];
  unread: number;
}
