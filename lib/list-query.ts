/**
 * Estado de listas persistido na URL. Usado por Clientes, Contratos, Lembretes e Lixeira.
 * Os valores são lidos na página server (sem `useSearchParams` no cliente) e
 * reescritos com `router.replace(..., { scroll: false })` nos handlers.
 */
export type ListQuery = {
  q: string;
  view: string;
  status: string;
  vendor: string;
  type: string;
  sort: string;
  page: number;
  pageSize: number;
};

const DEFAULTS: ListQuery = {
  q: "",
  view: "active",
  status: "all",
  vendor: "all",
  type: "all",
  sort: "name|asc",
  page: 1,
  pageSize: 30,
};

type RawParam = string | string[] | undefined;

function str(value: RawParam, fallback: string): string {
  const raw = Array.isArray(value) ? value[0] : value;
  return typeof raw === "string" && raw.trim() ? raw : fallback;
}

function positiveInt(value: RawParam, fallback: number): number {
  const parsed = Number(str(value, ""));
  return Number.isInteger(parsed) && parsed > 0 ? parsed : fallback;
}

export function parseListQuery(
  raw: Record<string, RawParam>,
  overrides: Partial<ListQuery> = {},
): ListQuery {
  const defaults = { ...DEFAULTS, ...overrides };
  return {
    q: str(raw.q, defaults.q),
    view: str(raw.view, defaults.view),
    status: str(raw.status, defaults.status),
    vendor: str(raw.vendor, defaults.vendor),
    type: str(raw.type, defaults.type),
    sort: str(raw.sort, defaults.sort),
    page: positiveInt(raw.page, defaults.page),
    pageSize: positiveInt(raw.pageSize, defaults.pageSize),
  };
}

/** Monta a query string sem valores vazios/padrão inúteis. */
export function buildQueryString(values: Partial<ListQuery>): string {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(values)) {
    if (value === "" || value === null || value === undefined) continue;
    if (typeof value === "number" && value <= 0) continue;
    params.set(key, String(value));
  }
  return params.toString();
}

/** Query da lista atual, para anexar aos links de detalhe e possibilitar o retorno. */
export function listQueryHref(basePath: string, values: Partial<ListQuery>): string {
  const query = buildQueryString(values);
  return query ? `${basePath}?${query}` : basePath;
}
