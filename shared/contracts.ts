import { z } from "zod";

export const businessTypeSchema = z.enum([
  "hvac",
  "solar",
  "interiors",
  "plumbing_electrical",
]);
export const roleSchema = z.enum([
  "owner",
  "sales_manager",
  "sales_rep",
  "dispatcher",
]);
export const estimateStatusSchema = z.enum([
  "open",
  "following_up",
  "replied",
  "visit_booked",
  "won",
  "lost",
  "expired",
]);
export const authLoginSchema = z.object({
  email: z.string().email().max(320),
  password: z.string().min(1).max(200),
});
export const authSignupSchema = z.object({
  name: z.string().trim().min(2).max(160),
  email: z.string().email().max(320),
  password: z
    .string()
    .min(8)
    .max(200)
    .regex(/[A-Za-z]/)
    .regex(/[0-9]/),
  businessName: z.string().trim().min(2).max(180),
  type: businessTypeSchema,
});
export const resetPasswordSchema = z.object({
  token: z.string().min(20).max(200),
  password: authSignupSchema.shape.password,
});
export const switchOrganizationSchema = z.object({
  orgId: z.string().min(1).max(64),
});
export const estimateCreateSchema = z.object({
  customerName: z.string().trim().min(2).max(180),
  phone: z.string().trim().min(7).max(32),
  title: z.string().trim().min(2).max(180),
  amount: z.coerce.number().int().nonnegative().max(100000000),
  area: z.string().trim().max(120).optional(),
  jobType: z.string().trim().min(2).max(120).optional(),
});
export const estimatePatchSchema = z
  .object({
    status: estimateStatusSchema.optional(),
    amount: z.coerce.number().int().nonnegative().max(100000000).optional(),
    note: z.string().trim().max(2000).optional(),
    ownerId: z.string().max(64).optional(),
    lostReason: z.string().trim().max(120).optional(),
  })
  .strict();
export const estimateActionSchema = z.object({
  action: z.enum([
    "start_follow_up",
    "pause",
    "send_now",
    "simulate_reply",
    "book_visit",
    "copy_link",
  ]),
  body: z.string().trim().max(3000).optional(),
  startsAt: z.string().datetime().optional(),
  crewId: z.string().max(64).optional(),
});
export const messageSchema = z.object({
  body: z.string().trim().min(1).max(5000),
  internal: z.boolean().optional(),
});
export const inboxPatchSchema = z.object({
  status: z.enum(["open", "needs_human", "resolved"]).optional(),
  aiPaused: z.boolean().optional(),
  assignedUserId: z.string().max(64).optional(),
});
export const visitCreateSchema = z.object({
  estimateId: z.string().min(1).max(64),
  crewId: z.string().max(64).optional(),
  startsAt: z.string().datetime(),
  type: z.string().max(40).optional(),
});
export const visitPatchSchema = z.object({
  status: z
    .enum(["booked", "confirmed", "completed", "cancelled", "no_show"])
    .optional(),
  startsAt: z.string().datetime().optional(),
  crewId: z.string().max(64).optional(),
});
export const customerSchema = z.object({
  name: z.string().trim().min(2).max(180),
  phone: z.string().trim().min(7).max(32),
  email: z.string().email().max(320).optional(),
  area: z.string().trim().max(120).optional(),
  language: z.enum(["en", "kn", "hi"]).optional(),
});
export const customerPatchSchema = z.object({ optedOut: z.boolean() });
export const sequenceCreateSchema = z.object({
  name: z.string().trim().min(2).max(180),
  purpose: z.string().trim().min(2).max(48),
});
export const sequencePatchSchema = z.object({
  active: z.boolean().optional(),
  name: z.string().trim().min(2).max(180).optional(),
  steps: z
    .array(
      z.object({
        id: z.string().optional(),
        channel: z.enum(["whatsapp", "sms", "email", "voice"]),
        delayHours: z.number().nonnegative().max(8760),
        body: z.string().max(5000),
        bodyKn: z.string().max(5000).optional(),
        bodyHi: z.string().max(5000).optional(),
      })
    )
    .optional(),
});
export const callSimulateSchema = z.object({
  kind: z.enum(["missed", "voice"]),
  estimateId: z.string().max(64).optional(),
  scenario: z.string().max(120).optional(),
});
export const campaignCreateSchema = z.object({
  name: z.string().trim().min(2).max(180),
  audience: z.string().trim().min(2).max(120),
  sequenceId: z.string().max(64).optional(),
});
export const importSchema = z.object({
  filename: z.string().trim().min(1).max(255),
  csv: z.string().max(5_500_000),
  mapping: z.record(z.string(), z.string()).optional(),
  duplicateMode: z.enum(["skip", "update", "create"]).optional(),
  enroll: z.union([z.boolean(), z.string().trim().min(1).max(64)]).optional(),
});
export const connectorSchema = z.object({
  action: z.enum(["connect", "disconnect", "sync"]),
});
export const inviteSchema = z.object({
  name: z.string().trim().min(2).max(160),
  email: z.string().email().max(320),
  role: roleSchema,
});
export const publicAcceptSchema = z.object({
  name: z.string().trim().min(2).max(160),
  agreed: z.literal(true),
});
export const publicBodySchema = z.object({
  body: z.string().trim().min(1).max(5000),
});
export const publicBookSchema = z.object({
  startsAt: z.string().datetime(),
  crewId: z.string().max(64),
});

export type Estimate = {
  id: string;
  number: string;
  customerId: string;
  customerName: string;
  title: string;
  jobType: string;
  amount: number;
  status: z.infer<typeof estimateStatusSchema>;
  temperature: string;
  ownerId?: string;
  ownerName?: string;
  createdAt: string;
  sentAt?: string;
  lastTouchAt?: string;
  lastReplyAt?: string;
  area?: string;
  phone?: string;
  language?: string;
  items: Array<{
    description: string;
    quantity: number;
    unitPrice: number;
    total: number;
  }>;
  events: Array<{
    id: string;
    type: string;
    body?: string;
    actor: string;
    createdAt: string;
  }>;
  publicToken?: string;
  attributed?: boolean;
  attributionReason?: string;
  wonAt?: string;
  nextStep?: string;
};
export type Customer = {
  id: string;
  name: string;
  phone: string;
  email?: string;
  area?: string;
  language: string;
  source: string;
  optedOut: boolean;
  lastServiceAt?: string;
};
export type Conversation = {
  id: string;
  customerId: string;
  customerName: string;
  estimateId?: string;
  channel: string;
  status: string;
  unreadCount: number;
  lastMessage?: string;
  updatedAt: string;
  aiPaused: boolean;
  classification?: { intent: string; confidence: number };
};
export type Message = {
  id: string;
  conversationId: string;
  direction: string;
  body: string;
  author: string;
  createdAt: string;
  intent?: string;
  confidence?: number;
};
export type Visit = {
  id: string;
  estimateId: string;
  customerId: string;
  customerName: string;
  crewId?: string;
  crewName?: string;
  startsAt: string;
  endsAt: string;
  status: string;
  area?: string;
  type: string;
  bookedBy: string;
};
export type Sequence = {
  id: string;
  name: string;
  purpose: string;
  active: boolean;
  enrolled: number;
  replyRate: number;
  recovered: number;
  steps: Array<{
    id: string;
    channel: string;
    delayHours: number;
    body: string;
    bodyKn?: string;
    bodyHi?: string;
  }>;
};
export type Call = {
  id: string;
  customerName: string;
  estimateId?: string;
  kind: string;
  direction: string;
  outcome?: string;
  duration: number;
  createdAt: string;
  summary?: string;
  turns: Array<{ speaker: string; text: string }>;
};
export type Import = {
  id: string;
  filename: string;
  status: string;
  total: number;
  created: number;
  skipped: number;
  errors: number;
  createdAt: string;
};
export type Campaign = {
  id: string;
  name: string;
  audience: string;
  status: string;
  sent: number;
  replies: number;
  visits: number;
  recovered: number;
};
export type Activity = {
  id: string;
  action: string;
  detail?: string;
  createdAt: string;
  actor: string;
};
export type Notification = {
  id: string;
  title: string;
  body?: string;
  readAt?: string;
  createdAt: string;
};
export type Workspace = {
  estimates: Estimate[];
  customers: Customer[];
  conversations: Conversation[];
  messages: Message[];
  visits: Visit[];
  crew: Array<{ id: string; name: string; skills: string[] }>;
  sequences: Sequence[];
  calls: Call[];
  imports: Import[];
  campaigns: Campaign[];
  activity: Activity[];
  notifications: Notification[];
  settings: Record<string, unknown>;
  team: Array<{ id: string; name: string; email: string; role: string }>;
  connectors: Array<{ key: string; status: string; lastSyncAt?: string }>;
  metrics: Record<string, number>;
};
