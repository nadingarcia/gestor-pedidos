// Observação do item escrita pelo cliente: limite de tamanho, igual ao gravar e ao mostrar/imprimir.
// CÓPIA IDÊNTICA em 4 lugares (o teste lib/utils/observacao.test.mjs confere):
//   nexfood/lib/utils/observacao.js · nexfood/public/js/utils/observacao.js
//   nexfood-pro/src/utils/observacao.js · gestor-pedidos/src/utils/observacao.js

export const LIMITE_OBS_ITEM = 140;

// Corta com reticências; o total (contando o "…") fica no limite. Não parte emoji ao meio.
export function cortarTexto(texto, max) {
  const s = String(texto ?? '');
  if (s.length <= max) return s;
  let corte = s.slice(0, max - 1);
  const ultimo = corte.charCodeAt(corte.length - 1);
  if (ultimo >= 0xd800 && ultimo <= 0xdbff) corte = corte.slice(0, -1);
  return `${corte.trimEnd()}…`;
}

// Texto pronto para gravar ou imprimir: sem caracteres de controle e no máximo `max` caracteres.
export function limparObservacao(texto, max = LIMITE_OBS_ITEM) {
  // eslint-disable-next-line no-control-regex
  const s = String(texto ?? '').replace(/[\u0000-\u0009\u000B-\u001F\u007F]/g, ' ').trim();
  return cortarTexto(s, max);
}
