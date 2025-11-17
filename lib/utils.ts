export function slugify(name: string) {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)+/g, '');
}

export function normalizeThreshold(value: number) {
  if (Number.isNaN(value)) {
    return 0.5;
  }
  return Math.min(1, Math.max(-1, value));
}

export function asJSONPretty(data: unknown) {
  return JSON.stringify(data, null, 2);
}

export function titleCase(value: string) {
  return value
    .toLowerCase()
    .split(' ')
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');
}
