const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const SHEET_ID = "1N_mxvPJ8IhKPMYmvDCIGuHAtTxAaM1Pdpfo3_GWh3lA";

async function getAccessToken(serviceAccount: { client_email: string; private_key: string }) {
  const header = btoa(JSON.stringify({ alg: "RS256", typ: "JWT" }));
  const now = Math.floor(Date.now() / 1000);
  const claimSet = btoa(JSON.stringify({
    iss: serviceAccount.client_email,
    scope: "https://www.googleapis.com/auth/spreadsheets",
    aud: "https://oauth2.googleapis.com/token",
    exp: now + 3600,
    iat: now,
  }));

  const textToSign = `${header}.${claimSet}`;

  // Import RSA private key
  const pemContents = serviceAccount.private_key
    .replace(/-----BEGIN PRIVATE KEY-----/, "")
    .replace(/-----END PRIVATE KEY-----/, "")
    .replace(/\n/g, "");
  const binaryKey = Uint8Array.from(atob(pemContents), (c) => c.charCodeAt(0));

  const cryptoKey = await crypto.subtle.importKey(
    "pkcs8",
    binaryKey,
    { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" },
    false,
    ["sign"]
  );

  const signature = await crypto.subtle.sign(
    "RSASSA-PKCS1-v1_5",
    cryptoKey,
    new TextEncoder().encode(textToSign)
  );

  const base64Signature = btoa(String.fromCharCode(...new Uint8Array(signature)));
  // URL-safe base64
  const jwt = `${header}.${claimSet}.${base64Signature}`
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");

  const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: `grant_type=urn%3Aietf%3Aparams%3Aoauth%3Agrant-type%3Ajwt-bearer&assertion=${jwt}`,
  });

  if (!tokenRes.ok) {
    const err = await tokenRes.text();
    throw new Error(`Token request failed: ${err}`);
  }

  const { access_token } = await tokenRes.json();
  return access_token as string;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const { firstName, lastName, email, phone, address, items, totalPrice, shippingFee } = await req.json();

    if (!firstName || !lastName || !email || !phone || !address) {
      return new Response(JSON.stringify({ error: "Missing fields" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const privateKey = Deno.env.get("GOOGLE_PRIVATE_KEY");
    if (!privateKey) throw new Error("GOOGLE_PRIVATE_KEY not set");

    const serviceAccount = {
      client_email: "service-account@automatic-gamma-492816-m5.iam.gserviceaccount.com",
      private_key: privateKey,
    };
    const accessToken = await getAccessToken(serviceAccount);

    const itemsSummary = (items || [])
      .map((i: { name: string; size?: string; quantity: number; price: number }) =>
        `${i.name}${i.size ? ` (${i.size})` : ""} x${i.quantity} — ${i.price}€`
      )
      .join(" | ");

    const now = new Date().toLocaleString("fr-FR", { timeZone: "Europe/Paris" });

    const values = [[now, lastName, firstName, email, phone, address, itemsSummary, `${totalPrice}€`, `${shippingFee}€`, `${totalPrice + shippingFee}€`]];

    const appendUrl = `https://sheets.googleapis.com/v4/spreadsheets/${SHEET_ID}/values/A:J:append?valueInputOption=USER_ENTERED`;

    const res = await fetch(appendUrl, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ values }),
    });

    if (!res.ok) {
      const err = await res.text();
      throw new Error(`Sheets API error [${res.status}]: ${err}`);
    }

    return new Response(JSON.stringify({ success: true }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (error) {
    console.error("submit-order error:", error);
    const msg = error instanceof Error ? error.message : "Unknown error";
    return new Response(JSON.stringify({ error: msg }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
