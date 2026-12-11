import "jsr:@supabase/functions-js/edge-runtime.d.ts";

const allowedOrigin = (origin: string) => {
  try {
    const url = new URL(origin);
    return url.protocol === "https:" &&
      (url.hostname === "hrmnx.site" || url.hostname.endsWith(".hrmnx.site"));
  } catch {
    return false;
  }
};

const recentRequests = new Map<string, number[]>();
const WINDOW_MS = 10 * 60 * 1000;
const MAX_REQUESTS = 20;

function corsHeaders(origin: string) {
  return {
    "Access-Control-Allow-Origin": origin,
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Vary": "Origin",
  };
}

Deno.serve(async (req: Request) => {
  const origin = req.headers.get("origin") ?? "";
  if (!allowedOrigin(origin)) return new Response("Origin not allowed", { status: 403 });
  const cors = corsHeaders(origin);
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return new Response("Method not allowed", { status: 405, headers: cors });

  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
  const now = Date.now();
  const recent = (recentRequests.get(ip) || []).filter(time => now - time < WINDOW_MS);
  if (recent.length >= MAX_REQUESTS) {
    return new Response(JSON.stringify({ error: "Too many speech sessions. Please wait a few minutes." }), {
      status: 429, headers: { ...cors, "Content-Type": "application/json", "Cache-Control": "no-store" },
    });
  }
  recent.push(now);
  recentRequests.set(ip, recent);

  const key = Deno.env.get("AZURE_SPEECH_KEY");
  const region = Deno.env.get("AZURE_SPEECH_REGION");
  if (!key || !region || !/^[a-z0-9-]+$/i.test(region)) {
    return new Response(JSON.stringify({ error: "Azure Speech is not configured yet. Add AZURE_SPEECH_KEY and AZURE_SPEECH_REGION to the Supabase Edge Function secrets." }), {
      status: 503, headers: { ...cors, "Content-Type": "application/json", "Cache-Control": "no-store" },
    });
  }

  try {
    const azureResponse = await fetch(`https://${region}.api.cognitive.microsoft.com/sts/v1.0/issueToken`, {
      method: "POST",
      headers: { "Ocp-Apim-Subscription-Key": key, "Content-Length": "0" },
    });
    if (!azureResponse.ok) {
      return new Response(JSON.stringify({ error: "Azure could not issue a speech token. Check the Speech resource region and key." }), {
        status: 502, headers: { ...cors, "Content-Type": "application/json", "Cache-Control": "no-store" },
      });
    }
    const token = await azureResponse.text();
    return new Response(JSON.stringify({ token, region }), {
      status: 200, headers: { ...cors, "Content-Type": "application/json", "Cache-Control": "no-store" },
    });
  } catch {
    return new Response(JSON.stringify({ error: "Could not connect to Azure Speech." }), {
      status: 502, headers: { ...cors, "Content-Type": "application/json", "Cache-Control": "no-store" },
    });
  }
});