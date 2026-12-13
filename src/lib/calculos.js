// Regras de cálculo e montagem do histórico. Funções puras (sem React/Firebase).
//
// A VISÃO DO MÊS X MOSTRA O QUE CAI EM X (veja lib/competencia.js):
//   entradas = salário do trabalho de X-1  (PJ: dias × horas/dia × valor/hora
//                                           | CLT: salário)
//            + horas extras que caem em X
//            + dinheiro a mais recebido em X
//   saídas   = fixos + gastos de X + banco/cartão que cai em X (só "meus")
//   sobra    = entradas − saídas
// O campo `pago` não altera o saldo (só informa o que falta pagar).
//
// PROJEÇÃO: o que foi/está sendo trabalhado em X cai em X+1. A visão de X
// mostra isso à parte ("Cai em X+1"), sem misturar com a sobra de X.

import { paraCentavos, deCentavos, formatarBRL } from "./dinheiro";
import { diasNoMes, ehISOValida, somarMeses } from "./datas";
import { ehEntradaDeHoras } from "./modelo";
import { SEM_BANCO, TODOS, cartaoDoItem } from "./porBanco";

/* ============================================================
   VALORES BÁSICOS
============================================================ */

/** Valor (em reais) de uma entrada extra, seja dinheiro ou horas. */
export function valorDaEntrada(extra) {
    if (!ehEntradaDeHoras(extra)) return Number(extra.valor) || 0;
    const horas = (Number(extra.horas) || 0) + (Number(extra.minutos) || 0) / 60;
    return horas * (Number(extra.valorHora) || 0);
}

/** Banco/cartão só pesa no meu saldo se a conta for minha. */
export const afetaMeuSaldo = (banco) => banco.ehMeu !== false;

/** Dias trabalhados no mês (só PJ; CLT devolve null). */
export function calcularDiasTrabalhados(config, carteira, ano, mes) {
    if (!config || config.tipo !== "pj") return null;

    const semana = Array.isArray(config.diasTrabalhados) ? config.diasTrabalhados : [];
    const removidos = new Set(carteira?.diasRemovidos ?? []);
    let total = 0;

    for (let dia = 1; dia <= diasNoMes(ano, mes); dia++) {
        const diaSemana = new Date(ano, mes, dia).getDay();
        if (semana.includes(diaSemana) && !removidos.has(dia)) total++;
    }
    return total;
}

/** Receita base do mês: PJ pelas horas, CLT pelo salário. */
export function calcularReceitaBase(config, diasTrabalhados) {
    if (!config) return 0;
    if (config.tipo === "pj") {
        const horasDia = (Number(config.horasDia) || 0) + (Number(config.minutosDia) || 0) / 60;
        const total = (diasTrabalhados ?? 0) * horasDia * (Number(config.valorHora) || 0);
        return deCentavos(paraCentavos(total));
    }
    return deCentavos(paraCentavos(config.salarioMensal));
}

/* ============================================================
   RESUMO DO MÊS
============================================================ */

const somar = (itens, pegar) => itens.reduce((acc, it) => acc + pegar(it), 0);

const centsEntrada = (e) => paraCentavos(valorDaEntrada(e));
const centsValor = (g) => paraCentavos(g.valor);

/** Soma de tudo que SAI numa carteira (fixos + gastos + bancos que são meus), em centavos. */
function saidasEmCentavos(c) {
    return (
        somar(c.gastosFixos, centsValor) +
        somar(c.gastos, centsValor) +
        somar(c.bancos.filter(afetaMeuSaldo), centsValor)
    );
}

/**
 * Resumo do mês X.
 *
 *  carteira  documento de X (o que cai em X)
 *  anterior  documento de X-1 — só para saber as folgas do trabalho de X-1,
 *            que é o que gera o salário que cai em X (null = sem folgas)
 *  proximo   documento de X+1 — só para a projeção (o que já foi lançado
 *            para o mês seguinte); null = ainda não carregado
 */
export function calcularResumo(config, carteira, { ano, mes, anterior = null, proximo = null }) {
    /* ---- Salário que cai em X: trabalho de X-1 ---- */
    const ant = somarMeses(ano, mes, -1);
    const diasTrabalhados = calcularDiasTrabalhados(config, anterior, ant.ano, ant.mes);
    const baseC = paraCentavos(calcularReceitaBase(config, diasTrabalhados));

    /* ---- Entradas extras que caem em X ---- */
    const horas = carteira.extras.filter(ehEntradaDeHoras);
    const dinheiro = carteira.extras.filter((e) => !ehEntradaDeHoras(e));
    const horasExtrasC = somar(horas, centsEntrada);
    const dinheiroExtraC = somar(dinheiro, centsEntrada);
    const aReceberC = somar(
        carteira.extras.filter((e) => e.recebido === false),
        centsEntrada
    );

    /* ---- Saídas que caem em X ---- */
    const bancosMeus = carteira.bancos.filter(afetaMeuSaldo);
    const fixosC = somar(carteira.gastosFixos, centsValor);
    const variaveisC = somar(carteira.gastos, centsValor);
    const bancosC = somar(bancosMeus, centsValor);
    const gastosC = fixosC + variaveisC + bancosC;

    const contam = [...carteira.gastosFixos, ...carteira.gastos, ...bancosMeus];
    const pagoC = somar(contam.filter((g) => g.pago === true), centsValor);

    const entradasC = baseC + horasExtrasC + dinheiroExtraC;
    const saldoC = entradasC - gastosC;
    const confirmadoC = saldoC - aReceberC;

    /* ---- Projeção: o que foi trabalhado em X cai em X+1 ---- */
    const prox = somarMeses(ano, mes, 1);
    const diasProx = calcularDiasTrabalhados(config, carteira, ano, mes);
    const baseProxC = paraCentavos(calcularReceitaBase(config, diasProx));
    const horasProxC = proximo ? somar(proximo.extras.filter(ehEntradaDeHoras), centsEntrada) : 0;
    const dinheiroProxC = proximo ? somar(proximo.extras.filter((e) => !ehEntradaDeHoras(e)), centsEntrada) : 0;
    const saidasProxC = proximo ? saidasEmCentavos(proximo) : 0;
    const entradasProxC = baseProxC + horasProxC + dinheiroProxC;

    const resumo = {
        tipo: config?.tipo ?? "pj",

        // Salário que cai em X, vindo do trabalho de X-1
        trabalho: { ano: ant.ano, mes: ant.mes, dias: diasTrabalhados },
        diasTrabalhados,
        receitaBase: deCentavos(baseC),
        horasExtras: deCentavos(horasExtrasC),
        dinheiroExtra: deCentavos(dinheiroExtraC),
        entradas: deCentavos(entradasC),
        aReceber: deCentavos(aReceberC),

        gastosFixos: deCentavos(fixosC),
        gastosVariaveis: deCentavos(variaveisC),
        gastosBancos: deCentavos(bancosC),
        gastos: deCentavos(gastosC),
        pago: deCentavos(pagoC),
        pendente: deCentavos(gastosC - pagoC),
        progressoPago: gastosC > 0 ? pagoC / gastosC : 0,

        saldo: deCentavos(saldoC),
        saldoConfirmado: deCentavos(confirmadoC),

        // O que cai no mês seguinte (trabalho de X + o que já foi lançado lá)
        projecao: {
            ano: prox.ano,
            mes: prox.mes,
            trabalhoAno: ano,
            trabalhoMes: mes,
            diasTrabalhados: diasProx,
            receitaBase: deCentavos(baseProxC),
            horasExtras: deCentavos(horasProxC),
            dinheiroExtra: deCentavos(dinheiroProxC),
            entradas: deCentavos(entradasProxC),
            saidasLancadas: deCentavos(saidasProxC),
            sobra: deCentavos(entradasProxC - saidasProxC),
            carregada: proximo !== null,
        },
    };

    return resumo;
}

/* ============================================================
   HISTÓRICO (movimentações do mês, em ordem)
============================================================ */

/**
 * Converte um item de qualquer coleção em um "movimento" com formato único,
 * usado tanto na tela de Histórico quanto nas listas de cada seção.
 *
 *  tipo      "entrada" | "saida"
 *  natureza  "gasto" | "fixo" | "banco" | "dinheiro" | "hora"
 *  concluido pago / recebido (null quando não se aplica)
 */
export function paraMovimento(colecao, item) {
    const comum = {
        chave: `${colecao}:${item.id}`,
        colecao,
        id: item.id,
        descricao: item.descricao ?? "",
        data: ehISOValida(item.data) ? item.data : null,
        criadoEm: item.criadoEm ?? "",
        item,
    };

    if (colecao === "extras") {
        const hora = ehEntradaDeHoras(item);
        const h = Number(item.horas) || 0;
        const m = Number(item.minutos) || 0;
        return {
            ...comum,
            tipo: "entrada",
            natureza: hora ? "hora" : "dinheiro",
            titulo: item.nome || (hora ? "Horas extras" : "Dinheiro a mais"),
            detalhe: hora
                ? `${h}h${m ? String(m).padStart(2, "0") : ""} × ${formatarBRL(item.valorHora)}/h`
                : item.origem ? `de ${item.origem}` : "",
            rotuloData: hora ? "Dia trabalhado" : item.recebido === false ? "Data prevista" : "Data em que recebeu",
            caiEm: hora ? item.caiEm ?? null : null,
            valor: valorDaEntrada(item),
            sinal: 1,
            afetaSaldo: true,
            concluido: item.recebido !== false,
            rotuloConcluido: "Recebido",
            rotuloPendente: "A receber",
        };
    }

    const base = {
        ...comum,
        tipo: "saida",
        titulo: item.nome || "Sem nome",
        valor: Number(item.valor) || 0,
        sinal: -1,
        afetaSaldo: true,
        concluido: item.pago === true,
        rotuloConcluido: "Pago",
        rotuloPendente: "Pendente",
    };

    if (colecao === "gastosFixos") {
        return { ...base, natureza: "fixo", detalhe: item.cartaoNome ? `Fixo · ${item.cartaoNome}` : "Fixo", rotuloData: "Vencimento" };
    }

    if (colecao === "bancos") {
        const meu = afetaMeuSaldo(item);
        return {
            ...base,
            natureza: "banco",
            rotuloData: "Data da compra",
            caiEm: item.caiEm ?? null,
            detalhe: meu ? item.cartaoNome || "Banco / cartão" : `Conta de ${item.dono || "outra pessoa"}`,
            afetaSaldo: meu,
            sinal: meu ? -1 : 0,
            concluido: item.pago === true,
        };
    }

    const comCartao = Boolean(item.cartaoId);
    return {
        ...base,
        natureza: "gasto",
        detalhe: item.cartaoNome || "",
        rotuloData: comCartao ? "Data da compra" : "Data",
        caiEm: comCartao ? item.caiEm ?? null : null,
    };
}

/**
 * `cartoes` (opcional) liga cada saída ao seu banco: `bancoId` = id do cartão,
 * SEM_BANCO ou null (entradas não têm banco).
 */
export function montarMovimentos(colecao, itens, cartoes = []) {
    return itens.map((item) => {
        const mov = paraMovimento(colecao, item);
        if (mov.tipo === "entrada") return { ...mov, bancoId: null };
        const cartao = cartaoDoItem(colecao, item, cartoes);
        return { ...mov, bancoId: cartao ? cartao.id : SEM_BANCO, bancoNome: cartao?.nome ?? item.cartaoNome ?? "" };
    });
}

/** Todas as movimentações do mês (entradas, extras, gastos, fixos, bancos). */
export function montarHistorico(carteira, cartoes = []) {
    return ordenarMovimentos(
        [
            ...montarMovimentos("extras", carteira.extras),
            ...montarMovimentos("gastos", carteira.gastos, cartoes),
            ...montarMovimentos("gastosFixos", carteira.gastosFixos, cartoes),
            ...montarMovimentos("bancos", carteira.bancos, cartoes),
        ],
        "recentes"
    );
}

/** Mais recente primeiro; sem data vai para o final. Empate: criação, depois título. */
export function ordenarMovimentos(movs, ordem = "recentes") {
    const porData = (a, b) => {
        if (a.data === b.data) return 0;
        if (a.data === null) return 1;
        if (b.data === null) return -1;
        return a.data < b.data ? -1 : 1;
    };
    const porCriacao = (a, b) => (a.criadoEm === b.criadoEm ? 0 : a.criadoEm < b.criadoEm ? -1 : 1);

    return [...movs].sort((a, b) => {
        if (ordem === "maior") return b.valor - a.valor || a.titulo.localeCompare(b.titulo, "pt-BR");
        const sentido = ordem === "antigos" ? 1 : -1;
        // "Sem data" fica sempre no final, nas duas ordens.
        if ((a.data === null) !== (b.data === null)) return a.data === null ? 1 : -1;
        return (
            sentido * porData(a, b) ||
            sentido * porCriacao(a, b) ||
            a.titulo.localeCompare(b.titulo, "pt-BR")
        );
    });
}

export const FILTROS_PADRAO = { tipo: "todos", status: "todos", busca: "", ordem: "recentes", banco: TODOS };

const semAcento = (t) =>
    String(t ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

/**
 * Filtros do histórico.
 *  tipo   todos | entradas | saidas
 *  status todos | pendentes (a pagar / a receber) | concluidos (pago / recebido)
 *  banco  todos | sem-banco | id do cartão
 *  busca  procura no título, descrição, origem e dono (sem diferenciar acento)
 */
export function filtrarHistorico(movs, filtros = FILTROS_PADRAO) {
    const { tipo, status, busca, ordem, banco } = { ...FILTROS_PADRAO, ...filtros };
    const termo = semAcento(busca).trim();

    const filtrados = movs.filter((m) => {
        if (tipo === "entradas" && m.tipo !== "entrada") return false;
        if (tipo === "saidas" && m.tipo !== "saida") return false;
        // Banco: "todos" mostra tudo; "sem-banco" e cada cartão mostram só as saídas daquele grupo.
        if (banco !== TODOS && m.bancoId !== banco) return false;
        if (status === "pendentes" && m.concluido) return false;
        if (status === "concluidos" && !m.concluido) return false;
        if (!termo) return true;

        const alvo = semAcento(
            [m.titulo, m.descricao, m.detalhe, m.item.origem, m.item.dono].filter(Boolean).join(" ")
        );
        return alvo.includes(termo);
    });

    return ordenarMovimentos(filtrados, ordem);
}

/** Agrupa movimentos (já ordenados) por dia, com o saldo de cada dia. */
export function agruparPorDia(movs) {
    const grupos = [];
    for (const m of movs) {
        const chave = m.data ?? "sem-data";
        let grupo = grupos[grupos.length - 1];
        if (!grupo || grupo.chave !== chave) {
            grupo = { chave, data: m.data, itens: [], saldo: 0 };
            grupos.push(grupo);
        }
        grupo.itens.push(m);
        if (m.afetaSaldo) grupo.saldo += m.sinal * paraCentavos(m.valor);
    }
    return grupos.map((g) => ({ ...g, saldo: deCentavos(g.saldo) }));
}

/** Totais de uma lista de movimentos (só conta o que afeta o saldo). */
export function totaisDosMovimentos(movs) {
    let entradas = 0;
    let saidas = 0;
    for (const m of movs) {
        if (!m.afetaSaldo) continue;
        if (m.tipo === "entrada") entradas += paraCentavos(m.valor);
        else saidas += paraCentavos(m.valor);
    }
    return {
        entradas: deCentavos(entradas),
        saidas: deCentavos(saidas),
        saldo: deCentavos(entradas - saidas),
        quantidade: movs.length,
    };
}
