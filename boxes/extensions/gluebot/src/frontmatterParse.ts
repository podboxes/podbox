import matter from 'gray-matter';

export function titleFromMatterContent(raw: string, fallbackName: string): string {
  try {
    const parsed = matter(raw);
    const title = parsed.data?.title;
    if (typeof title === 'string' && title.trim()) return title.trim();
  } catch {
    /* fall through */
  }
  return fallbackName;
}

export function idFromMatterContent(raw: string): string | undefined {
  try {
    const parsed = matter(raw);
    const id = parsed.data?.id;
    return typeof id === 'string' ? id : undefined;
  } catch {
    return undefined;
  }
}
