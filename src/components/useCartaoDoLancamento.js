import { useMemo, useState } from "react";
import { calcularMesDaCobranca } from "../lib/competencia";
import { validarCartao } from "../lib/modelo";
import { ehISOValida, lerMesId, mesIdDe, somarMeses } from "../lib/datas";

export const NOVO = "__novo__";
const CARTAO_VAZIO = { nome: "", diaFechamento: "", vence: "seguinte" };

/**
 * Estado compartilhado de "qual banco / cartão é este gasto?".
 * Usado pelo formulário de gasto (avulso e mensal) e pelo de compra de banco.
 *
 *   cartaoId  ""       = Sem banco
 *             id       = cartão já cadastrado
 *             NOVO     = cadastrando um cartão novo ali mesmo
 *
 * `comMes`: o lançamento tem "Cai em" (gasto avulso e compra de banco); gasto mensal fixo não tem.
 * `sempreCaiEm`: grava `caiEm` mesmo sem cartão (compra de banco). Gasto avulso só grava com cartão.
 * `padrao`: "primeiro" (compra de banco já começa no primeiro cartão) | "nenhum" (gasto começa sem banco).
 */
export function useCartaoDoLancamento({ inicial, cartoes = [], periodo, data, comMes = true, sempreCaiEm = false, padrao = "nenhum" }) {
    const [cartaoId, setCartaoIdBruto] = useState(() => {
        if (inicial) return cartoes.some((c) => c.id === inicial.cartaoId) ? inicial.cartaoId : "";
        return padrao === "primeiro" ? cartoes[0]?.id ?? "" : "";
    });
    const [novoCartao, setNovoCartao] = useState(CARTAO_VAZIO);
    // Item antigo de banco (sem `caiEm`) continua no mês onde está, até a pessoa pedir o automático.
    const [caiManual, setCaiManual] = useState(() => {
        if (!inicial || !comMes) return null;
        if (!inicial.caiEm) return sempreCaiEm && periodo ? mesIdDe(periodo.ano, periodo.mes) : null;
        const c = cartoes.find((x) => x.id === inicial.cartaoId) ?? null;
        return inicial.caiEm === calcularMesDaCobranca(inicial.data, c) ? null : inicial.caiEm;
    });

    const criando = cartaoId === NOVO;
    const cartaoSalvo = cartoes.find((c) => c.id === cartaoId) ?? null;
    // Cartão "em edição" já vale para o cálculo assim que tiver dia de fechamento.
    const cartaoParaCalculo = criando ? (Number(novoCartao.diaFechamento) >= 1 ? novoCartao : null) : cartaoSalvo;
    const temCartao = Boolean(cartaoSalvo || criando);

    const caiAutomatico = calcularMesDaCobranca(data, cartaoParaCalculo);
    const caiEm = caiManual ?? caiAutomatico;

    // Meses oferecidos em "Cai em": do mês da compra até alguns meses depois.
    const opcoesMes = useMemo(() => {
        if (!ehISOValida(data)) return caiEm ? [caiEm] : [];
        const base = lerMesId(data.slice(0, 7));
        const ids = Array.from({ length: 7 }, (_, k) => {
            const r = somarMeses(base.ano, base.mes, k - 1);
            return mesIdDe(r.ano, r.mes);
        });
        return caiEm && !ids.includes(caiEm) ? [...ids, caiEm].sort() : ids;
    }, [data, caiEm]);

    return {
        comMes,
        cartaoId,
        setCartaoId: (v) => {
            setCartaoIdBruto(v);
            setCaiManual(null);
        },
        criando,
        cartaoSalvo,
        temCartao,
        novoCartao,
        setNovoCartao,
        cartaoParaCalculo,
        caiAutomatico,
        caiEm,
        caiManual,
        setCaiManual,
        opcoesMes,
        /** Erros do cartão novo (só aparecem depois de tentar enviar). */
        errosDoNovo: (tentou) => (tentou && criando ? validarCartao(novoCartao) : {}),
        novoInvalido: () => criando && Object.keys(validarCartao(novoCartao)).length > 0,
        /** Campos que vão para o item (sem salvar o cartão novo ainda). */
        campos: () => ({
            cartaoId: cartaoSalvo?.id ?? null,
            cartaoNome: cartaoSalvo?.nome ?? (criando ? novoCartao.nome.trim() || null : null),
            ...(comMes ? { caiEm: temCartao || sempreCaiEm ? caiEm : null } : {}),
        }),
        /** Salva o cartão novo (se for o caso) e devolve os campos finais do item. */
        async resolver(onSalvarCartao, camposAtuais) {
            if (!criando) return camposAtuais;
            const salvo = await onSalvarCartao(novoCartao);
            setCartaoIdBruto(salvo.id);
            return { ...camposAtuais, cartaoId: salvo.id, cartaoNome: salvo.nome };
        },
        reiniciar: () => setCaiManual(null),
    };
}
