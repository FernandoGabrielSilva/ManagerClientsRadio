/** Normaliza texto para busca: caixa baixa, sem acentos e sem espaços nas bordas. */
export function normalizeText(value: unknown): string {
  return String(value ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

/** Retorna true quando o termo (normalizado) aparece em ao menos um dos valores. */
export function matchesQuery(query: string, values: unknown[]): boolean {
  const term = normalizeText(query);
  if (!term) return true;
  return values.some((value) => normalizeText(value).includes(term));
}
