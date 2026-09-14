// Força o app a rodar apenas no domínio oficial.
// Em desenvolvimento (localhost) o redirecionamento é ignorado.

const OFFICIAL_HOST = "outdoapp.site";

export function enforceOfficialDomain() {
  if (typeof window === "undefined") return;

  const host = window.location.host;

  // Desenvolvimento local fica livre para não travar o preview.
  if (host.startsWith("localhost") || host.startsWith("127.0.0.1")) return;

  // Permite o domínio raiz. www redireciona para o raiz.
  if (host === OFFICIAL_HOST) return;

  const protocol = window.location.protocol;
  const pathname = window.location.pathname;
  const search = window.location.search;
  const hash = window.location.hash;

  const target = `${protocol}//${OFFICIAL_HOST}${pathname}${search}${hash}`;
  window.location.replace(target);
}
