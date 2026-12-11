import {api} from '@/lib/api';
import type {MyMessage, MyProject, XtmThread} from '@/types/models';

/*
 * The customer's XTM Construction records: project requests and message
 * threads. xtm-construction.com writes them; the app reads and replies here
 * so nothing sends the customer out to the website.
 */

export async function listMyProjects(): Promise<MyProject[]> {
  const {data} = await api.get<{projects: MyProject[]}>('/me/projects');
  return data.projects;
}

export async function getMyProject(id: string): Promise<MyProject> {
  const {data} = await api.get<{project: MyProject}>(
    `/me/projects/${encodeURIComponent(id)}`,
  );
  return data.project;
}

export async function listMyMessages(): Promise<MyMessage[]> {
  const {data} = await api.get<{messages: MyMessage[]}>('/me/messages');
  return data.messages;
}

/** One thread with every reply, oldest first. */
export async function getMyThread(id: string): Promise<XtmThread> {
  const {data} = await api.get<{message: XtmThread}>(
    `/me/messages/${encodeURIComponent(id)}`,
  );
  return data.message;
}

/** Reply as the customer; the whole thread comes back. */
export async function replyToMyThread(
  id: string,
  body: string,
): Promise<XtmThread> {
  const {data} = await api.post<{message: XtmThread}>(
    `/me/messages/${encodeURIComponent(id)}/replies`,
    {body: body.trim()},
  );
  return data.message;
}
