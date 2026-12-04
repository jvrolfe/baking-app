// Copying everything (recipes + bake day) from one device to another as a link.
// The data is squashed with gzip and written into the link itself, so no server or
// account is needed: open the link on the other device and it imports.

import type { Recipe } from "../../domain/types";
import { withDefaults, type BakeDayState } from "../bakeday/bakeDayStore";

export type Snapshot = {
  version: 1;
  exportedAt: string; // ISO date-time
  recipes: Recipe[];
  bakeDay: BakeDayState;
};

/** Where the app lives online. Links made on the local dev server point here instead. */
export const HOSTED_URL = "https://jvrolfe.github.io/baking-app/";

// --- gzip + base64url helpers ------------------------------------------------
// CompressionStream is built into modern browsers (and Node). base64url is base64 with
// "-" and "_" instead of "+" and "/", so it's safe inside a link.

async function gzip(text: string): Promise<Uint8Array> {
  const stream = new Blob([text]).stream().pipeThrough(new CompressionStream("gzip"));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

async function gunzip(bytes: Uint8Array): Promise<string> {
  const stream = new Blob([bytes as BlobPart]).stream().pipeThrough(new DecompressionStream("gzip"));
  return new Response(stream).text();
}

function toBase64Url(bytes: Uint8Array): string {
  let binary = "";
  for (const b of bytes) binary += String.fromCharCode(b);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function fromBase64Url(text: string): Uint8Array {
  const binary = atob(text.replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(binary, (c) => c.charCodeAt(0));
}

// -----------------------------------------------------------------------------

/** Pack a snapshot into a short-ish string for a link. */
export async function encodeSnapshot(snapshot: Snapshot): Promise<string> {
  return toBase64Url(await gzip(JSON.stringify(snapshot)));
}

/** Unpack a link's data. Throws a friendly error if it's damaged or not ours. */
export async function decodeSnapshot(data: string): Promise<Snapshot> {
  let parsed: unknown;
  try {
    parsed = JSON.parse(await gunzip(fromBase64Url(data)));
  } catch {
    throw new Error("This link looks damaged. Try copying it again in full.");
  }
  const s = parsed as Partial<Snapshot>;
  if (s?.version !== 1 || !Array.isArray(s.recipes) || typeof s.bakeDay !== "object") {
    throw new Error("This link isn't a Baking App transfer link.");
  }
  return { version: 1, exportedAt: s.exportedAt ?? "", recipes: s.recipes, bakeDay: withDefaults(s.bakeDay) };
}

/**
 * The full link for a snapshot. Uses this app's own address, except on the local dev
 * server (localhost or a 192.168… address), where it uses the online address so the
 * link also works away from home.
 */
export function transferLink(encoded: string, here: Location = window.location): string {
  const isLocal = /^(localhost|127\.|192\.168\.|10\.)/.test(here.hostname);
  const base = isLocal ? HOSTED_URL : `${here.origin}${here.pathname}`;
  return `${base}#/import/${encoded}`;
}
