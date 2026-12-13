// Testes de gastos por banco / cartão.
import { normalizarCarteira } from "./modelo";
import { montarHistorico, filtrarHistorico, totaisDosMovimentos } from "./calculos";
import { mesDoDocumento } from "./competencia";
import { cartaoDoItem, totaisPorBanco, totalDoGrupo, totaisDoAno, acumuladoDoGrupo, TODOS, SEM_BANCO } from "./porBanco";

const nu = { id: "c-nu", nome: "Nubank", diaFechamento: 10, vence: "seguinte" };
const inter = { id: "c-in", nome: "Inter", diaFechamento: 20, vence: "mesmo" };
const cartoes = [nu, inter];

const carteira = normalizarCarteira({
    gastos: [
        { id: "g1", nome: "Mercado", valor: 100, data: "2026-12-02", pago: true },
        { id: "g2", nome: "Tênis", valor: 300, data: "2026-12-05", pago: false, cartaoId: "c-nu", cartaoNome: "Nubank", caiEm: "2026-12" },
        { id: "g3", nome: "Cinema", valor: 50.5, data: "2026-12-06", pago: false, cartaoId: "c-in", cartaoNome: "Inter", caiEm: "2026-12" },
        { id: "g4", nome: "Cartão apagado", valor: 20, data: "2026-12-07", cartaoId: "c-velho", cartaoNome: "Antigo", caiEm: "2026-12" },
    ],
    gastosFixos: [
        { id: "f1", nome: "Streaming", valor: 40, data: "2026-12-08", pago: true, cartaoId: "c-nu", cartaoNome: "Nubank" },
        { id: "f2", nome: "Aluguel", valor: 800, data: "2026-12-05", pago: false },
    ],
    bancos: [
        { id: "b1", nome: "Fatura de novembro", valor: 200, data: "2026-11-20", pago: false, ehMeu: true, cartaoId: "c-nu", cartaoNome: "Nubank", caiEm: "2026-12" },
        { id: "b2", nome: "Conta da Ana", valor: 500, data: "2026-11-21", ehMeu: false, dono: "Ana", cartaoId: "c-nu", cartaoNome: "Nubank", caiEm: "2026-12" },
        { id: "b3", nome: "nubank", valor: 10, data: "2026-11-22", ehMeu: true }, // legado: casa pelo nome
        { id: "b4", nome: "Empréstimo", valor: 70, data: "2026-11-23", ehMeu: true }, // sem banco
    ],
    extras: [{ id: "x1", tipo: "valor", nome: "Bico", valor: 999, data: "2026-12-03", recebido: true }],
}, "2026-12");

describe("cartaoDoItem", () => {
    test("pelo id, pelo nome (legado de banco) ou nenhum", () => {
        expect(cartaoDoItem("gastos", { cartaoId: "c-nu" }, cartoes)).toBe(nu);
        expect(cartaoDoItem("gastos", { cartaoId: "c-velho" }, cartoes)).toBeNull();
        expect(cartaoDoItem("gastos", {}, cartoes)).toBeNull();
        expect(cartaoDoItem("bancos", { nome: "  NUBANK " }, cartoes)).toBe(nu);
        expect(cartaoDoItem("bancos", { nome: "Itaú" }, cartoes)).toBeNull();
        // gasto avulso só pelo id: nome igual ao do cartão não liga sozinho
        expect(cartaoDoItem("gastos", { nome: "Nubank" }, cartoes)).toBeNull();
    });
});

describe("totaisPorBanco", () => {
    const t = totaisPorBanco(carteira, cartoes);
    const nub = t.bancos.find((b) => b.cartao.id === "c-nu");
    const int = t.bancos.find((b) => b.cartao.id === "c-in");

    test("cada banco soma só o que é dele", () => {
        expect(nub.total).toBe(550); // 300 + 40 (fixo) + 200 + 10 (legado)
        expect(nub.qtd).toBe(4);
        expect(nub.pago).toBe(40);
        expect(nub.pendente).toBe(510);
        expect(int.total).toBe(50.5);
    });

    test("conta de outra pessoa não entra no total, aparece à parte", () => {
        expect(nub.deOutros).toBe(500);
    });

    test("sem banco = sem cartão + cartão apagado", () => {
        expect(t.semBanco.total).toBe(100 + 20 + 800 + 70);
        expect(t.semBanco.qtd).toBe(4);
    });

    test("total geral = sem banco + soma dos bancos (sem contar duas vezes)", () => {
        expect(t.geral).toBe(t.semBanco.total + nub.total + int.total);
        expect(t.geral).toBe(1590.5);
    });

    test("bate com o que a sobra do mês desconta (todas as saídas 'minhas')", () => {
        const saidasDoHistorico = totaisDosMovimentos(montarHistorico(carteira, cartoes)).saidas;
        expect(t.geral).toBe(saidasDoHistorico);
    });

    test("centavos não acumulam erro", () => {
        const c = normalizarCarteira({ gastos: Array.from({ length: 10 }, (_, i) => ({ id: `g${i}`, nome: "x", valor: 0.1, data: "2026-12-01" })) }, "2026-12");
        expect(totaisPorBanco(c, []).geral).toBe(1);
    });

    test("totalDoGrupo", () => {
        expect(totalDoGrupo(t, TODOS)).toBe(t.geral);
        expect(totalDoGrupo(t, SEM_BANCO)).toBe(t.semBanco.total);
        expect(totalDoGrupo(t, "c-in")).toBe(50.5);
        expect(totalDoGrupo(t, "inexistente")).toBe(0);
    });
});

describe("histórico filtrado por banco", () => {
    const h = montarHistorico(carteira, cartoes);
    test("cada movimento sabe o seu banco; entradas não têm", () => {
        expect(h.find((m) => m.id === "g1").bancoId).toBe(SEM_BANCO);
        expect(h.find((m) => m.id === "g2").bancoId).toBe("c-nu");
        expect(h.find((m) => m.id === "b3").bancoId).toBe("c-nu");
        expect(h.find((m) => m.id === "g4").bancoId).toBe(SEM_BANCO);
        expect(h.find((m) => m.id === "x1").bancoId).toBeNull();
    });
    test("filtros Todos / Sem banco / cada banco", () => {
        expect(filtrarHistorico(h, { banco: TODOS })).toHaveLength(h.length);
        expect(filtrarHistorico(h, { banco: SEM_BANCO }).map((m) => m.id).sort()).toEqual(["b4", "f2", "g1", "g4"]);
        expect(filtrarHistorico(h, { banco: "c-nu" }).map((m) => m.id).sort()).toEqual(["b1", "b2", "b3", "f1", "g2"]);
        expect(filtrarHistorico(h, { banco: "c-in" }).map((m) => m.id)).toEqual(["g3"]);
    });
    test("totais do filtro de banco batem com totaisPorBanco", () => {
        const doNubank = totaisDosMovimentos(filtrarHistorico(h, { banco: "c-nu" })).saidas;
        expect(doNubank).toBe(totaisPorBanco(carteira, cartoes).bancos[0].total);
    });
    test("a soma dos grupos filtrados é o todo (sem sobrepor)", () => {
        const ids = [SEM_BANCO, "c-nu", "c-in"].flatMap((b) => filtrarHistorico(h, { banco: b, tipo: "saidas" }).map((m) => m.chave));
        expect(new Set(ids).size).toBe(ids.length);
        expect(ids.length).toBe(filtrarHistorico(h, { tipo: "saidas" }).length);
    });
});

describe("competência do gasto com cartão", () => {
    test("gasto com cartão cai no mês da fatura; sem cartão, no mês da data", () => {
        expect(mesDoDocumento("gastos", { data: "2026-12-15", cartaoId: "c-nu", caiEm: "2027-01" })).toBe("2027-01");
        expect(mesDoDocumento("gastos", { data: "2026-12-15", cartaoId: null, caiEm: null })).toBe("2026-12");
        expect(mesDoDocumento("gastos", { data: "2026-12-15" })).toBe("2026-12");
        expect(mesDoDocumento("gastosFixos", { data: "2026-12-15", cartaoId: "c-nu" })).toBeNull();
    });
});

describe("totaisDoAno", () => {
    const jan = normalizarCarteira({ gastos: [{ id: "j1", nome: "a", valor: 100, data: "2027-01-02", cartaoId: "c-in", caiEm: "2027-01" }, { id: "j2", nome: "b", valor: 5, data: "2027-01-03" }] }, "2027-01");
    const dez = normalizarCarteira({ gastos: [{ id: "d1", nome: "c", valor: 30, data: "2027-12-03", cartaoId: "c-nu", caiEm: "2027-12" }] }, "2027-12");
    const ano = totaisDoAno({ "2027-01": jan, "2027-12": dez }, cartoes, 2027);

    test("12 meses; os não carregados valem zero", () => {
        expect(ano.meses).toHaveLength(12);
        expect(ano.meses[5].carregado).toBe(false);
        expect(ano.meses[0].geral).toBe(105);
    });
    test("acumulado por grupo e geral = soma", () => {
        expect(acumuladoDoGrupo(ano, "c-in")).toBe(100);
        expect(acumuladoDoGrupo(ano, "c-nu")).toBe(30);
        expect(acumuladoDoGrupo(ano, SEM_BANCO)).toBe(5);
        expect(acumuladoDoGrupo(ano, TODOS)).toBe(135);
        expect(ano.acumulado.geral).toBe(ano.acumulado.semBanco + ano.acumulado.bancos["c-in"] + ano.acumulado.bancos["c-nu"]);
    });
});
