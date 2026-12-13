// Testes da lógica pura (rode com `npm test`).
import {
    hojeISO, paraISO, ehISOValida, mesIdDe, mesIdDaData, somarMeses,
    dataPadraoParaMes, ajustarDiaNoMes, formatarData, rotuloDia, diasNoMes,
} from "./datas";
import { parseValor, formatarBRL, paraCentavos } from "./dinheiro";
import {
    normalizarCarteira, normalizarConfig, carteiraVazia,
    validarGasto, validarBanco, validarEntrada, validarCartao, temErros,
} from "./modelo";
import {
    calcularDiasTrabalhados, calcularResumo, montarHistorico, filtrarHistorico,
    agruparPorDia, totaisDosMovimentos, valorDaEntrada,
} from "./calculos";
import { calcularMesDaCobranca, mesDasHorasExtras, mesDoDocumento } from "./competencia";

/* ---------------- datas ---------------- */
describe("datas", () => {
    test("hojeISO usa o horário local (não UTC)", () => {
        // 23h30 em horário local ainda é o mesmo dia, mesmo que em UTC já seja o próximo.
        expect(hojeISO(new Date(2026, 11, 10, 23, 30))).toBe("2026-12-10");
        expect(hojeISO(new Date(2026, 0, 1, 0, 5))).toBe("2026-01-01");
    });

    test("ehISOValida", () => {
        expect(ehISOValida("2026-12-11")).toBe(true);
        expect(ehISOValida("2026-02-30")).toBe(false);
        expect(ehISOValida("11/12/2026")).toBe(false);
        expect(ehISOValida("")).toBe(false);
        expect(ehISOValida(null)).toBe(false);
        expect(ehISOValida("2024-02-29")).toBe(true);
    });

    test("ids de mês e navegação entre anos", () => {
        expect(mesIdDe(2026, 11)).toBe("2026-12");
        expect(mesIdDe(2026, 0)).toBe("2026-01");
        expect(mesIdDaData("2026-03-15")).toBe("2026-03");
        expect(somarMeses(2026, 11, 1)).toEqual({ ano: 2027, mes: 0 });
        expect(somarMeses(2026, 0, -1)).toEqual({ ano: 2025, mes: 11 });
        expect(somarMeses(2026, 5, 0)).toEqual({ ano: 2026, mes: 5 });
    });

    test("data padrão: hoje no mês atual, dia 1 em outro mês", () => {
        const agora = new Date(2026, 11, 11, 10, 0);
        expect(dataPadraoParaMes(2026, 11, agora)).toBe("2026-12-11");
        expect(dataPadraoParaMes(2026, 10, agora)).toBe("2026-11-01");
        expect(dataPadraoParaMes(2027, 0, agora)).toBe("2027-01-01");
    });

    test("ajustarDiaNoMes respeita meses curtos", () => {
        expect(ajustarDiaNoMes("2026-01-31", 2026, 1)).toBe("2026-02-28");
        expect(ajustarDiaNoMes("2026-01-31", 2026, 3)).toBe("2026-04-30");
        expect(ajustarDiaNoMes("2026-01-15", 2026, 5)).toBe("2026-06-15");
        expect(diasNoMes(2028, 1)).toBe(29);
    });

    test("formatação", () => {
        expect(formatarData("2026-12-01")).toBe("01/12/2026");
        expect(formatarData(null)).toBe("Sem data");
        expect(rotuloDia("2026-12-11", "2026-12-11")).toBe("Hoje");
        expect(rotuloDia("2026-12-10", "2026-12-11")).toBe("Ontem");
        expect(rotuloDia("2026-12-12", "2026-12-11")).toBe("Amanhã");
        expect(rotuloDia("2026-12-03", "2026-12-11")).toBe("Qui, 3 de dez");
        expect(rotuloDia("2025-12-03", "2026-12-11")).toBe("Qua, 3 de dez de 2025");
        expect(rotuloDia(null)).toBe("Sem data");
        expect(paraISO(new Date(2026, 8, 5))).toBe("2026-09-05");
    });
});

/* ---------------- dinheiro ---------------- */
describe("dinheiro", () => {
    test("parseValor aceita formatos brasileiros", () => {
        expect(parseValor("12,5")).toBe(12.5);
        expect(parseValor("12.5")).toBe(12.5);
        expect(parseValor("1.234,56")).toBe(1234.56);
        expect(parseValor("R$ 1.234,56")).toBe(1234.56);
        expect(parseValor("")).toBe(0);
        expect(parseValor(null)).toBe(0);
        expect(parseValor("abc")).toBe(0);
        expect(parseValor(NaN)).toBe(0);
        expect(parseValor(7)).toBe(7);
    });

    test("centavos evitam erro de ponto flutuante", () => {
        expect(paraCentavos(0.1) + paraCentavos(0.2)).toBe(30);
        expect(paraCentavos(19.99)).toBe(1999);
    });

    test("formatarBRL", () => {
        expect(formatarBRL(1234.5).replace(/\s/g, " ")).toBe("R$ 1.234,50");
        expect(formatarBRL(undefined).replace(/\s/g, " ")).toBe("R$ 0,00");
    });
});

/* ---------------- modelo ---------------- */
describe("modelo", () => {
    test("normalizarCarteira aceita documento antigo e inexistente", () => {
        expect(normalizarCarteira(null)).toEqual(carteiraVazia());

        const antigo = normalizarCarteira(
            {
                gastos: [{ nome: "Mercado", valor: 100 }],
                extras: [{ horas: 2, minutos: 30, valorHora: 20 }],
                bancos: [{ nome: "Nubank", valor: 50, ehMeu: false, dono: "Ana", pago: false }],
            },
            "2026-12"
        );
        expect(antigo.gastos[0].id).toBe("legado-2026-12-gastos-0");
        expect(antigo.gastos[0].data).toBeNull();
        expect(antigo.extras[0].tipo).toBe("hora");
        expect(antigo.gastosFixos).toEqual([]);
        expect(antigo.diasRemovidos).toEqual([]);

        // Normalizar duas vezes dá o mesmo resultado (ids estáveis).
        expect(normalizarCarteira(antigo, "2026-12")).toEqual(antigo);
    });

    test("normalizarConfig preenche o que faltar", () => {
        const c = normalizarConfig({ tipo: "clt", salarioMensal: "3000" });
        expect(c.salarioMensal).toBe(3000);
        expect(c.diasTrabalhados).toEqual([1, 2, 3, 4, 5]);
        expect(normalizarConfig(null).tipo).toBe("pj");
    });

    test("validações", () => {
        const ok = { nome: "Café", valor: 5, data: "2026-12-11" };
        expect(temErros(validarGasto(ok))).toBe(false);
        expect(validarGasto({ ...ok, nome: "  " }).nome).toBeTruthy();
        expect(validarGasto({ ...ok, valor: 0 }).valor).toBeTruthy();
        expect(validarGasto({ ...ok, data: "" }).data).toBeTruthy();

        expect(validarBanco({ ...ok, ehMeu: false, dono: "" }).dono).toBeTruthy();
        expect(temErros(validarBanco({ ...ok, ehMeu: false, dono: "Ana" }))).toBe(false);

        const dinheiro = { tipo: "valor", nome: "Freela", valor: 200, data: "2026-12-11" };
        expect(temErros(validarEntrada(dinheiro))).toBe(false);
        expect(validarEntrada({ ...dinheiro, nome: "" }).nome).toBeTruthy();

        const hora = { tipo: "hora", horas: 0, minutos: 0, valorHora: 20, data: "2026-12-11" };
        expect(validarEntrada(hora).horas).toBeTruthy();
        expect(validarEntrada({ ...hora, horas: 1, minutos: 75 }).minutos).toBeTruthy();
        expect(temErros(validarEntrada({ ...hora, horas: 1 }))).toBe(false);
    });
});

/* ---------------- cálculos ---------------- */
const pj = { tipo: "pj", horasDia: 8, minutosDia: 0, valorHora: 50, diasTrabalhados: [1, 2, 3, 4, 5] };
const clt = { tipo: "clt", salarioMensal: 3000 };

describe("cálculos", () => {
    test("dias trabalhados PJ (dezembro/2026 tem 23 dias úteis)", () => {
        expect(calcularDiasTrabalhados(pj, carteiraVazia(), 2026, 11)).toBe(23);
        const comFolga = { ...carteiraVazia(), diasRemovidos: [24, 25] };
        expect(calcularDiasTrabalhados(pj, comFolga, 2026, 11)).toBe(21);
        expect(calcularDiasTrabalhados(clt, carteiraVazia(), 2026, 11)).toBeNull();
    });

    test("PJ: o salário que cai em dezembro vem do trabalho de NOVEMBRO", () => {
        const carteira = normalizarCarteira({
            extras: [{ horas: 2, minutos: 30, valorHora: 20 }], // 50, cai em dezembro
            gastos: [{ nome: "A", valor: 100 }],
            gastosFixos: [{ nome: "Aluguel", valor: 800 }],
            bancos: [
                { nome: "Meu cartão", valor: 200, ehMeu: true },
                { nome: "Cartão da Ana", valor: 999, ehMeu: false, dono: "Ana" },
            ],
        });
        // novembro/2026 tem 21 dias úteis; sem folgas
        const r = calcularResumo(pj, carteira, { ano: 2026, mes: 11, anterior: carteiraVazia() });
        expect(r.trabalho).toEqual({ ano: 2026, mes: 10, dias: 21 });
        expect(r.receitaBase).toBe(21 * 8 * 50); // 8400 — e não 23 dias de dezembro
        expect(r.horasExtras).toBe(50);
        expect(r.entradas).toBe(8450);
        expect(r.gastos).toBe(1100); // conta da Ana não entra
        expect(r.saldo).toBe(7350);
    });

    test("as folgas de novembro reduzem o salário de dezembro (e não as de dezembro)", () => {
        const novembro = { ...carteiraVazia(), diasRemovidos: [2, 3] }; // seg e ter
        const dezembro = { ...carteiraVazia(), diasRemovidos: [24, 25] };
        const r = calcularResumo(pj, dezembro, { ano: 2026, mes: 11, anterior: novembro });
        expect(r.diasTrabalhados).toBe(19);
        expect(r.receitaBase).toBe(19 * 8 * 50);
        // as folgas de dezembro só aparecem na projeção (cai em janeiro)
        expect(r.projecao.diasTrabalhados).toBe(21);
        expect(r.projecao.receitaBase).toBe(21 * 8 * 50);
    });

    test("sem o documento anterior carregado, assume que não houve folgas", () => {
        const r = calcularResumo(pj, carteiraVazia(), { ano: 2026, mes: 11 });
        expect(r.diasTrabalhados).toBe(21);
    });

    test("janeiro usa dezembro do ano anterior", () => {
        const r = calcularResumo(pj, carteiraVazia(), { ano: 2027, mes: 0, anterior: carteiraVazia() });
        expect(r.trabalho).toEqual({ ano: 2026, mes: 11, dias: 23 });
    });

    test("projeção do mês seguinte: trabalho do mês + o que já foi lançado lá", () => {
        const dezembro = carteiraVazia();
        const janeiro = normalizarCarteira({
            extras: [
                { tipo: "hora", horas: 1, minutos: 0, valorHora: 40, caiEm: "2027-01" },
                { tipo: "valor", nome: "Freela", valor: 100, data: "2027-01-10" },
            ],
            gastosFixos: [{ nome: "Aluguel", valor: 1200 }],
            bancos: [{ nome: "Nubank", valor: 300, ehMeu: true }, { nome: "da Ana", valor: 50, ehMeu: false }],
        });
        const r = calcularResumo(pj, dezembro, { ano: 2026, mes: 11, anterior: carteiraVazia(), proximo: janeiro });
        const p = r.projecao;
        expect(p.mes).toBe(0);
        expect(p.ano).toBe(2027);
        expect(p.diasTrabalhados).toBe(23); // dezembro inteiro, como o site antigo mostrava
        expect(p.receitaBase).toBe(23 * 8 * 50);
        expect(p.horasExtras).toBe(40);
        expect(p.dinheiroExtra).toBe(100);
        expect(p.saidasLancadas).toBe(1500);
        expect(p.sobra).toBe(9200 + 140 - 1500);
        expect(p.carregada).toBe(true);
        expect(calcularResumo(pj, dezembro, { ano: 2026, mes: 11 }).projecao.carregada).toBe(false);
    });

    test("CLT usa o salário", () => {
        const r = calcularResumo(clt, carteiraVazia(), { ano: 2026, mes: 11, hoje: new Date(2026, 11, 11) });
        expect(r.receitaBase).toBe(3000);
        expect(r.diasTrabalhados).toBeNull();
        expect("livrePorDia" in r).toBe(false); // removido: dividia dinheiro que ainda não entrou
    });

    test("dinheiro a mais sobe o saldo e fica separado do salário", () => {
        const carteira = normalizarCarteira({
            extras: [
                { tipo: "valor", nome: "Freela", valor: 300, recebido: true, data: "2026-12-05" },
                { tipo: "valor", nome: "Reembolso do Beto", valor: 120.5, recebido: false, data: "2026-12-20" },
            ],
            gastos: [{ nome: "Mercado", valor: 500 }],
        });
        const r = calcularResumo(clt, carteira, { ano: 2026, mes: 11, hoje: new Date(2026, 11, 11) });
        expect(r.receitaBase).toBe(3000);
        expect(r.dinheiroExtra).toBe(420.5);
        expect(r.entradas).toBe(3420.5);
        expect(r.saldo).toBe(2920.5);
        expect(r.aReceber).toBe(120.5);
        expect(r.saldoConfirmado).toBe(2800);
    });

    test("pago x pendente e progresso (sem alterar o saldo)", () => {
        const carteira = normalizarCarteira({
            gastos: [{ nome: "A", valor: 100, pago: true }],
            gastosFixos: [{ nome: "B", valor: 300, pago: false }],
        });
        const r = calcularResumo(clt, carteira, { ano: 2026, mes: 11, hoje: new Date(2026, 11, 11) });
        expect(r.pago).toBe(100);
        expect(r.pendente).toBe(300);
        expect(r.progressoPago).toBeCloseTo(0.25, 5);
        expect(r.gastos).toBe(400);
    });

    test("soma em centavos não acumula erro", () => {
        const carteira = normalizarCarteira({
            gastos: [{ nome: "a", valor: 0.1 }, { nome: "b", valor: 0.2 }],
        });
        const r = calcularResumo({ tipo: "clt", salarioMensal: 0 }, carteira, { ano: 2026, mes: 11, hoje: new Date(2026, 11, 11) });
        expect(r.gastos).toBe(0.3);
    });

    test("valorDaEntrada: horas e dinheiro", () => {
        expect(valorDaEntrada({ tipo: "hora", horas: 1, minutos: 30, valorHora: 40 })).toBe(60);
        expect(valorDaEntrada({ horas: 2, minutos: 0, valorHora: 10 })).toBe(20); // legado
        expect(valorDaEntrada({ tipo: "valor", valor: 77.7 })).toBe(77.7);
    });
});

/* ---------------- competência (em que mês cai) ---------------- */
describe("competência", () => {
    const nubank = { diaFechamento: 10, vence: "seguinte" };

    test("cartão com fechamento dia 10, vence no mês seguinte", () => {
        expect(calcularMesDaCobranca("2026-10-05", nubank)).toBe("2026-11"); // antes de fechar: fatura de outubro, paga em novembro
        expect(calcularMesDaCobranca("2026-10-09", nubank)).toBe("2026-11");
        expect(calcularMesDaCobranca("2026-10-10", nubank)).toBe("2026-12"); // no dia do fechamento já vai para a próxima
        expect(calcularMesDaCobranca("2026-10-20", nubank)).toBe("2026-12");
    });

    test("cartão que vence no mesmo mês do fechamento", () => {
        const c = { diaFechamento: 10, vence: "mesmo" };
        expect(calcularMesDaCobranca("2026-10-05", c)).toBe("2026-10");
        expect(calcularMesDaCobranca("2026-10-20", c)).toBe("2026-11");
    });

    test("sem cartão: compra de um mês cai no seguinte (regra simples)", () => {
        expect(calcularMesDaCobranca("2026-10-20", null)).toBe("2026-11");
        expect(calcularMesDaCobranca("2026-12-31", null)).toBe("2027-01");
        expect(calcularMesDaCobranca("2026-12-31", { diaFechamento: 25, vence: "seguinte" })).toBe("2027-02");
        expect(calcularMesDaCobranca("lixo", null)).toBeNull();
    });

    test("horas extras trabalhadas num mês caem no seguinte", () => {
        expect(mesDasHorasExtras("2026-10-20")).toBe("2026-11");
        expect(mesDasHorasExtras("2026-12-02")).toBe("2027-01");
    });

    test("em qual documento cada lançamento é gravado", () => {
        expect(mesDoDocumento("gastos", { data: "2026-11-03" })).toBe("2026-11");
        expect(mesDoDocumento("extras", { tipo: "valor", data: "2026-11-20" })).toBe("2026-11");
        expect(mesDoDocumento("extras", { tipo: "hora", data: "2026-10-20", caiEm: "2026-11" })).toBe("2026-11");
        expect(mesDoDocumento("bancos", { data: "2026-10-20", caiEm: "2026-12" })).toBe("2026-12");
        expect(mesDoDocumento("gastosFixos", { data: "2026-11-03" })).toBeNull();
        // itens antigos (sem caiEm / sem data) ficam onde estão
        expect(mesDoDocumento("bancos", { data: "2026-10-20" })).toBeNull();
        expect(mesDoDocumento("extras", { horas: 1, minutos: 0, valorHora: 10 })).toBeNull();
        expect(mesDoDocumento("gastos", {})).toBeNull();
    });

    test("cartões na configuração: normaliza e valida", () => {
        const c = normalizarConfig({ cartoes: [
            { id: "a", nome: " Nubank ", diaFechamento: "10" },
            { nome: "" },
            { id: "b", nome: "Inter", diaFechamento: 99, vence: "mesmo" },
        ] });
        expect(c.cartoes).toHaveLength(2);
        expect(c.cartoes[0]).toEqual({ id: "a", nome: "Nubank", diaFechamento: 10, vence: "seguinte" });
        expect(c.cartoes[1].diaFechamento).toBe(31);
        expect(c.cartoes[1].vence).toBe("mesmo");
        expect(normalizarConfig({}).cartoes).toEqual([]);
        expect(temErros(validarCartao({ nome: "Nubank", diaFechamento: 10 }))).toBe(false);
        expect(validarCartao({ nome: "", diaFechamento: 40 })).toEqual({
            nome: "Escolha ou digite o nome do banco.",
            diaFechamento: "Informe um dia de 1 a 31.",
        });
    });
});

/* ---------------- histórico ---------------- */
describe("histórico", () => {
    const carteira = normalizarCarteira({
        gastos: [
            { id: "g1", nome: "Mercado", descricao: "Compra do mês", valor: 200, data: "2026-12-03", criadoEm: "2026-12-03T10:00:00Z", pago: true },
            { id: "g2", nome: "Farmácia", valor: 40, data: "2026-12-10", criadoEm: "2026-12-10T09:00:00Z", pago: true },
            { id: "g3", nome: "Lanche", valor: 15, data: "2026-12-10", criadoEm: "2026-12-10T12:00:00Z", pago: true },
        ],
        gastosFixos: [{ id: "f1", nome: "Aluguel", valor: 800, data: "2026-12-05", pago: false }],
        extras: [
            { id: "e1", tipo: "valor", nome: "Freela", origem: "Fulano", valor: 300, recebido: true, data: "2026-12-07", descricao: "Logo da padaria" },
            { id: "e2", tipo: "valor", nome: "Reembolso", valor: 90, recebido: false, data: "2026-12-20" },
        ],
        bancos: [{ id: "b1", nome: "Cartão da Ana", valor: 500, ehMeu: false, dono: "Ana", data: "2026-12-08" }],
    });

    test("ordem: data mais recente primeiro; empate pela criação; sem data por último", () => {
        const comLegado = normalizarCarteira({ ...carteira, gastos: [...carteira.gastos, { nome: "Antigo", valor: 1 }] }, "2026-12");
        const h = montarHistorico(comLegado);
        expect(h.map((m) => m.id).slice(0, 4)).toEqual(["e2", "g3", "g2", "b1"]);
        expect(h[h.length - 1].titulo).toBe("Antigo");
        expect(h[h.length - 1].data).toBeNull();
    });

    test("ordem antigos mantém 'sem data' no final", () => {
        const comLegado = normalizarCarteira({ ...carteira, gastos: [...carteira.gastos, { nome: "Antigo", valor: 1 }] }, "2026-12");
        const h = filtrarHistorico(montarHistorico(comLegado), { ordem: "antigos" });
        expect(h[0].id).toBe("g1");
        expect(h[h.length - 1].titulo).toBe("Antigo");
    });

    test("filtros por tipo, status e busca (ignora acento)", () => {
        const h = montarHistorico(carteira);
        expect(filtrarHistorico(h, { tipo: "entradas" })).toHaveLength(2);
        expect(filtrarHistorico(h, { tipo: "saidas" })).toHaveLength(5);
        expect(filtrarHistorico(h, { status: "pendentes" }).map((m) => m.id).sort()).toEqual(["b1", "e2", "f1"]);
        expect(filtrarHistorico(h, { busca: "farmacia" })).toHaveLength(1);
        expect(filtrarHistorico(h, { busca: "padaria" })).toHaveLength(1); // busca na descrição
        expect(filtrarHistorico(h, { busca: "fulano" })).toHaveLength(1); // busca na origem
        expect(filtrarHistorico(h, { busca: "ana" })).toHaveLength(1); // busca no dono
        expect(filtrarHistorico(h, { ordem: "maior" })[0].id).toBe("f1");
    });

    test("agrupa por dia e soma o saldo do dia (conta de terceiros não entra)", () => {
        const grupos = agruparPorDia(montarHistorico(carteira));
        const dia10 = grupos.find((g) => g.data === "2026-12-10");
        expect(dia10.itens).toHaveLength(2);
        expect(dia10.saldo).toBe(-55);
        const dia8 = grupos.find((g) => g.data === "2026-12-08");
        expect(dia8.saldo).toBe(0);
    });

    test("totais do histórico filtrado", () => {
        const t = totaisDosMovimentos(montarHistorico(carteira));
        expect(t.entradas).toBe(390);
        expect(t.saidas).toBe(1055); // 200+40+15+800; os 500 da Ana não contam
        expect(t.saldo).toBe(-665);
        expect(t.quantidade).toBe(7);
    });
});
