import { useId, useRef, useState } from "react";
import Campo from "./ui/Campo";
import CampoMoeda from "./ui/CampoMoeda";
import CampoData, { dicaDaData } from "./ui/CampoData";
import Interruptor from "./ui/Interruptor";
import CartaoDoLancamento from "./CartaoDoLancamento";
import { useCartaoDoLancamento } from "./useCartaoDoLancamento";
import { useFeedback } from "../context/FeedbackContext";
import { hojeISO, ultimoDiaISO } from "../lib/datas";
import { temErros, validarGasto } from "../lib/modelo";

/**
 * Formulário de gasto (variável ou fixo). Serve para adicionar e para editar.
 *  - descrição opcional ("o que foi");
 *  - data com padrão inteligente e troca livre (lançamento retroativo);
 *  - banco / cartão: "Sem banco" ou um cartão cadastrado (ou cadastrar na hora). Com cartão,
 *    o gasto avulso cai no mês da fatura, como uma compra de banco; o gasto mensal só é agrupado;
 *  - `onSalvar(dados, manterAberto)` devolve true/false.
 */
export default function GastoForm({ modo = "gasto", inicial, periodo, dataPadrao, cartoes = [], onSalvarCartao, onSalvar, onCancelar }) {
    const id = useId();
    const { toast } = useFeedback();
    const form = useRef(null);
    const editando = Boolean(inicial);
    const fixo = modo === "fixo";

    const [nome, setNome] = useState(inicial?.nome ?? "");
    const [valor, setValor] = useState(inicial?.valor ?? 0);
    const [data, setData] = useState(inicial?.data ?? dataPadrao);
    const [descricao, setDescricao] = useState(inicial?.descricao ?? "");
    const ctl = useCartaoDoLancamento({ inicial, cartoes, periodo, data, comMes: !fixo });
    const [pagoManual, setPagoManual] = useState(inicial ? inicial.pago === true : null);
    const [tentou, setTentou] = useState(false);
    const [enviando, setEnviando] = useState(false);

    // Gasto do dia a dia com data de hoje ou passada já saiu do bolso, mas compra no cartão
    // só é paga quando a fatura for paga. Gasto fixo (conta a pagar) nasce pendente.
    const pago = pagoManual ?? (!fixo && !ctl.temCartao && data <= hojeISO());

    const dados = { nome: nome.trim(), descricao: descricao.trim(), valor, data, pago, ...ctl.campos() };
    const erros = tentou ? validarGasto(dados) : {};

    async function enviar(manter) {
        setTentou(true);
        if (temErros(validarGasto(dados)) || ctl.novoInvalido()) {
            requestAnimationFrame(() => form.current?.querySelector('[aria-invalid="true"]')?.focus());
            return;
        }
        setEnviando(true);
        let envio = dados;
        try {
            // O cartão novo é salvo na configuração e já vale daqui para frente.
            envio = await ctl.resolver(onSalvarCartao, dados);
        } catch {
            toast({ tipo: "erro", mensagem: "Não foi possível salvar o cartão. Tente de novo." });
            setEnviando(false);
            return;
        }
        const ok = await onSalvar(envio, manter);
        setEnviando(false);
        if (ok && manter) {
            setNome("");
            setValor(0);
            setDescricao("");
            setPagoManual(null);
            ctl.reiniciar();
            setTentou(false);
            requestAnimationFrame(() => form.current?.querySelector("[data-autofocus]")?.focus());
        }
    }

    // Gasto fixo já criado repete por série: a data só muda dentro do próprio mês.
    const travaMes = fixo && editando && periodo
        ? { min: `${periodo.ano}-${String(periodo.mes + 1).padStart(2, "0")}-01`, max: ultimoDiaISO(periodo.ano, periodo.mes) }
        : {};

    return (
        <form
            ref={form}
            className="form"
            noValidate
            onSubmit={(e) => {
                e.preventDefault();
                enviar(false);
            }}
        >
            <Campo id={`${id}-nome`} rotulo="Nome" erro={erros.nome}>
                <input
                    type="text"
                    value={nome}
                    maxLength={80}
                    autoComplete="off"
                    placeholder={fixo ? "Ex.: Aluguel, internet, academia" : "Ex.: Mercado, Uber, farmácia"}
                    data-autofocus
                    onChange={(e) => setNome(e.target.value)}
                />
            </Campo>

            <div className="form__grade">
                <Campo id={`${id}-valor`} rotulo="Valor" erro={erros.valor}>
                    <CampoMoeda value={valor} onChange={setValor} />
                </Campo>

                <Campo
                    id={`${id}-data`}
                    rotulo={fixo && !editando ? "Começa em" : ctl.temCartao && !fixo ? "Data da compra" : "Data"}
                    erro={erros.data}
                    dica={
                        fixo && !editando
                            ? "Repete todo mês, do mês escolhido até dezembro."
                            : ctl.temCartao && !fixo
                                ? "Dia em que você comprou. O mês em que a conta cai está em “Cai em”."
                                : dicaDaData(data, periodo)
                    }
                >
                    <CampoData value={data} onChange={setData} {...travaMes} />
                </Campo>
            </div>

            <CartaoDoLancamento
                id={id}
                ctl={ctl}
                tentou={tentou}
                cartoes={cartoes}
                semCaiEmSemCartao
            />

            <Campo id={`${id}-descricao`} rotulo="Descrição" opcional erro={erros.descricao}>
                <textarea
                    rows={2}
                    maxLength={300}
                    value={descricao}
                    placeholder="O que foi? Ex.: compra do mês, presente da Ana…"
                    onChange={(e) => setDescricao(e.target.value)}
                />
            </Campo>

            <Interruptor
                id={`${id}-pago`}
                rotulo={fixo ? "Já paguei este mês" : "Já está pago"}
                descricao="Não muda o saldo; só mostra o que ainda falta pagar."
                checked={pago}
                onChange={setPagoManual}
            />

            <div className="form__acoes">
                <button type="button" className="btn btn--fantasma" onClick={onCancelar}>Cancelar</button>
                {!editando && (
                    <button type="button" className="btn btn--secundario" disabled={enviando} onClick={() => enviar(true)}>
                        Salvar e novo
                    </button>
                )}
                <button type="submit" className="btn btn--primario" disabled={enviando}>
                    {editando ? "Salvar alterações" : "Adicionar"}
                </button>
            </div>
        </form>
    );
}
