export interface SimpleCollector<T> {
  name: string;
  collect(): Promise<T[]>;
}

export async function collectWithIsolation<T>(collectors: SimpleCollector<T>[]) {
  const items: T[] = [];
  const errors: Array<{ collector: string; message: string }> = [];
  for (const collector of collectors) {
    try {
      items.push(...(await collector.collect()));
    } catch (error) {
      errors.push({ collector: collector.name, message: error instanceof Error ? error.message : "unknown_error" });
    }
  }
  return { items, errors };
}
