import type {NavigatorScreenParams} from '@react-navigation/native';

export type AuthStackParamList = {
  Welcome: undefined;
  SignIn: undefined;
  SignUp: undefined;
  ForgotPassword: undefined;
};

// ---- Customer ----
// Four tabs (Hick's law): Home (the checklist) · Requests · Plans · Account.
export type CustomerTabParamList = {
  Home: undefined;
  Requests: undefined;
  Plans: undefined;
  Account: undefined;
};

export type CustomerStackParamList = {
  CustomerTabs: NavigatorScreenParams<CustomerTabParamList>;
  NewRequest: {categoryId?: string; itemId?: string} | undefined;
  RequestDetail: {requestId: string};
  EditProfile: undefined;
  HomeDetails: undefined;
  DeleteAccount: undefined;
};

// ---- Crew ----
export type TechTabParamList = {
  TechJobs: undefined;
  TechAccount: undefined;
};

export type TechStackParamList = {
  TechTabs: NavigatorScreenParams<TechTabParamList>;
  TechJobDetail: {jobId: string};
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
  AdminThread: {messageId: string; name?: string | null};
  AdminActivity: undefined;
  AdminOutreach: undefined;
  EditProfile: undefined;
};
