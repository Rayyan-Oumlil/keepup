/** Calls to the local server. Every failure arrives as an Error with a readable message. */
import { createBrowserProjects } from "@/lib/browser/projects";
import { adopt } from "@/lib/cloud/adopt";
import { supabase } from "@/lib/cloud/client";
import { createCloudProjects } from "@/lib/cloud/projects";
import { supabaseRows } from "@/lib/cloud/rows";
import { isPublicSite } from "@/lib/publicSite";

class HttpError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
  }
}

async function read<T>(response: Response): Promise<T> {
  const body = await response.json().catch(() => null);
  if (!response.ok) throw new HttpError(body?.error ?? `Request failed (${response.status})`, response.status);
  return body as T;
}

const send = (url: string, method: string, data: unknown) =>
  fetch(url, { method, headers: { "content-type": "application/json" }, body: JSON.stringify(data) });

/** The hosted site keeps projects in the user's account, or in the browser until there is one. */
const inCloud = (url: string) => isPublicSite() && url.startsWith("/api/projects");

async function cloud<T>(method: string, url: string, data?: unknown): Promise<T> {
  const { data: auth } = await supabase().auth.getSession();
  if (!auth.session) return createBrowserProjects(window.localStorage)(method, url, data) as T;
  const rows = supabaseRows(supabase());
  await adopt(window.localStorage, rows);
  return createCloudProjects(rows)(method, url, data) as Promise<T>;
}

export const getJson = async <T>(url: string) =>
  inCloud(url) ? cloud<T>("GET", url) : read<T>(await fetch(url, { cache: "no-store" }));
export const postJson = async <T>(url: string, data: unknown) =>
  inCloud(url) ? cloud<T>("POST", url, data) : read<T>(await send(url, "POST", data));
export const putJson = async <T>(url: string, data: unknown) =>
  inCloud(url) ? cloud<T>("PUT", url, data) : read<T>(await send(url, "PUT", data));
export const deleteJson = async <T>(url: string, data?: unknown) =>
  inCloud(url) ? cloud<T>("DELETE", url) : read<T>(await (data ? send(url, "DELETE", data) : fetch(url, { method: "DELETE" })));

export async function download(url: string, data: unknown, filename: string) {
  const response = await send(url, "POST", data);
  if (!response.ok) await read(response);
  const link = document.createElement("a");
  link.href = URL.createObjectURL(await response.blob());
  link.download = filename;
  link.click();
  URL.revokeObjectURL(link.href);
}
