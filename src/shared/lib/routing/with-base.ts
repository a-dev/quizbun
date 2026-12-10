export function withBase(path: string): string {
  const base = import.meta.env.BASE_URL;
  const normalizedBase = base.endsWith("/") ? base : `${base}/`;

  return `${normalizedBase}${path.replace(/^\//, "")}`;
}

export function withoutBase(pathname: string): string {
  const base = import.meta.env.BASE_URL;
  const normalizedBase = base.endsWith("/") ? base : `${base}/`;

  return pathname.startsWith(normalizedBase) ? pathname.slice(normalizedBase.length) : pathname;
}
