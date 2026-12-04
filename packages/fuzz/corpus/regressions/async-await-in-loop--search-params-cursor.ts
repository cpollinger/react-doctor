// rule: async-await-in-loop
// weakness: loop-carried-data-flow
// source: bounded cursor pagination
// verdict: pass

export async function loadPages(api: (url: string) => Promise<{ next?: string }>) {
  let cursor: string | undefined;
  for (let page = 0; page < 10; page++) {
    const params = new URLSearchParams({ size: "1000" });
    if (cursor) params.set("cursor", cursor);
    const response = await api(`https://example.test/?${params}`);
    cursor = response.next;
    if (!cursor) return;
  }
}
