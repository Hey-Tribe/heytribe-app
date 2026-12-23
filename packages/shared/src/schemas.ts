// Zod schemas shared by the web server, the web app and the phone app. Every API route parses its input
// with one of these and answers 400 with the first problem when the input doesn't fit.
import { z } from "zod";

export const familyCode = z.string().transform(s => s.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 12)).refine(s => s.length >= 4, "Pick a family");
const lang = z.enum(["en", "es"]).optional().catch(undefined);

export const AppVersionQuery = z.object({ platform: z.enum(["ios", "android"]).catch("ios") });
export const AppleVerifyBody = z.object({ jws: z.string().min(20).max(20000), code: familyCode });
export const AppleNotificationBody = z.object({ signedPayload: z.string().min(20).max(50000) });
export const AppleSigninBody = z.union([
  z.object({ code: z.string().min(1).max(500) }),
  z.object({ payload: z.string().min(20).max(50000) })
]);
export const BillingBody = z.object({
  action: z.enum(["checkout", "portal"]),
  code: familyCode,
  lang,
  plan: z.enum(["month", "year"]).optional().catch("month")
});
export const CalendarQuery = z.object({ t: z.string().regex(/^[a-zA-Z0-9]{1,80}$/, "Missing link") });
const clip = (n: number) => z.string().trim().max(n).optional().nullable().transform(v => v || null);
export const FormBody = z.object({
  "form-name": z.enum(["contact", "waitlist"]),
  email: z.string().trim().max(200).email("Check your email"),
  name: clip(120),
  phone: clip(40),
  topic: clip(80),
  message: clip(5000),
  "bot-field": z.string().optional()
});
export const HeyTribeBody = z.object({
  text: z.string().trim().min(1, "Empty note").max(600),
  ctx: z.object({
    code: familyCode,
    dow: z.string().max(12).optional().default(""),
    today: z.string().max(10).optional().default(""),
    time: z.string().max(5).optional().default(""),
    me: z.string().max(30).optional().default(""),
    members: z.array(z.object({ id: z.string().max(60), name: z.string().max(30) })).max(20).optional().default([]),
    lists: z.array(z.string().max(30)).max(12).optional().default([])
  })
});
export const PushTestBody = z.object({ endpoint: z.string().min(8).max(2000) });
export const UptimeAlertBody = z.object({ state: z.enum(["up", "down"]).catch("down") });
export const CronHeaders = z.object({ authorization: z.string().regex(/^Bearer .{16,}$/) });
export const StripeEvent = z.object({
  id: z.string(),
  type: z.string(),
  created: z.number().optional(),
  data: z.object({ object: z.record(z.any()) })
});
export const ResendInbound = z.object({ type: z.string(), data: z.record(z.any()) });

// What the phone app and web app send when they create or join a family (same rules as the database).
export const FamilyName = z.string().trim().min(1, "Name your family").max(60);
export const MemberName = z.string().trim().min(1, "Add your name").max(20);
export const NewFamily = z.object({ name: FamilyName, you: MemberName });
export const TicketInput = z.object({
  subject: z.string().trim().max(140).optional().default(""),
  body: z.string().trim().min(1, "Write a message").max(5000),
  category: z.enum(["question", "bug", "billing", "account", "idea", "other"]).catch("question")
});
export type NewFamilyInput = z.infer<typeof NewFamily>;
export type TicketInputT = z.infer<typeof TicketInput>;

// Google Play: the Android app posts the purchase token after a purchase or restore.
export const GoogleVerifyBody = z.object({ token: z.string().min(20).max(4000), code: familyCode });
// Google Play real-time notifications arrive as a Pub/Sub push: message.data is base64 JSON.
export const PubSubPush = z.object({ message: z.object({ data: z.string().max(20000) }).passthrough() }).passthrough();
