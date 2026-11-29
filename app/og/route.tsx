import { card, PlainCard, PLAIN_WORDS } from "@/lib/og";

// The plain Gullak card: the preview for the home page and any page without its own.
export async function GET() {
  return card(<PlainCard />, PLAIN_WORDS, 86400);
}
