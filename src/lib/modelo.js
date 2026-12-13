// Modelo de dados do mês e validações.
//
// Estrutura no Firestore (IGUAL à original — nada de migração obrigatória):
//   O documento do mês X guarda TUDO O QUE CAI em X (veja lib/competencia.js).
//   wallets/{uid}/meses/{AAAA-MM} = {
//     gastos:        [ { id, nome, descricao, valor, data, pago, criadoEm,
//                        cartaoId, cartaoNome, caiEm } ],   // cartaoId null/ausente = "Sem banco"
//     gastosFixos:   [ { id, nome, descricao, valor, data, pago, fixo, inicioMes, criadoEm,
//                        cartaoId, cartaoNome } ],          // só agrupa por banco; não muda de mês
//     bancos:        [ { id, nome, descricao, valor, data, pago, ehMeu, dono, criadoEm,
//                        cartaoId, cartaoNome, caiEm } ],   // data = dia da compra; caiEm = "AAAA-MM" da cobrança
//     extras:        [ entradas extras — veja abaixo ],
//     diasRemovidos: [ 3, 17, ... ]   // dias do mês em que não trabalhou (PJ)
//   }
//
// `extras` agora guarda dois tipos de entrada (campo `tipo`):
//   - "valor": dinheiro a mais { nome, origem, valor, recebido, data, descricao }
//   - "hora":  horas extras    { horas, minutos, valorHora, recebido, data, descricao, caiEm }
//                              (data = dia trabalhado; caiEm = mês em que é pago)
// Itens antigos (sem `tipo`) são horas extras e continuam valendo.
//
// Campos novos (id, data, descricao, criadoEm) são opcionais: documentos
// antigos continuam abrindo e são "normalizados" na leitura.

import { ehISOValida } from "./datas";

export const COLECOES = ["gastos", "gastosFixos", "extras", "bancos"];

export function gerarId() {
    if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
        return crypto.randomUUID();
    }
    return Date.now().toString() + Math.random().toString(36).substring(2);
}

export function carteiraVazia() {
    return {
        gastos: [],
        gastosFixos: [],
        extras: [],
        diasRemovidos: [],
        bancos: [],
    };
}

const lista = (v) => (Array.isArray(v) ? v : []);
const numero = (v) => (Number.isFinite(Number(v)) ? Number(v) : 0);

/** Itens de entrada antigos não tinham `tipo`: eram sempre horas extras. */
export function ehEntradaDeHoras(extra) {
    if (extra.tipo) return extra.tipo === "hora";
    return extra.valor === undefined;
}

function normalizarItem(item, colecao, indice, mesId) {
    const base = {
        ...item,
        // Id estável para itens antigos: vira permanente na primeira gravação.
        id: item.id ?? `legado-${mesId}-${colecao}-${indice}`,
        // Itens antigos não tinham data: ficam como "Sem data" até serem editados.
        data: ehISOValida(item.data) ? item.data : null,
    };

    if (colecao === "extras") {
        const hora = ehEntradaDeHoras(item);
        return {
            ...base,
            tipo: hora ? "hora" : "valor",
            ...(hora
                ? {
                    horas: numero(item.horas),
                    minutos: numero(item.minutos),
                    valorHora: numero(item.valorHora),
                }
                : { valor: numero(item.valor) }),
        };
    }

    return { ...base, valor: numero(item.valor) };
}

/** Garante que o documento do mês tenha sempre o mesmo formato. */
export function normalizarCarteira(dados, mesId = "0000-00") {
    const d = dados ?? {};
    return {
        gastos: lista(d.gastos).map((g, i) => normalizarItem(g, "gastos", i, mesId)),
        gastosFixos: lista(d.gastosFixos).map((g, i) => normalizarItem(g, "gastosFixos", i, mesId)),
        bancos: lista(d.bancos).map((b, i) => normalizarItem(b, "bancos", i, mesId)),
        extras: lista(d.extras).map((e, i) => normalizarItem(e, "extras", i, mesId)),
        diasRemovidos: lista(d.diasRemovidos).map(Number).filter(Number.isFinite),
    };
}

export const CONFIG_PADRAO = {
    tipo: "pj",
    horasDia: 0,
    minutosDia: 0,
    valorHora: 0,
    diasTrabalhados: [1, 2, 3, 4, 5],
    salarioMensal: 0,
    cargaHorariaSemanal: 44,
    cartoes: [],
};

/**
 * Cartão / banco cadastrado:
 *   { id, nome, diaFechamento (1-31), vence: "seguinte" | "mesmo" }
 * O dia de fechamento decide em qual fatura cada compra entra.
 */
export function normalizarCartao(c) {
    const nome = String(c?.nome ?? "").trim();
    if (!nome) return null;
    const dia = Math.round(Number(c.diaFechamento));
    return {
        id: c.id ?? gerarId(),
        nome: nome.slice(0, 40),
        diaFechamento: dia >= 1 && dia <= 31 ? dia : 31,
        vence: c.vence === "mesmo" ? "mesmo" : "seguinte",
    };
}

/** Normaliza a configuração do usuário (aceita documentos antigos incompletos). */
export function normalizarConfig(raw) {
    const r = raw ?? {};
    return {
        tipo: r.tipo === "clt" ? "clt" : "pj",
        horasDia: numero(r.horasDia),
        minutosDia: numero(r.minutosDia),
        valorHora: numero(r.valorHora),
        diasTrabalhados: Array.isArray(r.diasTrabalhados)
            ? r.diasTrabalhados.map(Number).filter((d) => d >= 0 && d <= 6)
            : CONFIG_PADRAO.diasTrabalhados,
        salarioMensal: numero(r.salarioMensal),
        cargaHorariaSemanal: numero(r.cargaHorariaSemanal) || CONFIG_PADRAO.cargaHorariaSemanal,
        cartoes: lista(r.cartoes).map(normalizarCartao).filter(Boolean),
    };
}

/** Carimba id e data de criação em um lançamento novo. */
export function prepararNovo(dados, agora = new Date()) {
    return { ...dados, id: gerarId(), criadoEm: agora.toISOString() };
}

/* ============================================================
   VALIDAÇÕES — devolvem { campo: "mensagem" }; vazio = válido.
============================================================ */

const textoVazio = (t) => !String(t ?? "").trim();

function validarComuns(d, erros) {
    if (!ehISOValida(d.data)) erros.data = "Escolha uma data válida.";
    if (String(d.descricao ?? "").length > 300) erros.descricao = "Use até 300 caracteres.";
}

export function validarGasto(d) {
    const erros = {};
    if (textoVazio(d.nome)) erros.nome = "Dê um nome para o gasto.";
    else if (String(d.nome).trim().length > 80) erros.nome = "Use até 80 caracteres.";
    if (!(Number(d.valor) > 0)) erros.valor = "Informe um valor maior que zero.";
    validarComuns(d, erros);
    return erros;
}

export function validarBanco(d) {
    const erros = validarGasto(d);
    if (erros.nome) erros.nome = "Dê um nome para o banco ou cartão.";
    if (d.ehMeu === false && textoVazio(d.dono)) erros.dono = "Informe de quem é a conta.";
    return erros;
}

export function validarEntrada(d) {
    const erros = {};
    if (d.tipo === "hora") {
        const horas = Number(d.horas) || 0;
        const minutos = Number(d.minutos) || 0;
        if (horas < 0 || horas > 999) erros.horas = "Horas entre 0 e 999.";
        if (minutos < 0 || minutos > 59) erros.minutos = "Minutos entre 0 e 59.";
        if (!erros.horas && !erros.minutos && horas === 0 && minutos === 0) {
            erros.horas = "Informe as horas ou os minutos.";
        }
        if (!(Number(d.valorHora) > 0)) erros.valorHora = "Informe o valor da hora.";
    } else {
        if (textoVazio(d.nome)) erros.nome = "Diga o que é essa entrada.";
        else if (String(d.nome).trim().length > 80) erros.nome = "Use até 80 caracteres.";
        if (!(Number(d.valor) > 0)) erros.valor = "Informe um valor maior que zero.";
        if (String(d.origem ?? "").length > 80) erros.origem = "Use até 80 caracteres.";
    }
    validarComuns(d, erros);
    return erros;
}

export function validarCartao(c) {
    const erros = {};
    if (textoVazio(c.nome)) erros.nome = "Escolha ou digite o nome do banco.";
    else if (String(c.nome).trim().length > 40) erros.nome = "Use até 40 caracteres.";
    const dia = Number(c.diaFechamento);
    if (!Number.isInteger(dia) || dia < 1 || dia > 31) erros.diaFechamento = "Informe um dia de 1 a 31.";
    return erros;
}

export const temErros = (erros) => Object.keys(erros).length > 0;
