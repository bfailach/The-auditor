/**
 * Text from an audited site, made safe to store: at most `max` characters, without the
 * NUL character and without half a surrogate pair. Postgres refuses both inside JSON, and
 * cutting at a fixed length can leave half an emoji behind, which used to lose the audit.
 */
export const storable = (text: unknown, max: number): string =>
  String(text ?? "")
    .slice(0, max)
    .replace(/\u0000/g, "")
    .replace(/[\ud800-\udbff](?![\udc00-\udfff])|(?<![\ud800-\udbff])[\udc00-\udfff]/g, "");
