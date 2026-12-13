import Campo from "./ui/Campo";
import CartaoCampos from "./CartaoCampos";
import { NOVO } from "./useCartaoDoLancamento";
import { MESES, lerMesId } from "../lib/datas";

const rotuloMes = (id) => {
    const { ano, mes } = lerMesId(id);
    return `${MESES[mes]} de ${ano}`;
};

/**
 * Campos "Banco / cartão" (+ cartão novo na hora + "Cai em") de um lançamento.
 * Recebe o objeto devolvido por `useCartaoDoLancamento`.
 */
export default function CartaoDoLancamento({
    id, ctl, tentou = false, cartoes = [], rotulo = "Banco / cartão",
    rotuloSemBanco = "Sem banco", semCaiEmSemCartao = false, dicaSemCartao,
}) {
    const mostrarMes = ctl.comMes && (!semCaiEmSemCartao || ctl.temCartao);

    return (
        <>
            <Campo id={`${id}-cartao`} rotulo={rotulo}>
                <select value={ctl.cartaoId} onChange={(e) => ctl.setCartaoId(e.target.value)}>
                    <option value="">{rotuloSemBanco}</option>
                    {cartoes.map((c) => (
                        <option key={c.id} value={c.id}>{c.nome} · fecha dia {c.diaFechamento}</option>
                    ))}
                    <option value={NOVO}>+ Cadastrar um cartão novo…</option>
                </select>
            </Campo>

            {ctl.criando && (
                <fieldset className="form__grupo">
                    <legend>Novo cartão</legend>
                    <CartaoCampos
                        id={`${id}-novo`}
                        valor={ctl.novoCartao}
                        onChange={(patch) => ctl.setNovoCartao((v) => ({ ...v, ...patch }))}
                        erros={ctl.errosDoNovo(tentou)}
                    />
                </fieldset>
            )}

            {mostrarMes && (
                <>
                    <Campo
                        id={`${id}-cai`}
                        rotulo="Cai em"
                        dica={
                            ctl.caiManual
                                ? undefined
                                : ctl.cartaoParaCalculo
                                    ? `Pelo fechamento do ${ctl.cartaoParaCalculo.nome || "cartão"} (dia ${ctl.cartaoParaCalculo.diaFechamento}).`
                                    : dicaSemCartao ?? "Sem dia de fechamento, a compra cai no mês seguinte."
                        }
                    >
                        <select value={ctl.caiEm ?? ""} onChange={(e) => ctl.setCaiManual(e.target.value)}>
                            {ctl.opcoesMes.map((m) => (
                                <option key={m} value={m}>
                                    {rotuloMes(m)}{m === ctl.caiAutomatico ? " (automático)" : ""}
                                </option>
                            ))}
                        </select>
                    </Campo>
                    {ctl.caiManual && ctl.caiManual !== ctl.caiAutomatico && (
                        <p className="campo__dica">
                            Diferente do cálculo automático.{" "}
                            <button type="button" className="link-botao" onClick={() => ctl.setCaiManual(null)}>
                                Usar o automático ({ctl.caiAutomatico ? rotuloMes(ctl.caiAutomatico) : "—"})
                            </button>
                        </p>
                    )}
                </>
            )}
        </>
    );
}
