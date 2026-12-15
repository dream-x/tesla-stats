import { connection } from "next/server";
import { readPublicKey } from "@/lib/public-key";

/** Tesla fetches the partner public key here when the domain is registered. */
export async function GET() {
  await connection();
  const pem = readPublicKey();
  if (!pem) return new Response("Public key is not configured", { status: 404 });
  return new Response(pem, {
    headers: { "Content-Type": "application/x-pem-file", "Cache-Control": "public, max-age=3600" },
  });
}
