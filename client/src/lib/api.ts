import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

export { APP_NAME } from "@shared/product";
export interface EstimateEvent {
  id: string;
  type: string;
  body: string;
  actor: string;
  createdAt: string;
}
export interface Estimate {
  id: string;
  number: string;
  customerId: string;
  customerName: string;
  title: string;
  jobType: string;
  amount: number;
  status: string;
  temperature: string;
  ownerId: string;
  ownerName: string;
  createdAt: string;
  sentAt: string;
  lastTouchAt?: string;
  lastReplyAt?: string;
  area: string;
  phone: string;
  language: string;
  items: {
    description: string;
    quantity: number;
    unitPrice: number;
    total: number;
  }[];
  events: EstimateEvent[];
  validUntil?: string;
  attributed?: boolean;
  attributionReason?: string;
  wonAt?: string;
  nextStep?: string;
}
export interface Customer {
  id: string;
  name: string;
  phone: string;
  email: string;
  area: string;
  language: string;
  source: string;
  optedOut: boolean;
  lastServiceAt?: string;
}
export interface Conversation {
  id: string;
  customerId: string;
  customerName: string;
  estimateId: string;
  channel: string;
  status: string;
  unreadCount: number;
  lastMessage: string;
  updatedAt: string;
  aiPaused: boolean;
  classification?: string;
}
export interface Message {
  id: string;
  conversationId: string;
  direction: string;
  body: string;
  author: string;
  createdAt: string;
  intent?: string;
  confidence?: number;
}
export interface Visit {
  id: string;
  estimateId: string;
  customerId: string;
  customerName: string;
  title: string;
  crewId: string;
  crewName: string;
  startsAt: string;
  endsAt: string;
  status: string;
  area: string;
  type: string;
  bookedBy: string;
}
export interface Crew {
  id: string;
  name?: string;
  fullName?: string;
  skills?: string[];
  skillTags?: string[];
}
export interface SequenceStep {
  id: string;
  channel: string;
  delayHours: number;
  body: string;
  bodyKn?: string;
  bodyHi?: string;
}
export interface Sequence {
  id: string;
  name: string;
  purpose: string;
  active: boolean;
  enrolled: number;
  replyRate: number;
  recovered: number;
  steps: SequenceStep[];
}
export interface Call {
  customerId?: string;
  id: string;
  customerName: string;
  estimateId: string;
  kind: string;
  direction: string;
  outcome: string;
  duration: number;
  createdAt: string;
  summary: string;
  turns: { speaker: string; text: string }[];
}
export interface ImportRecord {
  id: string;
  filename: string;
  status: string;
  total: number;
  created: number;
  skipped: number;
  errors: number;
  createdAt: string;
}
export interface Campaign {
  id: string;
  name: string;
  audience: string;
  status: string;
  sent: number;
  replies: number;
  visits: number;
  recovered: number;
}
export interface Activity {
  id: string;
  action: string;
  detail: string;
  createdAt: string;
  actor: string;
}
export interface Notification {
  id: string;
  title: string;
  body: string;
  readAt?: string;
  createdAt: string;
}
export interface TeamMember {
  id: string;
  name: string;
  email: string;
  role: string;
  status?: string;
}
export interface Connector {
  id?: string;
  key: string;
  name?: string;
  status: string;
  lastSyncAt?: string;
}
export interface Workspace {
  estimates: Estimate[];
  customers: Customer[];
  conversations: Conversation[];
  messages: Message[];
  visits: Visit[];
  crew: Crew[];
  sequences: Sequence[];
  calls: Call[];
  imports: ImportRecord[];
  campaigns: Campaign[];
  activity: Activity[];
  notifications: Notification[];
  settings: Record<string, Record<string, unknown>>;
  team: TeamMember[];
  connectors: Connector[];
  metrics: Record<string, unknown>;
}
export interface Organization {
  id: string;
  name: string;
  type: string;
  role?: string;
  isDemo?: boolean;
}
export interface Auth {
  user: {
    id: string;
    name: string;
    email: string;
    role: string;
    isPlatformAdmin: boolean;
  };
  org: Organization;
  organizations: Organization[];
}

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number
  ) {
    super(message);
    this.name = "ApiError";
  }
}
export async function api<T = unknown>(
  path: string,
  method = "GET",
  body?: unknown
): Promise<T> {
  const response = await fetch(
    path.startsWith("/api/") ? path : `/api/v1${path}`,
    {
      method,
      credentials: "include",
      headers: {
        "Content-Type": "application/json",
        "X-Requested-With": "XMLHttpRequest",
      },
      ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
    }
  );
  const result = await response.json().catch(() => ({
    error: { message: "The server could not complete this request." },
  }));
  if (!response.ok)
    throw new ApiError(
      result.error?.message || "Something went wrong. Please try again.",
      response.status
    );
  return result as T;
}
export function useAuth() {
  return useQuery<Auth | null>({
    queryKey: ["auth"],
    queryFn: async () => {
      try {
        return await api<Auth>("/auth/me");
      } catch (e) {
        if (e instanceof ApiError && e.status === 401) return null;
        throw e;
      }
    },
    retry: false,
    staleTime: 60_000,
  });
}
export function useWorkspace(enabled = true) {
  return useQuery<Workspace>({
    enabled,
    queryKey: ["workspace"],
    queryFn: () => api<Workspace>("/workspace"),
    staleTime: 15_000,
    retry: 1,
  });
}
export function useActions() {
  const client = useQueryClient();
  return async (
    path: string,
    method = "POST",
    body: unknown = {},
    success?: string
  ) => {
    try {
      const result = await api(path, method, body);
      void client.invalidateQueries({ queryKey: ["workspace"] });
      if (success) toast.success(success);
      return result;
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Please try again.");
      throw e;
    }
  };
}
export const money = (n: number = 0, compact = false) =>
  compact
    ? Math.abs(n) >= 10000000
      ? `₹${(n / 10000000).toFixed(2)} Cr`
      : Math.abs(n) >= 100000
        ? `₹${(n / 100000).toFixed(2)} L`
        : `₹${n.toLocaleString("en-IN")}`
    : `₹${Number(n || 0).toLocaleString("en-IN")}`;
export const date = (
  value: string | undefined,
  options: Intl.DateTimeFormatOptions = { day: "numeric", month: "short" }
) =>
  value
    ? new Date(value).toLocaleDateString("en-IN", {
        timeZone: "Asia/Kolkata",
        ...options,
      })
    : "—";
export const initials = (name: string = "") =>
  name
    .split(" ")
    .slice(0, 2)
    .map(n => n[0])
    .join("")
    .toUpperCase();
export const label = (s: string = "") =>
  s.replaceAll("_", " ").replace(/^./, c => c.toUpperCase());
export function exportCsv(filename: string, rows: Record<string, unknown>[]) {
  if (!rows.length) {
    toast.info("There are no records to export.");
    return;
  }
  const safe = (v: unknown) => {
    let s = String(v ?? "");
    if (/^[=+\-@]/.test(s)) s = "'" + s;
    return '"' + s.replaceAll('"', '""') + '"';
  };
  const blob = new Blob(
    [
      "\uFEFF" +
        Object.keys(rows[0]).map(safe).join(",") +
        "\n" +
        rows.map(row => Object.values(row).map(safe).join(",")).join("\n"),
    ],
    { type: "text/csv;charset=utf-8" }
  );
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  a.click();
  URL.revokeObjectURL(a.href);
}
