export const DEFAULT_OG = {
  title: "GRMPY BINGO",
  description: "Custom-themed bingo boards for solo play or synced rooms.",
  imagePath: "/og-default.png",
} as const;

export type OgMeta = {
  type?: string;
  title: string;
  description: string;
  image: string;
  url: string;
  imageWidth?: string;
  imageHeight?: string;
};

function escapeAttr(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

/** Inject / replace Open Graph + Twitter + icon tags in an HTML document. */
export function injectOgMeta(html: string, meta: OgMeta): string {
  const tags = [
    `<meta property="og:type" content="${escapeAttr(meta.type || "website")}" />`,
    `<meta property="og:title" content="${escapeAttr(meta.title)}" />`,
    `<meta property="og:description" content="${escapeAttr(meta.description)}" />`,
    `<meta property="og:image" content="${escapeAttr(meta.image)}" />`,
    `<meta property="og:image:width" content="${escapeAttr(meta.imageWidth || "1200")}" />`,
    `<meta property="og:image:height" content="${escapeAttr(meta.imageHeight || "630")}" />`,
    `<meta property="og:url" content="${escapeAttr(meta.url)}" />`,
    `<meta name="twitter:card" content="summary_large_image" />`,
    `<meta name="twitter:title" content="${escapeAttr(meta.title)}" />`,
    `<meta name="twitter:description" content="${escapeAttr(meta.description)}" />`,
    `<meta name="twitter:image" content="${escapeAttr(meta.image)}" />`,
    `<meta name="theme-color" content="#000000" />`,
    `<meta name="description" content="${escapeAttr(meta.description)}" />`,
    `<link rel="icon" href="/favicon.svg" type="image/svg+xml" />`,
    `<link rel="icon" href="/favicon-32x32.png" type="image/png" sizes="32x32" />`,
    `<link rel="apple-touch-icon" href="/apple-touch-icon.png" sizes="180x180" />`,
  ].join("\n    ");

  let out = html;
  // Strip prior OG/Twitter/theme/icon tags we manage so re-injection is idempotent.
  out = out.replace(
    /\s*<meta\s+(?:property|name)="(?:og:[^"]+|twitter:[^"]+|theme-color|description)"[^>]*>/gi,
    "",
  );
  out = out.replace(/\s*<link\s+rel="(?:icon|apple-touch-icon)"[^>]*>/gi, "");

  if (/<title>[^<]*<\/title>/i.test(out)) {
    out = out.replace(/<title>[^<]*<\/title>/i, `<title>${escapeAttr(meta.title)}</title>`);
  } else {
    out = out.replace(/<\/head>/i, `    <title>${escapeAttr(meta.title)}</title>\n  </head>`);
  }

  if (/<\/head>/i.test(out)) {
    out = out.replace(/<\/head>/i, `    ${tags}\n  </head>`);
  } else {
    out = `${tags}\n${out}`;
  }
  return out;
}
