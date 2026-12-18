// Observação do item escrita pelo cliente: sem trechos repetidos nem vazios e com limite de tamanho,
// igual ao gravar e ao mostrar/imprimir.
// CÓPIA IDÊNTICA em 4 lugares (o teste lib/utils/observacao.test.mjs confere):
//   nexfood/lib/utils/observacao.js · nexfood/public/js/utils/observacao.js
//   nexfood-pro/src/utils/observacao.js · gestor-pedidos/src/utils/observacao.js

export const LIMITE_OBS_ITEM = 140;

const ehDigito = (c) => c >= '0' && c <= '9';

// Separa por vírgula, ponto e vírgula e quebra de linha. Vírgula entre dígitos ("2,50") não separa.
// (Sem lookbehind na regex: iPhone antigo não entende e o app inteiro deixaria de abrir.)
function separar(texto) {
  const partes = [];
  let atual = '';
  for (let i = 0; i < texto.length; i++) {
    const c = texto[i];
    const decimal = c === ',' && ehDigito(texto[i - 1] || '') && ehDigito(texto[i + 1] || '');
    if ((c === ',' && !decimal) || c === ';' || c === '\n' || c === '\r') {
      partes.push(atual);
      atual = '';
    } else {
      atual += c;
    }
  }
  partes.push(atual);
  return partes;
}

// Mesma frase com outra caixa, acento ou espaço conta como repetida
const chave = (t) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

// Trechos na ordem em que apareceram, sem vazios e sem repetidos (fica o primeiro)
export function trechosDaObservacao(texto) {
  // eslint-disable-next-line no-control-regex
  const limpo = String(texto ?? '').replace(/[\u0000-\u0009\u000B\u000C\u000E-\u001F\u007F]/g, ' ');
  const vistos = new Set();
  const trechos = [];
  for (const parte of separar(limpo)) {
    const t = parte.replace(/\s+/g, ' ').trim();
    const k = chave(t);
    if (!k || vistos.has(k)) continue;
    vistos.add(k);
    trechos.push(t);
  }
  return trechos;
}

// Corta com reticências; o total (contando o "…") fica no limite. Não parte emoji ao meio.
export function cortarTexto(texto, max) {
  const s = String(texto ?? '');
  if (s.length <= max) return s;
  let corte = s.slice(0, max - 1);
  const ultimo = corte.charCodeAt(corte.length - 1);
  if (ultimo >= 0xd800 && ultimo <= 0xdbff) corte = corte.slice(0, -1);
  return `${corte.trimEnd()}…`;
}

// Texto pronto para gravar ou imprimir: trechos únicos separados por ", " e no máximo `max` caracteres.
export function limparObservacao(texto, max = LIMITE_OBS_ITEM) {
  return cortarTexto(trechosDaObservacao(texto).join(', '), max);
}

// Sugestão tocada no app: entra no fim, a menos que o trecho já esteja no texto
export function juntarSugestao(atual, sugestao) {
  const existentes = new Set(trechosDaObservacao(atual).map(chave));
  const novos = trechosDaObservacao(sugestao).filter((t) => !existentes.has(chave(t)));
  if (!novos.length) return String(atual ?? '');
  const base = String(atual ?? '').replace(/[\s,;]+$/, '');
  return base ? `${base}, ${novos.join(', ')}` : novos.join(', ');
}
