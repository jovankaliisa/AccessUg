// Flutterwave checkout for school term subscriptions.
// The secret key lives in Supabase Vault and never reaches the browser.
import { createClient } from "npm:@supabase/supabase-js@2";

const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
const ORIGINS = ["https://jovankaliisa.github.io"];
const HOME = "https://jovankaliisa.github.io/AccessUg/school-dashboard.html";
const cors = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type" };
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });

async function secret(name: string): Promise<string> {
  const { data, error } = await db.rpc("flw_secret", { p_name: name });
  if (error || !data) throw new Error("Payments are not configured.");
  return data;
}

async function flw(path: string, body?: unknown) {
  const r = await fetch("https://api.flutterwave.com/v3" + path, {
    method: body ? "POST" : "GET",
    headers: { Authorization: "Bearer " + await secret("flw_secret_key"), "Content-Type": "application/json" },
    body: body ? JSON.stringify(body) : undefined,
  });
  return await r.json();
}

// Activates a term only after Flutterwave itself confirms the money.
async function verify(txRef: string) {
  const { data: p } = await db.from("flw_payments").select("*").eq("tx_ref", txRef).maybeSingle();
  if (!p) return { paid: false };
  if (p.status === "paid") return { paid: true };
  const res = await flw("/transactions/verify_by_reference?tx_ref=" + encodeURIComponent(txRef));
  const t = res?.data;
  if (res?.status !== "success" || t?.status !== "successful" || t.tx_ref !== txRef || t.currency !== "UGX" || Number(t.amount) < p.amount_ugx) return { paid: false };
  const method = t.payment_type === "card" ? "Visa / Mastercard" : "Mobile Money";
  const { data, error } = await db.rpc("flw_activate", { p_tx_ref: txRef, p_flw_id: String(t.id), p_method: method });
  if (error) throw error;
  return data;
}

async function schoolUser(req: Request) {
  const token = (req.headers.get("Authorization") || "").replace(/^Bearer\s+/i, "");
  const { data } = await db.auth.getUser(token);
  if (!data?.user) return null;
  const { data: prof } = await db.from("profiles").select("role,school_id").eq("id", data.user.id).maybeSingle();
  if (!prof?.school_id || String(prof.role).toLowerCase() !== "school") return null;
  return { user: data.user, schoolId: prof.school_id as string };
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);
  try {
    const body = await req.json().catch(() => ({}));

    const hash = req.headers.get("verif-hash");
    if (hash) {
      if (hash !== await secret("flw_webhook_hash")) return json({ error: "Bad signature" }, 401);
      const ref = body?.data?.tx_ref || body?.txRef;
      if (ref) await verify(String(ref));
      return json({ received: true });
    }

    if (body.action === "verify") return json(await verify(String(body.tx_ref || "")));

    const me = await schoolUser(req);
    if (!me) return json({ error: "Sign in as the school administrator to pay." }, 401);

    if (body.action === "check") {
      const since = new Date(Date.now() - 3 * 864e5).toISOString();
      const { data } = await db.from("flw_payments").select("tx_ref").eq("school_id", me.schoolId).eq("status", "pending").gte("created_at", since).order("created_at", { ascending: false }).limit(5);
      let paid = false;
      for (const p of data || []) if ((await verify(p.tx_ref))?.paid) paid = true;
      return json({ paid });
    }

    if (body.action !== "start") return json({ error: "Unknown action" }, 400);

    // The price is decided here, never by the browser.
    const { data: base, error: priceErr } = await db.rpc("flw_price", { sid: me.schoolId });
    if (priceErr) throw priceErr;
    const amount = body.plan === "large" ? 100000 : Number(base);
    const { data: school } = await db.from("schools").select("name,phone").eq("id", me.schoolId).maybeSingle();

    let back = HOME;
    try {
      const u = new URL(String(body.return_url));
      if (ORIGINS.includes(u.origin) || u.hostname === "localhost") back = u.origin + u.pathname;
    } catch { /* keep default */ }

    const txRef = "AG-" + crypto.randomUUID();
    const { error: insErr } = await db.from("flw_payments").insert({ tx_ref: txRef, school_id: me.schoolId, amount_ugx: amount, requested_by: me.user.id });
    if (insErr) throw insErr;

    const res = await flw("/payments", {
      tx_ref: txRef,
      amount,
      currency: "UGX",
      redirect_url: back,
      payment_options: "mobilemoneyuganda, card",
      customer: { email: me.user.email, name: school?.name || "School", phonenumber: school?.phone || "" },
      customizations: { title: "Access UG", description: "School subscription for one term" },
    });
    if (res?.status !== "success" || !res.data?.link) return json({ error: res?.message || "Flutterwave could not open checkout." }, 502);
    return json({ link: res.data.link });
  } catch (e) {
    console.error(e);
    return json({ error: "Payment service error. Please try again." }, 500);
  }
});
