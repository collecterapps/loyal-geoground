import { createServerFn } from "@tanstack/react-start";
import { COPYRIGHT_LINE, DEVELOPER_LINE } from "@/lib/brand";

const GATEWAY_URL = "https://connector-gateway.lovable.dev/resend";
const INBOX = "yemenatye@gmail.com";
export const FROM = "Loyal GeoGround <onboarding@resend.dev>";

type Input = { name: string; email: string; subject?: string | undefined; message: string };

function esc(s: string) {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

export async function sendEmail(payload: Record<string, unknown>) {
  const lovableKey = process.env["LOVABLE_API_KEY"];
  const resendKey = process.env["RESEND_API_KEY"];
  if (!resendKey) throw new Error("email service is not configured");
  // A raw Resend key (re_...) talks to Resend directly; a connector key goes via the gateway.
  const direct = resendKey.startsWith("re_") || !lovableKey;
  const res = await fetch(direct ? "https://api.resend.com/emails" : `${GATEWAY_URL}/emails`, {
    method: "POST",
    headers: direct
      ? { "Content-Type": "application/json", Authorization: `Bearer ${resendKey}` }
      : {
          "Content-Type": "application/json",
          Authorization: `Bearer ${lovableKey}`,
          "X-Connection-Api-Key": resendKey,
        },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const body = await res.text();
    console.error(`Resend request failed [${res.status}]: ${body}`);
    throw new Error(`Resend request failed [${res.status}]: ${body.slice(0, 300)}`);
  }
  return (await res.json()) as { id?: string };
}

/**
 * Delivers a contact-form submission to the platform inbox and sends the
 * sender an automatic acknowledgement. Never throws to the caller: the form
 * submission is already persisted, so email failure is reported, not fatal.
 */
export const sendContactEmail = createServerFn({ method: "POST" })
  .inputValidator((data: Input) => {
    const name = String(data?.name ?? "").trim().slice(0, 120);
    const email = String(data?.email ?? "").trim().slice(0, 160);
    const subject = String(data?.subject ?? "").trim().slice(0, 160);
    const message = String(data?.message ?? "").trim().slice(0, 5000);
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error("invalid email");
    if (message.length < 10) throw new Error("message too short");
    if (!name) throw new Error("name required");
    return { name, email, subject, message };
  })
  .handler(async ({ data }) => {
    const subject = data.subject || "رسالة جديدة من نموذج تواصل معنا";
    const body = `
      <div dir="rtl" style="font-family:Arial,sans-serif;color:#0F2942">
        <h2 style="color:#0369A1;margin:0 0 12px">رسالة جديدة — Loyal GeoGround</h2>
        <p><strong>الاسم:</strong> ${esc(data.name)}</p>
        <p><strong>البريد:</strong> ${esc(data.email)}</p>
        <p><strong>الموضوع:</strong> ${esc(subject)}</p>
        <hr style="border:none;border-top:1px solid #E0F2FE" />
        <p style="white-space:pre-wrap">${esc(data.message)}</p>
        <p dir="ltr" style="font-size:12px;color:#64748b">${COPYRIGHT_LINE}<br />${DEVELOPER_LINE}</p>
      </div>`;

    const errors: string[] = [];
    try {
      await sendEmail({ from: FROM, to: [INBOX], reply_to: data.email, subject: `[تواصل معنا] ${subject}`, html: body });
    } catch (e) {
      errors.push((e as Error).message);
    }
    try {
      await sendEmail({
        from: FROM,
        to: [data.email],
        reply_to: INBOX,
        subject: "تم استلام رسالتك — Loyal GeoGround",
        html: `
          <div dir="rtl" style="font-family:Arial,sans-serif;color:#0F2942">
            <h2 style="color:#0369A1;margin:0 0 12px">شكراً لتواصلك مع Loyal GeoGround</h2>
            <p>مرحباً ${esc(data.name)}، وصلتنا رسالتك وسيتم الرد عليك على هذا البريد في أقرب وقت.</p>
            <blockquote style="border-right:3px solid #0EA5E9;padding:0 12px;margin:12px 0;white-space:pre-wrap">${esc(
              data.message,
            )}</blockquote>
            <p dir="ltr" style="font-size:12px;color:#64748b">${COPYRIGHT_LINE}<br />${DEVELOPER_LINE}</p>
          </div>`,
      });
    } catch (e) {
      errors.push((e as Error).message);
    }

    return { delivered: errors.length === 0, errors };
  });
