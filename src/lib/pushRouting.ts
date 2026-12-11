import type {Role} from '@/types/models';

/**
 * What a tapped push, or a row in Notifications, opens. fixit-server puts
 * `type` and an id in every push (PUSH_TYPES in fixit-server/src/utils/push.js,
 * table in DATA_MODEL.md); keep the lists in step.
 *
 * A screen target names the mode it belongs to. `tab` is shown first, so Back
 * from the ticket lands on its list rather than wherever the app happened to
 * be. Everything a customer gets opens in the app, XTM Construction work
 * included. The one link left is an Outreach push the owner pointed at a web
 * page.
 */
export type PushTarget =
  | {
      kind: 'screen';
      role: Role;
      tab: {screen: string; params?: object};
      screen?: string;
      params?: object;
    }
  | {kind: 'link'; url: string};

type PushData = {[key: string]: string | object} | null | undefined;

const text = (v: unknown): string | null =>
  typeof v === 'string' && v.trim() ? v : null;
const https = (v: unknown): string | null => {
  const s = text(v);
  return s && /^https:\/\/\S+/i.test(s) ? s : null;
};

const screen = (
  role: Role,
  tab: {screen: string; params?: object},
  detail?: {screen: string; params: object},
): PushTarget => ({kind: 'screen', role, tab, ...(detail ?? {})});

const adminTab = (name: string, view?: string) => ({
  screen: 'AdminTabs',
  params: {screen: name, ...(view ? {params: {view}} : {})},
});

const customerTab = (name: string, params?: object) => ({
  screen: 'CustomerTabs',
  params: {screen: name, ...(params ? {params} : {})},
});

export function pushTarget(data: PushData): PushTarget | null {
  switch (data?.type) {
    // ---- admin ----
    case 'admin-quote': {
      const quoteId = text(data.quoteId);
      return quoteId
        ? screen('admin', adminTab('AdminXtm', 'quotes'), {
            screen: 'AdminQuote',
            params: {quoteId},
          })
        : null;
    }
    case 'admin-message': {
      const messageId = text(data.messageId);
      return messageId
        ? screen('admin', adminTab('AdminXtm', 'messages'), {
            screen: 'AdminThread',
            params: {messageId, name: text(data.name)},
          })
        : null;
    }
    case 'admin-request': {
      const requestId = text(data.requestId);
      return requestId
        ? screen('admin', adminTab('AdminFixIt', 'requests'), {
            screen: 'AdminRequest',
            params: {requestId},
          })
        : null;
    }
    case 'admin-member': {
      const uid = text(data.uid);
      return uid
        ? screen('admin', adminTab('AdminFixIt', 'members'), {
            screen: 'AdminMember',
            params: {uid, name: text(data.name)},
          })
        : null;
    }
    // ---- customer ----
    case 'request': {
      const requestId = text(data.requestId);
      return requestId
        ? screen('customer', customerTab('Requests'), {
            screen: 'RequestDetail',
            params: {requestId},
          })
        : null;
    }
    case 'billing':
      return screen('customer', customerTab('Account'));
    case 'xtm-update': {
      // The project (status, visit, quote or invoice), or the thread (a reply).
      // A push without either, from an older server, opens Notifications.
      const projectId = text(data.quoteId);
      if (projectId) {
        return screen('customer', customerTab('Requests'), {
          screen: 'Project',
          params: {projectId},
        });
      }
      const messageId = text(data.messageId);
      if (messageId) {
        return screen('customer', customerTab('Requests', {view: 'messages'}), {
          screen: 'Thread',
          params: {messageId},
        });
      }
      return screen('customer', customerTab('Home'), {
        screen: 'Notifications',
        params: {},
      });
    }
    // ---- crew ----
    case 'job': {
      const jobId = text(data.jobId);
      return jobId
        ? screen(
            'technician',
            {screen: 'TechTabs', params: {screen: 'TechJobs'}},
            {screen: 'TechJobDetail', params: {jobId}},
          )
        : null;
    }
    case 'jobs':
      return screen('technician', {
        screen: 'TechTabs',
        params: {screen: 'TechJobs'},
      });
    // ---- Outreach ----
    case 'outreach': {
      const url = https(data.url);
      if (url) return {kind: 'link', url};
      return data.open === 'plans'
        ? screen('customer', customerTab('Plans'))
        : null; // "the app": opening it is enough
    }
    default:
      return null;
  }
}
