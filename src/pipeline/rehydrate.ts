export function rehydrate(answer: string, vault: Map<string, string>) {
  const seen = new Set<string>(),
    unmatched = new Set<string>();
  const text = answer.replace(/⟦[^⟦⟧\n]+⟧/g, (token) => {
    if (!vault.has(token)) {
      unmatched.add(token);
      return token;
    }
    seen.add(token);
    return vault.get(token)!;
  });
  return {
    text,
    unmatched: [...unmatched],
    missing: [...vault.keys()].filter((t) => !seen.has(t)),
  };
}
