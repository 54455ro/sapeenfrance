const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const SHEET_ID = "1N_mxvPJ8IhKPMYmvDCIGuHAtTxAaM1Pdpfo3_GWh3lA";
const DEFAULT_SHEET_NAME = "Feuille 1";
const DEFAULT_SERVICE_ACCOUNT_EMAIL = "service-account@automatic-gamma-492816-m5.iam.gserviceaccount.com";

type ServiceAccount = {
  client_email: string;
  private_key: string;
};

type OrderItem = {
  name: string;
  size?: string;
  quantity: number;
  price: number;
};

type SheetMetadataResult =
  | {
      ok: true;
      spreadsheetTitle: string | null;
      sheetTitles: string[];
    }
  | {
      ok: false;
      status: number;
      body: string;
    };

function toBase64Url(str: string): string {
  return str.replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

function normalizePrivateKey(privateKey: string) {
  return privateKey.replace(/\\n/g, "\n");
}

function getServiceAccount(): ServiceAccount {
  const rawServiceAccount = Deno.env.get("GOOGLE_SERVICE_ACCOUNT_JSON");

  if (!rawServiceAccount) {
    throw new Error("GOOGLE_SERVICE_ACCOUNT_JSON secret is not configured. Please add the full JSON content of your Google service account key file.");
  }

  // Debug: log first 30 chars to verify format
  console.log("GOOGLE_SERVICE_ACCOUNT_JSON starts with:", rawServiceAccount.substring(0, 30));

  let parsed: Partial<ServiceAccount>;
  try {
    parsed = JSON.parse(rawServiceAccount);
  } catch (error) {
    throw new Error(`GOOGLE_SERVICE_ACCOUNT_JSON is not valid JSON. It must contain the full content of the .json key file (starting with {"type":"service_account",...}). Got: "${rawServiceAccount.substring(0, 20)}..."`);
  }

  if (!parsed.client_email || !parsed.private_key) {
    throw new Error("GOOGLE_SERVICE_ACCOUNT_JSON is missing client_email or private_key fields.");
  }

  return {
    client_email: parsed.client_email,
    private_key: normalizePrivateKey(parsed.private_key),
  };
}

function buildSheetRange(sheetName: string) {
  const escapedSheetName = sheetName.replace(/'/g, "''");
  return `'${escapedSheetName}'!A:J`;
}

async function getAccessToken(serviceAccount: ServiceAccount) {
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
  if (!tokenRes.ok) {
    console.error("Google token request failed:", { status: tokenRes.status, body: tokenBody });
    throw new Error(`Token request failed: ${tokenBody}`);
  }

  const { access_token } = JSON.parse(tokenBody);
  return access_token as string;
}

async function getSheetMetadata(accessToken: string): Promise<SheetMetadataResult> {
  const metadataUrl = `https://sheets.googleapis.com/v4/spreadsheets/${SHEET_ID}?fields=properties.title,sheets.properties.title`;
  const metadataRes = await fetch(metadataUrl, {
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
  });

  const metadataBody = await metadataRes.text();

  if (!metadataRes.ok) {
    return {
      ok: false,
      status: metadataRes.status,
      body: metadataBody,
    };
  }

  const metadata = JSON.parse(metadataBody) as {
    properties?: { title?: string };
    sheets?: Array<{ properties?: { title?: string } }>;
  };

  return {
    ok: true,
    spreadsheetTitle: metadata.properties?.title ?? null,
    sheetTitles: (metadata.sheets ?? [])
      .map((sheet) => sheet.properties?.title)
      .filter((title): title is string => Boolean(title)),
  };
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const { firstName, lastName, email, phone, address, items, totalPrice, shippingFee } = await req.json();

    if (!firstName || !lastName || !email || !phone || !address) {
      return jsonResponse({ success: false, code: "MISSING_FIELDS", message: "Champs obligatoires manquants." }, 400);
    }

    const serviceAccount = getServiceAccount();
    const accessToken = await getAccessToken(serviceAccount);
    const sheetName = Deno.env.get("GOOGLE_SHEET_NAME")?.trim() || DEFAULT_SHEET_NAME;
    const metadata = await getSheetMetadata(accessToken);

    if (!metadata.ok) {
      console.error("Sheets metadata request failed:", metadata);

      if (metadata.status === 403) {
        return jsonResponse({
          success: false,
          code: "SHEET_PERMISSION_DENIED",
          message: `Le compte de service ${serviceAccount.client_email} n'a pas accès au Google Sheet. Vérifie le partage en mode Éditeur.`,
        });
      }

      return jsonResponse({
        success: false,
        code: "SHEET_METADATA_FAILED",
        message: "Impossible de vérifier l'accès au Google Sheet pour le moment.",
      });
    }

    if (!metadata.sheetTitles.includes(sheetName)) {
      console.error("Configured sheet tab not found:", { sheetName, availableSheets: metadata.sheetTitles });
      return jsonResponse({
        success: false,
        code: "SHEET_TAB_NOT_FOUND",
        message: `L'onglet \"${sheetName}\" est introuvable dans le Google Sheet.`,
        availableSheets: metadata.sheetTitles,
      });
    }

    const itemsSummary = (items || [])
      .map((i: OrderItem) =>
        `${i.name}${i.size ? ` (${i.size})` : ""} x${i.quantity} — ${i.price}€`
      )
      .join(" | ");

    const now = new Date().toLocaleString("fr-FR", { timeZone: "Europe/Paris" });
    const normalizedTotalPrice = typeof totalPrice === "number" ? totalPrice : Number(totalPrice ?? 0);
    const normalizedShippingFee = typeof shippingFee === "number" ? shippingFee : Number(shippingFee ?? 0);

    const values = [[
      now,
      lastName,
      firstName,
      email,
      phone,
      address,
      itemsSummary,
      `${normalizedTotalPrice}€`,
      `${normalizedShippingFee}€`,
      `${normalizedTotalPrice + normalizedShippingFee}€`,
    ]];

    const range = buildSheetRange(sheetName);
    const appendUrl = `https://sheets.googleapis.com/v4/spreadsheets/${SHEET_ID}/values/${encodeURIComponent(range)}:append?valueInputOption=USER_ENTERED&insertDataOption=INSERT_ROWS`;

    const res = await fetch(appendUrl, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ values }),
    });

    const appendBody = await res.text();
    if (!res.ok) {
      console.error("Sheets append failed:", { status: res.status, body: appendBody, range });

      if (res.status === 403) {
        return jsonResponse({
          success: false,
          code: "SHEET_APPEND_DENIED",
          message: `L'accès au Google Sheet fonctionne, mais l'écriture dans l'onglet \"${sheetName}\" a été refusée. Vérifie si l'onglet ou certaines colonnes sont protégés.`,
          availableSheets: metadata.sheetTitles,
        });
      }

      return jsonResponse({
        success: false,
        code: "SHEET_APPEND_FAILED",
        message: "Impossible d'enregistrer la commande dans le Google Sheet pour le moment.",
      });
    }

    return jsonResponse({ success: true });
  } catch (error) {
    console.error("submit-order error:", error);
    const msg = error instanceof Error ? error.message : "Unknown error";
    return jsonResponse({
      success: false,
      code: "SERVICE_FAILED",
      message: "Impossible d'envoyer la commande pour le moment.",
      error: msg,
    });
  }
});
