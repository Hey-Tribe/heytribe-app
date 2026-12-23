// HeyTribe email through Resend (Hey Tribe v2 Final "Fresh Family Poster" templates).
// Everything here is sent from the 5-minute schedule (api/reminders.js), once each (email_log).
// The sign-up / password emails are Supabase templates (supabase/templates), built in the same v2 system.
import { EMAIL_TEMPLATES, renderTemplate } from "./_email-templates.js";

const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const para = t => esc(t).split(/\n{2,}/).map(p => `<p style="margin:0 0 12px">${p.replace(/\n/g, "<br>")}</p>`).join("");
const firstRaw = n => String(n || "").trim().split(/[\s@]/)[0];
const APP = "https://www.heytribe.app/app/";
const fmtDay = d => new Date(d).toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric", timeZone: "America/New_York" });

export function layout(title, bodyHtml, cta, opts = {}) {
  const pre = opts.preheader ? `<div style="display:none;max-height:0;overflow:hidden;opacity:0">${esc(opts.preheader)}</div>` : "";
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light"><title>${esc(title)}</title></head>
<body style="margin:0;padding:0;background:#FFFFFF;font-family:'Nunito Sans','Segoe UI',-apple-system,BlinkMacSystemFont,Roboto,Helvetica,Arial,sans-serif;color:#2F3B45">${pre}
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#FFFFFF"><tr><td align="center" style="padding:0">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px">
<tr><td style="background:#28423B;padding:28px 36px 26px"><div style="font-family:'Fredoka','Trebuchet MS','Segoe UI',Helvetica,Arial,sans-serif;font-size:20px;font-weight:700;color:#FFFFFF"><span style="color:#B08A84">&#9829;</span> Hey Tribe</div><h1 style="margin:16px 0 0;font-family:'Fredoka','Trebuchet MS','Segoe UI',Helvetica,Arial,sans-serif;font-weight:700;font-size:34px;line-height:1.12;color:#FFFFFF">${title}</h1></td></tr>
<tr><td style="background:#FFFFFF;padding:30px 36px 28px">
<div style="font-size:16px;line-height:1.65;color:#2F3B45">${bodyHtml}</div>
${cta ? `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:24px 0 4px"><tr><td style="border-radius:999px;background:#5A8272"><a href="${cta.url}" style="display:inline-block;padding:15px 28px;color:#FFFFFF;text-decoration:none;font-family:'Fredoka','Trebuchet MS','Segoe UI',Helvetica,Arial,sans-serif;font-weight:600;font-size:17px;border-radius:999px">${esc(cta.label)}</a></td></tr></table>` : ""}
${opts.after || ""}
</td></tr>
<tr><td style="background:#28423B;padding:22px 36px;font-size:13px;line-height:1.6;color:#C9D8CF">${opts.foot || "You are getting this because you use Hey Tribe."}<br>Hey Tribe, the calm family planner &middot; <a href="https://www.heytribe.app" style="color:#FFFFFF">heytribe.app</a></td></tr>
</table></td></tr></table></body></html>`;
}

export function renderUptimeAlert({ state, subject, title, lines, issueUrl }) {
  const intro = state === "down"
    ? "The uptime monitor found a problem, and a second check from the server confirmed it:"
    : "Every check passed again:";
  const checksHtml = `<ul style="margin:0;padding-left:18px">${lines.map(l => `<li style="margin:0 0 6px">${esc(l)}</li>`).join("")}</ul>`;
  const guidance = state === "down"
    ? "First checks: Vercel status, Supabase status, and the latest deploy. Rollback steps are in docs/OPERATIONS.md section 5."
    : "All monitored endpoints are answering normally again.";
  return renderTemplate("uptimeAlert", {
    uptime_subject: esc(subject),
    uptime_status_label: state === "down" ? "OUTAGE ALERT" : "RECOVERED",
    uptime_title: esc(title),
    uptime_intro: esc(intro),
    uptime_checks_html: checksHtml,
    uptime_guidance: esc(guidance),
    issue_url: esc(issueUrl),
  });
}

export function renderInboundForward({ originalSubject, from, to, date, originalBodyHtml }) {
  return renderTemplate("inboundForward", {
    original_subject: esc(originalSubject),
    from: esc(from),
    to: esc(to),
    date: esc(date),
    original_body_html: originalBodyHtml,
  });
}

// ---------- templates (also used by the preview) ----------
export const T = {
  supportReply: r => {
    const greeting = r.name ? `Hi ${firstRaw(r.name)},` : "Hi there,";
    const replyNote = r.source === "app"
      ? "You can read and answer this in HeyTribe under Family & settings -> Help and support."
      : "Just reply to this email if you have more to add.";
    return {
      subject: `Re: ${r.subject} [#${r.number}]`,
      title: `We replied to request #${r.number}`,
      html: renderTemplate("supportReply", {
        subject: esc(r.subject),
        number: esc(r.number),
        greeting: esc(greeting),
        body: para(r.body || ""),
        reply_note: esc(replyNote),
        app_url: APP,
      }),
      text: `${r.body}\n\n${r.source === "app" ? "Reply in HeyTribe under Family & settings -> Help and support." : "Reply to this email if you have more to add."}`,
    };
  },
  supportReceipt: t => {
    const greeting = `Hi${t.name ? " " + firstRaw(t.name) : ""}, thanks for writing to HeyTribe. Your request number is #${t.number}, and we usually answer within one business day.`;
    return {
      subject: `We got your message [#${t.number}]`,
      title: "Thanks, we got your message",
      html: renderTemplate("supportReceipt", {
        number: esc(t.number),
        greeting: esc(greeting),
        subject: esc(t.subject),
      }),
      text: `Thanks for writing to HeyTribe. Your request number is #${t.number}. We usually answer within one business day.`,
    };
  },
  teamAlert: t => {
    const sourceLabel = t.source === "website" ? "from the website" : t.source === "admin" ? "started by the team" : "from the app";
    return {
      subject: `New support request #${t.number}: ${t.subject}`,
      title: `New request #${t.number}`,
      html: renderTemplate("teamAlert", {
        number: esc(t.number),
        subject: esc(t.subject),
        sender_name: esc(t.name || "Unknown sender"),
        source_label: esc(sourceLabel),
        sender_email: esc(t.email || "no email provided"),
        body: para(t.body || ""),
        admin_url: "https://admin.heytribe.app/",
      }),
      text: `${t.subject}\n${t.email || ""}\n\n${t.body || ""}\n\nhttps://admin.heytribe.app/`,
    };
  },
  welcome: w => ({
    subject: `${w.tribe} is ready on HeyTribe`,
    title: "Welcome to HeyTribe",
    html: renderTemplate("welcome", {
      tribe: esc(w.tribe),
      code: esc(w.code),
      app_url: APP,
    }),
    text: `${w.tribe} is set up on HeyTribe. Your invite code is ${w.code}. Open the app: ${APP}`,
  }),
  joinRequest: j => ({
    subject: `${j.who} wants to join ${j.tribe}`,
    title: `Someone wants to join ${j.tribe}`,
    html: renderTemplate("joinRequest", {
      who: esc(j.who),
      tribe: esc(j.tribe),
      review_url: APP + "#family",
    }),
    text: `${j.who} wants to join ${j.tribe} on HeyTribe. Approve or decline in Family & settings: ${APP}#family`,
  }),
  approved: a => {
    const roleNote = a.role === "parent"
      ? "You're set up as a parent, so you can also approve new people and manage the family."
      : "Changes you make show up for everyone right away.";
    return {
      subject: `You're in: ${a.tribe} on HeyTribe`,
      title: "You're in",
      html: renderTemplate("approved", {
        tribe: esc(a.tribe),
        role_note: esc(roleNote),
        app_url: APP,
      }),
      text: `You're approved to join ${a.tribe} on HeyTribe. Open the app: ${APP}`,
    };
  },
  trialEnding: t => {
    const day = fmtDay(t.ends);
    return {
      subject: `Your HeyTribe Premium trial ends ${day}`,
      title: "Your trial ends soon",
      html: renderTemplate("trialEnding", {
        day: esc(day),
        tribe: esc(t.tribe),
        billing_url: APP + "#family",
      }),
      text: `${t.tribe}'s Premium trial ends on ${day}. Keep it for $4.99 a month in Family & settings, or stay on Free.`,
    };
  },
  premiumStarted: b => {
    const nextPaymentNote = `It's $4.99 a month${b.period_end ? `, and your next payment is on ${fmtDay(b.period_end)}` : ""}. Stripe emails your receipt. You can change or cancel anytime under Family & settings -> Manage billing.`;
    return {
      subject: "Welcome to HeyTribe Premium",
      title: "Thanks for going Premium",
      html: renderTemplate("premiumStarted", {
        tribe: esc(b.tribe),
        next_payment_note: esc(nextPaymentNote),
        app_url: APP,
      }),
      text: `${b.tribe} is on HeyTribe Premium. $4.99 a month. Manage billing in Family & settings.`,
    };
  },
  paymentProblem: b => ({
    subject: "Action needed: your HeyTribe payment didn't go through",
    title: "Your payment didn't go through",
    html: renderTemplate("paymentProblem", {
      tribe: esc(b.tribe),
      billing_url: APP + "#family",
    }),
    text: `We couldn't charge your card for ${b.tribe}'s HeyTribe Premium. Update it in Family & settings -> Manage billing.`,
  }),
  premiumCanceled: b => ({
    subject: "Your HeyTribe Premium has ended",
    title: "Premium has ended",
    html: renderTemplate("premiumCanceled", {
      tribe: esc(b.tribe),
      billing_url: APP + "#family",
    }),
    text: `${b.tribe} is back on HeyTribe Free. You keep everything. Restart Premium anytime in Family & settings.`,
  }),
  deletion: d => {
    const subject = d.kind === "family"
      ? `${d.tribe || "Your family"} was deleted from HeyTribe`
      : "Your HeyTribe account is being deleted";
    const title = d.kind === "family" ? "Your family was deleted" : "Your account is being deleted";
    const body = d.kind === "family"
      ? `${d.tribe || "Your family"} was deleted. Everyone lost access right away, and its information will be erased within 30 days.`
      : "We got your request. You've been signed out, and your account and information will be erased within 30 days.";
    return {
      subject,
      title,
      html: renderTemplate("deletion", {
        deletion_subject: esc(subject),
        deletion_title: esc(title),
        deletion_body: esc(body),
      }),
      text: d.kind === "family"
        ? "Your family was deleted from HeyTribe. Information is erased within 30 days. Reply if this wasn't you."
        : "Your HeyTribe account is being deleted within 30 days. Reply if this wasn't you.",
    };
  },
};

// Supabase Auth templates (Go template variables are filled in by Supabase).
export const AUTH = {
  confirm: () => ({ subject: "Confirm your HeyTribe email", html: EMAIL_TEMPLATES.authConfirm }),
  magic: () => ({ subject: "Your HeyTribe login link", html: EMAIL_TEMPLATES.authMagic }),
  reset: () => ({ subject: "Reset your HeyTribe password", html: EMAIL_TEMPLATES.authReset }),
  invite: () => ({ subject: "You're invited to HeyTribe", html: EMAIL_TEMPLATES.authInvite }),
  change: () => ({ subject: "Confirm your new HeyTribe email", html: EMAIL_TEMPLATES.authChange }),
  reauth: () => ({ subject: "{{ .Token }} is your HeyTribe verification code", html: EMAIL_TEMPLATES.authReauth }),
};

export async function send({ to, subject, html, text, replyTo }) {
  const key = process.env.RESEND_API_KEY;
  if (!key) throw new Error("email not set up");
  const r = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { authorization: `Bearer ${key}`, "content-type": "application/json" },
    body: JSON.stringify({ from: process.env.EMAIL_FROM || "HeyTribe <hello@heytribe.app>", to: Array.isArray(to) ? to : [to], subject, html, text, ...(replyTo ? { reply_to: replyTo } : {}) })
  });
  if (!r.ok) throw new Error("resend " + r.status + " " + (await r.text()).slice(0, 200));
  return r.json();
}

export async function sendQueued(rpc, secret) {
  if (!process.env.RESEND_API_KEY) return { emails: 0, skipped: "not set up" };
  const feed = await rpc("email_feed", { p_secret: secret });
  // addresses that must not get email (Apple relay addresses whose forwarding was turned off)
  let stops = new Set();
  try { stops = new Set((await rpc("email_stops_list", { p_secret: secret })) || []); } catch (e) {}
  const allowed = a => a && !stops.has(String(a).toLowerCase());
  const team = feed.team || [], reply = team[0], done = []; let count = 0;
  const go = async (key, to, mail, replyTo = reply) => {
    const list = (Array.isArray(to) ? to : [to]).filter(allowed);
    if (!list.length) { done.push(key); return; }
    try { await send({ to: list, subject: mail.subject, html: mail.html, text: mail.text, replyTo }); done.push(key); count++; }
    catch (e) { console.error("email", key, e.message); }
  };
  for (const r of feed.replies || []) await go(r.key, r.to, T.supportReply(r), r.source === "app" ? undefined : reply);
  for (const t of feed.new_tickets || []) {
    if (t.source === "website" && allowed(t.email)) { try { await send({ to: [t.email], replyTo: reply, ...T.supportReceipt(t) }); } catch (e) { console.error("receipt", e.message); } }
    await go(t.key, team, T.teamAlert(t), t.email || undefined);
  }
  for (const w of feed.welcomes || []) await go(w.key, w.to, T.welcome(w));
  for (const j of feed.join_requests || []) await go(j.key, j.to, T.joinRequest(j));
  for (const a of feed.approvals || []) await go(a.key, a.to, T.approved(a));
  for (const t of feed.trials || []) await go(t.key, t.to, T.trialEnding(t));
  for (const b of feed.billing || []) await go(b.key, b.to, b.kind === "active" ? T.premiumStarted(b) : b.kind === "past_due" ? T.paymentProblem(b) : T.premiumCanceled(b));
  for (const d of feed.deletions || []) await go(d.key, d.to, T.deletion(d));
  if (done.length) await rpc("email_done", { p_secret: secret, p_keys: done });
  return { emails: count };
}
