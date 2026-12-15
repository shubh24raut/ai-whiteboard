export const SITE_NAME = "Inkline";
export const SITE_TITLE = "Inkline: a whiteboard and a doc, drafted with AI";
export const SITE_DESCRIPTION =
  "Describe an idea and AI draws the diagram and writes the doc. Edit both yourself, then share the board with a link.";
export const SOURCE_URL = "https://github.com/shubh24raut/ai-whiteboard";

/** Public address, used for absolute links in link previews. */
export const SITE_URL =
  process.env.NEXT_PUBLIC_APP_URL ||
  (process.env.VERCEL_PROJECT_PRODUCTION_URL
    ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
    : "http://localhost:3000");
