// Gastos por banco / cartão.
//
// MODELO: todo gasto (variável, fixo ou compra de banco) pode ter
//     cartaoId:   id do cartão cadastrado em config.cartoes, ou null = "Sem banco"
//     cartaoNome: nome do cartão na hora do lançamento (para mostrar se o cartão for removido)
// Não existe uma lista separada por banco: o banco é só um "rótulo" no item. Por isso um
// gasto pertence a UM grupo só (Sem banco OU um cartão) e nunca é somado duas vezes:
//
//     total geral = Sem banco + soma dos cartões          (sempre, e há teste para isso)
//
// Só entra no total o que é "meu" (compra de banco marcada como conta de outra pessoa
// não desconta do saldo, e aparece à parte como `deOutros`). Os totais não são gravados:
// são calculados a partir dos mesmos itens que já formam a sobra do mês.

import { deCentavos, paraCentavos } from "./dinheiro";
import { mesIdDe } from "./datas";

export const TODOS = "todos";
export const SEM_BANCO = "sem-banco";

const semAcento = (t) => String(t ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").trim().toLowerCase();
const ehMeu = (colecao, item) => colecao !== "bancos" || item.ehMeu !== false;

/**
 * A qual cartão cadastrado o item pertence (ou null = sem banco).
 *  1. pelo `cartaoId`, se o cartão ainda existe;
 *  2. itens antigos da lista de bancos (sem `cartaoId`): pelo nome, se bater com um cartão cadastrado.
 */
export function cartaoDoItem(colecao, item, cartoes = []) {
    if (item.cartaoId) {
        const c = cartoes.find((x) => x.id === item.cartaoId);
        if (c) return c;
    }
    if (colecao === "bancos" && !item.cartaoId) {
        const nome = semAcento(item.nome);
        if (nome) return cartoes.find((x) => semAcento(x.nome) === nome) ?? null;
    }
    return null;
}

const grupoVazio = () => ({ total: 0, pago: 0, qtd: 0, deOutros: 0 });
const fechar = (g) => ({
    total: deCentavos(g.total),
    pago: deCentavos(g.pago),
    pendente: deCentavos(g.total - g.pago),
    qtd: g.qtd,
    deOutros: deCentavos(g.deOutros),
});

/**
 * Totais do mês por banco. Soma em centavos.
 * Devolve { geral, semBanco, bancos: [{ cartao, total, pago, pendente, qtd, deOutros }] }.
 */
export function totaisPorBanco(carteira, cartoes = []) {
    const porId = new Map(cartoes.map((c) => [c.id, grupoVazio()]));
    const sem = grupoVazio();

    const somar = (colecao, itens) => {
        for (const item of itens) {
            const cartao = cartaoDoItem(colecao, item, cartoes);
            const grupo = cartao ? porId.get(cartao.id) : sem;
            const cents = paraCentavos(item.valor);
            if (!ehMeu(colecao, item)) {
                grupo.deOutros += cents;
                continue;
            }
            grupo.total += cents;
            grupo.qtd += 1;
            if (item.pago === true) grupo.pago += cents;
        }
    };
    somar("gastos", carteira.gastos);
    somar("gastosFixos", carteira.gastosFixos);
    somar("bancos", carteira.bancos);

    const bancos = cartoes.map((cartao) => ({ cartao, ...fechar(porId.get(cartao.id)) }));
    const somaBancos = [...porId.values()].reduce((acc, g) => acc + g.total, 0);
    return { geral: deCentavos(sem.total + somaBancos), semBanco: fechar(sem), bancos };
}

/** Total (em reais) de um grupo escolhido no filtro: todos | sem-banco | id do cartão. */
export function totalDoGrupo(totais, grupo) {
    if (grupo === TODOS) return totais.geral;
    if (grupo === SEM_BANCO) return totais.semBanco.total;
    return totais.bancos.find((b) => b.cartao.id === grupo)?.total ?? 0;
}

/**
 * Totais do ano, mês a mês, e o acumulado. `meses` = { "AAAA-MM": carteira | null }.
 * Cada mês já segue a regra de "o que cai nele", então o acumulado é Jan–Dez do que cai no ano.
 */
export function totaisDoAno(meses, cartoes, ano) {
    const lista = [];
    const acum = { geral: 0, semBanco: 0, bancos: {} };
    for (const c of cartoes) acum.bancos[c.id] = 0;

    for (let mes = 0; mes < 12; mes++) {
        const mesId = mesIdDe(ano, mes);
        const carteira = meses[mesId];
        const linha = { mesId, mes, carregado: Boolean(carteira), geral: 0, semBanco: 0, bancos: {} };
        if (carteira) {
            const t = totaisPorBanco(carteira, cartoes);
            linha.geral = t.geral;
            linha.semBanco = t.semBanco.total;
            for (const b of t.bancos) linha.bancos[b.cartao.id] = b.total;
        }
        acum.geral += paraCentavos(linha.geral);
        acum.semBanco += paraCentavos(linha.semBanco);
        for (const c of cartoes) acum.bancos[c.id] += paraCentavos(linha.bancos[c.id] ?? 0);
        lista.push(linha);
    }
    return {
        meses: lista,
        acumulado: {
            geral: deCentavos(acum.geral),
            semBanco: deCentavos(acum.semBanco),
            bancos: Object.fromEntries(Object.entries(acum.bancos).map(([id, v]) => [id, deCentavos(v)])),
        },
    };
}

/** Valor de uma linha de `totaisDoAno` para o grupo escolhido. */
export function valorDaLinha(linha, grupo) {
    if (grupo === TODOS) return linha.geral;
    if (grupo === SEM_BANCO) return linha.semBanco;
    return linha.bancos[grupo] ?? 0;
}

export function acumuladoDoGrupo(ano, grupo) {
    if (grupo === TODOS) return ano.acumulado.geral;
    if (grupo === SEM_BANCO) return ano.acumulado.semBanco;
    return ano.acumulado.bancos[grupo] ?? 0;
}
