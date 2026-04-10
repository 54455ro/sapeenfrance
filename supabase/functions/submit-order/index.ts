const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const SHEET_ID = "1N_mxvPJ8IhKPMYmvDCIGuHAtTxAaM1Pdpfo3_GWh3lA";

function toBase64Url(str: string): string {
  return str.replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

async function getAccessToken(serviceAccount: { client_email: string; private_key: string }) {
  const header = toBase64Url(btoa(JSON.stringify({ alg: "RS256", typ: "JWT" })));
  const now = Math.floor(Date.now() / 1000);
  const claimSet = toBase64Url(btoa(JSON.stringify({
    iss: serviceAccount.client_email,
    scope: "https://www.googleapis.com/auth/spreadsheets",
    aud: "https://oauth2.googleapis.com/token",
    exp: now + 3600,
    iat: now,
  })));

  const textToSign = `${header}.${claimSet}`;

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

  const base64Signature = toBase64Url(btoa(String.fromCharCode(...new Uint8Array(signature))));
  const jwt = `${header}.${claimSet}.${base64Signature}`;

  const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: `grant_type=urn%3Aietf%3Aparams%3Aoauth%3Agrant-type%3Ajwt-bearer&assertion=${jwt}`,
  });

  const tokenBody = await tokenRes.text();
  console.log("Token response status:", tokenRes.status, "body:", tokenBody);
  if (!tokenRes.ok) {
    throw new Error(`Token request failed: ${tokenBody}`);
  }

  const { access_token } = JSON.parse(tokenBody);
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

    const serviceAccount = {
      client_email: "service-account@automatic-gamma-492816-m5.iam.gserviceaccount.com",
      private_key: "-----BEGIN PRIVATE KEY-----\nMIIEvQIBADANBgkqhkiG9w0BAQEFAASCBKcwggSjAgEAAoIBAQCzUnpR9Iea8Cz3\nxClGnRCxgBjCjZBgQX0YFJQcZjb9xDaE36Bc5FTL+79/u3CwngF2d+9c9RZKv43n\nHiJTwk/cpX6jI5pqX/C/Vdqpbt/fg8cmPQEA/duXbUmr7jcNHuUJCod3/cLLF6IO\n3iKtdz8jZ7JncrrU1en7YjZJLgX3akojDwgInxW++U+fcPYdJ1rcRDsD4Y71dcj+\nJ+6Ce8cKQw3R0gFql0BsBQH6MCEFUXI3lCe9VvpJs3itn7dihnh3v5k5XeC3w6Az\n8K0iF9CUvvf5YIUqbvIq4WmGSSk7v7hZLmI+zEoiGn+Lu4cdCxmNZzaMwnk60DF5\ncng7m1BrAgMBAAECggEADMGTPf09IEJxkHZ90S4fH+FS4ZQcbxx5f5sHJjYHN2ob\nzrvxtmnvtksERlvZGldDF2BUwLIWkd6qg4RbQMYT1EhZh9ViiKqmf5Xl5iOi/U1s\nf0XbqmxkkJMPqJFbjS1jcY80L873amcV+iTHJrvS2/vmbwF0VOuap21HG1GQzxa8\nDtBt5LagmwF9tjraMFolaJOsZApg4DkhVfr3OkJE3VRC5SLqvcSFkRA7j02aKKYI\nb0B9qzkIH264sDvAJ2mflLFeXQ3CD4ICLLukYpTlHKRt4//g5HXT3YPlm4Hg9tiI\nIU9uX1IKFq/HhhvcklM/ubByCnCH26WF3SWa5P55wQKBgQDZfs6rOsERyTj+no/7\nm5/3Kaa680Ypn4F+lWkBMfOm1aiBF1YJDIAX7OBkm5nUH1t/F+DwsxXnKhwEiBDT\njp85BjOJk/GDaIWE7zTQACs9erM0oxkVmle6vRMSTXZ8b9HO1+RDSCJCH2zMPgkI\n4ntXvbw8eh8+MKkhjQxsAJRJOwKBgQDTEZwG2+VpPOl2B4wPvubzFpsH7tlJTC34\n9/CcarKQ6DbRLpQjYYkVFJ/puQS0AmUIP9PkW7SJKKkg9RoEDVqCMwFLlkLKL3/o\nmU73el8/cPEoBa5KwNAkdyd0zCATOQMqFx0cSVbRKxndl4hkoSWqCaVH47Yaob5t\nPLWO42wikQKBgHjb8HhSQ+tgSB2lexk0F6Y/LPmCKiEDE/CFkj4pxd2VqPdjQlnw\n6lVhOihuFwM7EZsEZ+kZezhjvAIAomkNPglwGr9+yJxfPqLqUgyrq1uUjXTYlR3e\nEJYibzCifw8TDCHG8n843GCmGc09Q8P+JtBRDQMGUco7PCD6wkZZ5Az1AoGAEW7h\n6TseXqvWSJZk/iPxZWCXm3ch4Uj2fxrTd8fkSc20QWDMgYOb0+7pKl/KwKd1+tFy\nyei9J5sBJSS5al5D/H8D+19E0vhLY0XOXOhxl4bXlEur0qbMSkbBLodxmsTZuw8/\nq0dvcUVTFJdgf5dDyiCT0zU+pEJ5vQIHqO6lztECgYEAgIItCnMOMyZjtex2jA1v\nAYAsNpZg4WeWXiXyOV67srvyBxF6WckgxIwQiZzJAp6NWqlFSfMHB2uqA9EgUjg+\ncE4ZxwWjnHcs74Yk3079Ax5A2hxJ2NOaRJxRHBK+1xpevcKUOymkCFIXmGrA+xfk\n7q5T+jxzqwnMXVsjlo9HdjE=\n-----END PRIVATE KEY-----\n",
    };
    const accessToken = await getAccessToken(serviceAccount);

    const itemsSummary = (items || [])
      .map((i: { name: string; size?: string; quantity: number; price: number }) =>
        `${i.name}${i.size ? ` (${i.size})` : ""} x${i.quantity} — ${i.price}€`
      )
      .join(" | ");

    const now = new Date().toLocaleString("fr-FR", { timeZone: "Europe/Paris" });

    const values = [[now, lastName, firstName, email, phone, address, itemsSummary, `${totalPrice}€`, `${shippingFee}€`, `${totalPrice + shippingFee}€`]];

    const appendUrl = `https://sheets.googleapis.com/v4/spreadsheets/${SHEET_ID}/values/client site:append?valueInputOption=USER_ENTERED`;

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
