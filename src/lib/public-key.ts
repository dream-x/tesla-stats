import fs from "node:fs";
import path from "node:path";

/** Only a public key is ever served, so a private key put in the wrong place does not leak. */
export function publicKeyPem(raw: string | null | undefined): string | null {
  // Env values often carry escaped newlines.
  const pem = raw?.trim().replace(/\\n/g, "\n");
  if (!pem || !pem.startsWith("-----BEGIN PUBLIC KEY-----") || pem.includes("PRIVATE")) return null;
  return `${pem}\n`;
}

/** TESLA_PUBLIC_KEY, or public-key.pem next to the database. */
export function readPublicKey(): string | null {
  if (process.env.TESLA_PUBLIC_KEY?.trim()) return publicKeyPem(process.env.TESLA_PUBLIC_KEY);
  const dataDir = path.dirname(process.env.DATABASE_PATH || path.join(process.cwd(), "data", "tesla.db"));
  try {
    return publicKeyPem(fs.readFileSync(/*turbopackIgnore: true*/ path.join(dataDir, "public-key.pem"), "utf8"));
  } catch {
    return null;
  }
}
