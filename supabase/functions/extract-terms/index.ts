// Reads a contract text and returns its key terms as JSON.
//
// DEMO MODE (the default): only knows the three sample contracts and returns
//   the answers prepared in the database. No AI is called and no key is needed.
// LIVE MODE: only when the secret AI_LIVE_MODE is "true" AND the caller is the
//   signed-in owner. Everyone else still gets demo mode.
//
// For the owner, the result is saved as a suggestion that waits for approval.
import { createClient } from "@supabase/supabase-js";
import { readWithAI } from "./ai.ts";

const MAX_LENGTH = 100_000; // characters, about 40 pages
const headers = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
};
const reply = (status: number, body: unknown) => Response.json(body, { status, headers });
const oneSpace = (text: string) => text.replace(/\s+/g, " ").trim();

Deno.serve(async (req) => {
  // The browser asks for permission first, because the app is on another address.
  if (req.method === "OPTIONS") return new Response(null, { headers });
  if (req.method !== "POST") return reply(405, { error: "Use POST." });

  const input = await req.json().catch(() => null);
  const text = typeof input?.text === "string" ? input.text.trim() : "";
  if (!text) return reply(400, { error: "Paste the text of a contract first." });
  if (text.length > MAX_LENGTH) return reply(413, { error: "This text is too long. The limit is 100,000 characters." });

  // Talk to the database as the person who called us, with the public key. The
  // database rules then apply to this function exactly as they do to the app.
  const authorization = req.headers.get("Authorization");
  const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!, {
    global: { headers: authorization ? { Authorization: authorization } : {} },
    auth: { persistSession: false },
  });
  // Visitors may not call is_owner(), so an error simply means "no".
  const { data: ownerAnswer } = await db.rpc("is_owner");
  const isOwner = ownerAnswer === true;
  const live = isOwner && Deno.env.get("AI_LIVE_MODE") === "true";

  let contractId = Number.isInteger(input.contract_id) ? input.contract_id : null;
  let extraction;
  if (live) {
    if (!contractId) return reply(400, { error: "Choose which contract this text belongs to." });
    try {
      extraction = await readWithAI(text);
    } catch (error) {
      console.error(error); // details stay in the function log
      return reply(502, { error: "The AI could not read this contract. Try again in a minute." });
    }
  } else {
    const { data: samples, error } = await db.from("sample_contracts").select("contract_id, body, demo_extraction");
    if (error) {
      console.error(error);
      return reply(500, { error: "Could not load the sample contracts." });
    }
    const sample = samples.find((s) => oneSpace(s.body) === oneSpace(text));
    if (!sample) return reply(422, { error: "Demo mode only knows the three sample contracts. Choose one and leave its text unchanged." });
    contractId = sample.contract_id;
    extraction = sample.demo_extraction;
  }

  const mode = live ? "live" : "demo";
  if (!isOwner) return reply(200, { mode, id: null, contract_id: contractId, extraction });

  const { data: saved, error } = await db
    .from("contract_terms_extracted")
    .insert({ contract_id: contractId, ...extraction })
    .select("id")
    .single();
  if (error) {
    console.error(error);
    return reply(500, { error: "Could not save the suggestion." });
  }
  return reply(200, { mode, id: saved.id, contract_id: contractId, extraction });
});
