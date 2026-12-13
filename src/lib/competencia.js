// Em que mês cada coisa "cai" na sua conta.
//
// REGRA DO SOBRINHA (a mesma do site antigo, agora explícita):
//
//   O documento do mês X (wallets/{uid}/meses/X) guarda TUDO O QUE CAI em X.
//
//   • Salário (PJ): o que foi trabalhado em X-1 cai em X.
//       Os dias trabalhados em X-1 (e as folgas) ficam no documento de X-1.
//   • Horas extras: trabalhadas em X-1, caem em X (igual ao salário).
//       O item guarda `data` = dia trabalhado e `caiEm` = X.
//   • Dinheiro a mais: cai em X quando a `data` (recebimento) é em X.
//   • Gastos do dia a dia e fixos: caem em X quando a `data` é em X.
//   • Gasto avulso com cartão escolhido: igual a uma compra de banco (`caiEm`).
//     Gasto "sem banco" cai no mês da data, como sempre.
//   • Banco / cartão: a compra feita em X-1 (antes do fechamento da fatura)
//       cai em X. Depois do fechamento, cai em X+1. O item guarda
//       `data` = dia da compra e `caiEm` = mês em que a fatura é paga.
//
// Itens antigos, sem `caiEm`, continuam valendo no mês onde já estavam.

import { ehISOValida, lerISO, mesIdDaData, mesIdDe, somarMeses } from "./datas";
import { ehEntradaDeHoras } from "./modelo";

const mesIdValido = (id) => typeof id === "string" && /^\d{4}-(0[1-9]|1[0-2])$/.test(id);
export { mesIdValido };

/** "2026-10-20" + 1 -> "2026-11" */
export function mesIdDepoisDaData(iso, meses = 1) {
    const { ano, mes } = lerISO(iso);
    const r = somarMeses(ano, mes, meses);
    return mesIdDe(r.ano, r.mes);
}

/**
 * Mês em que cai a conta de uma compra no cartão.
 *
 * `cartao` = { diaFechamento: 1..31, vence: "seguinte" | "mesmo" } ou null.
 *  - Compra ANTES do dia de fechamento entra na fatura do mês da compra;
 *    no dia do fechamento ou depois, entra na fatura do mês seguinte.
 *  - A fatura é paga no mês seguinte ao do fechamento ("seguinte", o mais
 *    comum) ou no próprio mês do fechamento ("mesmo").
 *  - Sem cartão (ou sem dia de fechamento): a compra de um mês cai no seguinte.
 */
export function calcularMesDaCobranca(dataISO, cartao) {
    if (!ehISOValida(dataISO)) return null;
    const { ano, mes, dia } = lerISO(dataISO);
    const fecha = Number(cartao?.diaFechamento) || 0;
    const fatura = fecha > 0 && dia >= fecha ? 1 : 0;
    const pagamento = cartao?.vence === "mesmo" ? 0 : 1;
    const r = somarMeses(ano, mes, fatura + pagamento);
    return mesIdDe(r.ano, r.mes);
}

/** Mês em que as horas extras trabalhadas em `dataISO` são pagas. */
export const mesDasHorasExtras = (dataISO) => (ehISOValida(dataISO) ? mesIdDepoisDaData(dataISO, 1) : null);

/**
 * Em qual documento de mês um lançamento deve ser gravado.
 * Devolve `null` quando não dá para saber (item antigo sem data / sem `caiEm`):
 * nesse caso o item fica onde já está.
 */
export function mesDoDocumento(colecao, item) {
    if (colecao === "gastosFixos") return null; // série fixa: não muda de mês
    // Gasto avulso ligado a um cartão: cai no mês da fatura (`caiEm`); sem cartão, no mês da data.
    if (colecao === "gastos" && item.cartaoId && mesIdValido(item.caiEm)) return item.caiEm;
    if (colecao === "bancos" || (colecao === "extras" && ehEntradaDeHoras(item))) {
        return mesIdValido(item.caiEm) ? item.caiEm : null;
    }
    return ehISOValida(item.data) ? mesIdDaData(item.data) : null;
}
