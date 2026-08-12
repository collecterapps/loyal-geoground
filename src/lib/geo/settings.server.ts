/**
 * Sentinel Hub credential resolution + validation.
 * Keys may come from project secrets (env) or from the admin-managed
 * `app_settings` row so an administrator can rotate them from the dashboard.
 */

export type SentinelCreds = { clientId: string; clientSecret: string; origin: "env" | "database" };

export type SentinelStatus = {
  configured: boolean;
  valid: boolean;
  origin: "env" | "database" | "none";
  clientIdMasked: string | null;
  message: string;
  messageAr: string;
  httpStatus?: number | undefined;
  checkedAt: string;
};

let credCache: { value: SentinelCreds | null; at: number } | null = null;
const CRED_TTL = 60_000;

export async function resolveSentinelCreds(force = false): Promise<SentinelCreds | null> {
  if (!force && credCache && Date.now() - credCache.at < CRED_TTL) return credCache.value;

  const envId = process.env["SENTINEL_HUB_CLIENT_ID"];
  const envSecret = process.env["SENTINEL_HUB_CLIENT_SECRET"];

  let value: SentinelCreds | null = null;
  try {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data } = await supabaseAdmin
      .from("app_settings")
      .select("sentinel_client_id, sentinel_client_secret")
      .eq("id", true)
      .maybeSingle();
    if (data?.sentinel_client_id && data.sentinel_client_secret) {
      value = { clientId: data.sentinel_client_id, clientSecret: data.sentinel_client_secret, origin: "database" };
    }
  } catch {
    /* database settings are optional */
  }

  if (!value && envId && envSecret) value = { clientId: envId, clientSecret: envSecret, origin: "env" };

  credCache = { value, at: Date.now() };
  return value;
}

export const SENTINEL_HOSTS = [
  { name: "Copernicus Data Space (CDSE)", token: "https://identity.dataspace.copernicus.eu/auth/realms/CDSE/protocol/openid-connect/token", api: "https://sh.dataspace.copernicus.eu" },
  { name: "Sentinel Hub (services)", token: "https://services.sentinel-hub.com/oauth/token", api: "https://services.sentinel-hub.com" },
] as const;

export async function requestSentinelToken(creds: SentinelCreds): Promise<{ token: string; api: string; host: string } | { error: string; status?: number | undefined }> {
  let lastError = "no token endpoint reachable";
  let lastStatus: number | undefined;
  for (const host of SENTINEL_HOSTS) {
    try {
      const res = await fetch(host.token, {
        method: "POST",
        headers: { "content-type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({
          grant_type: "client_credentials",
          client_id: creds.clientId,
          client_secret: creds.clientSecret,
        }),
      });
      const text = await res.text();
      if (res.ok) {
        const token = (JSON.parse(text) as { access_token?: string }).access_token;
        if (token) return { token, api: host.api, host: host.name };
        lastError = `${host.name}: token missing in response`;
        continue;
      }
      lastStatus = res.status;
      lastError = `${host.name}: HTTP ${res.status} ${text.slice(0, 140)}`;
    } catch (e) {
      lastError = `${host.name}: ${(e as Error).message.slice(0, 120)}`;
    }
  }
  return { error: lastError, status: lastStatus };
}

export async function verifySentinelKeys(): Promise<SentinelStatus> {
  const checkedAt = new Date().toISOString();
  const creds = await resolveSentinelCreds(true);
  if (!creds) {
    return {
      configured: false,
      valid: false,
      origin: "none",
      clientIdMasked: null,
      message: "Sentinel Hub credentials are not configured.",
      messageAr: "لم يتم إعداد مفاتيح Sentinel Hub بعد. أضف Client ID و Client Secret لتفعيل مرئيات Sentinel-2.",
      checkedAt,
    };
  }
  const masked = creds.clientId.slice(0, 6) + "••••" + creds.clientId.slice(-4);
  const res = await requestSentinelToken(creds);
  if ("token" in res) {
    return {
      configured: true,
      valid: true,
      origin: creds.origin,
      clientIdMasked: masked,
      message: `Credentials valid — authenticated against ${res.host}.`,
      messageAr: `المفاتيح صالحة — تم التحقق بنجاح عبر ${res.host}.`,
      checkedAt,
    };
  }
  const expired = res.status === 401 || /invalid_client/i.test(res.error);
  return {
    configured: true,
    valid: false,
    origin: creds.origin,
    clientIdMasked: masked,
    httpStatus: res.status,
    message: res.error.slice(0, 220),
    messageAr: expired
      ? "المفاتيح غير صالحة أو منتهية الصلاحية (401 invalid_client). أنشئ مفاتيح جديدة من حساب Copernicus / Sentinel Hub ثم احفظها هنا."
      : `تعذّر التحقق من المفاتيح: ${res.error.slice(0, 180)}`,
    checkedAt,
  };
}
