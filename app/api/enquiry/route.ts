/* Passes a website enquiry to the Satsuma Studio Hub, which records it as a new lead.
   The Hub only accepts requests from a server, so the form posts here and this forwards it.
   Settings (server only, see .env.example): ENQUIRY_HUB_URL and ENQUIRY_FORM_ID.
   Answers 503 until both are set: the form then falls back to a prepared email. */
const FIELDS = ["request_id", "name", "email", "company", "message", "website"] as const;
const LIMIT = 16000; // the Hub's own limit, in characters

const MIN_MS = 3000; // nobody completes the form faster than this

/* Cloudflare Turnstile. Off until TURNSTILE_SECRET_KEY is set; once on, a post without a valid token is refused. */
async function isPerson(token: string) {
  const secret = process.env.TURNSTILE_SECRET_KEY;
  if (!secret) return true;
  if (!token || token.length > 2048) return false;
  try {
    const res = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
      method: "POST",
      body: new URLSearchParams({ secret, response: token }),
      signal: AbortSignal.timeout(8000),
    });
    return (await res.json()).success === true;
  } catch (err) {
    console.error("Turnstile could not be reached:", (err as Error).name);
    return false;
  }
}

const fail = (error: string, status: number) => Response.json({ error }, { status });

export async function POST(request: Request) {
  const hub = process.env.ENQUIRY_HUB_URL?.replace(/\/+$/, ""), form = process.env.ENQUIRY_FORM_ID;
  if (!hub || !form) return fail("The enquiry form is not connected.", 503);
  // Only this website's own pages may post
  if (request.headers.get("sec-fetch-site") === "cross-site") return fail("Not allowed.", 403);

  let input: Record<string, unknown>;
  try {
    const raw = await request.text();
    if (raw.length > LIMIT) return fail("Your enquiry is too long.", 413);
    input = JSON.parse(raw);
    if (!input || typeof input !== "object") throw new Error();
  } catch {
    return fail("We could not read your enquiry.", 400);
  }

  // Bots: the hidden field is thrown away quietly, as if sent. The rest get a message, in case it is a person
  if (input.website) return Response.json({ ok: true });
  if (!(Number(input.elapsed) >= MIN_MS)) return Response.json({ error: "That was sent too quickly. Please wait a moment and send it again.", retry: true }, { status: 400 });
  if (!(await isPerson(String(input.token ?? "")))) return fail("We could not confirm that you are a person.", 403);

  const body = { form_id: form, ...Object.fromEntries(FIELDS.map((k) => [k, String(input[k] ?? "")])) };
  try {
    const res = await fetch(`${hub}/api/enquiry`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      redirect: "error", // a redirect means a wrong address or a sign-in page, never a saved enquiry
      signal: AbortSignal.timeout(12000),
    });
    const data = await res.json().catch(() => null);
    if (res.ok && data?.ok === true) return Response.json({ ok: true });
    console.error("Enquiry refused by the Hub:", res.status);
    if (res.status === 429) return fail("We have received several enquiries in the last hour and cannot take another by form just now.", 429);
  } catch (err) {
    console.error("Enquiry could not reach the Hub:", (err as Error).name);
  }
  return fail("We could not send your enquiry.", 502);
}
