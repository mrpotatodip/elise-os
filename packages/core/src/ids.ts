export type Id<Entity extends string> = string & { readonly entity: Entity };

const UUID_V7_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/u;

export function parseId<Entity extends string>(text: string): Id<Entity> {
  if (!UUID_V7_PATTERN.test(text)) throw new RangeError(`An ID is a lowercase UUIDv7: ${text}`);
  // SAFETY: checked above to be a UUIDv7; the caller names the entity it belongs to.
  return text as Id<Entity>;
}
