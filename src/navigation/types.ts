import type {NavigatorScreenParams} from '@react-navigation/native';
import type {BillingInterval} from '@/types/models';

export type AuthStackParamList = {
  Welcome: undefined;
  SignIn: undefined;
  SignUp: undefined;
  ForgotPassword: undefined;
};

// ---- Customer ----
// Four tabs (Hick's law): Home (your plan) · Requests · Plans · Account.
// Requests holds Fix It requests and XTM projects, and XTM messages once
// there are any.
export type CustomerTabParamList = {
  Home: undefined;
  Requests: {view?: 'requests' | 'messages'} | undefined;
  Plans: undefined;
  Account: undefined;
};

export type CustomerStackParamList = {
  CustomerTabs: NavigatorScreenParams<CustomerTabParamList>;
  NewRequest: {categoryId?: string; itemId?: string} | undefined;
  // The plan checklist: tick what keeps coming back, see if a plan fits.
  HomeCheck: undefined;
  RequestDetail: {requestId: string};
  // XTM Construction work, in the app rather than on the website.
  Project: {projectId: string};
  Thread: {messageId: string};
  // Every push they've been sent, from the bell on Home.
  Notifications: undefined;
  EditProfile: undefined;
  HomeDetails: undefined;
  DeleteAccount: undefined;
  // The plan agreement: read it before signing (a member's own plan when no
  // plan is named), or look back at a signed copy. requestId: Plans is
  // waiting to take payment once it's signed (lib/agreementFlow.ts).
  Agreement:
    | {
        mode: 'sign';
        plan?: string;
        interval?: BillingInterval;
        requestId?: string;
      }
    | {mode: 'view'; agreementId: string};
  // Signing on a screen of its own: the agreement, or approving a quote.
  Sign:
    | {
        purpose: 'agreement';
        plan?: string;
        interval?: BillingInterval;
        consent: string;
        planName?: string;
        requestId?: string;
      }
    | {purpose: 'quote'; quoteId: string; total: number; title?: string};
};

// ---- Crew ----
export type TechTabParamList = {
  TechJobs: undefined;
  TechAccount: undefined;
};

export type TechStackParamList = {
  TechTabs: NavigatorScreenParams<TechTabParamList>;
  TechJobDetail: {jobId: string};
  TechStart: {jobId: string; title: string};
  TechComplete: {jobId: string; title: string};
  TechDocument: {jobId: string; kind: 'quote' | 'invoice'; title: string};
  EditProfile: undefined;
  DeleteAccount: undefined;
};

// ---- Admin ----
// Five tabs, matching the XTM admin console: Today · Schedule · Fix It · XTM · More.
export type AdminTabParamList = {
  AdminToday: undefined;
  AdminSchedule: undefined;
  AdminFixIt: {view?: 'requests' | 'members'} | undefined;
  AdminXtm: {view?: 'quotes' | 'messages'} | undefined;
  AdminMore: undefined;
};

export type AdminStackParamList = {
  AdminTabs: NavigatorScreenParams<AdminTabParamList>;
  AdminRequest: {requestId: string};
  AdminMember: {uid: string; name?: string | null};
  AdminQuote: {quoteId: string};
  /** One quote or invoice on a request, with what the office can do to it. */
  AdminDocument: {
    source: 'xtm' | 'fixit';
    jobId: string;
    kind: 'quote' | 'invoice';
    id: string;
  };
  /** Price a request and send a quote or an invoice as the office. */
  AdminNewDocument: {
    source: 'xtm' | 'fixit';
    jobId: string;
    kind: 'quote' | 'invoice';
  };
  AdminThread: {messageId: string; name?: string | null};
  AdminActivity: undefined;
  AdminOutreach: undefined;
  EditProfile: undefined;
};
