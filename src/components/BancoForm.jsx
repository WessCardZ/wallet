import { useId, useRef, useState } from "react";
import Campo from "./ui/Campo";
import CampoMoeda from "./ui/CampoMoeda";
import CampoData from "./ui/CampoData";
import Interruptor from "./ui/Interruptor";
import CartaoDoLancamento from "./CartaoDoLancamento";
import { useCartaoDoLancamento } from "./useCartaoDoLancamento";
import { useFeedback } from "../context/FeedbackContext";
import { temErros, validarBanco } from "../lib/modelo";

/**
 * Compra no cartão / fatura / dívida de banco.
 * Cada cartão cadastrado guarda o dia de fechamento da fatura: comprou antes de
 * fechar, a conta cai num mês; comprou depois, cai no seguinte. O mês pode ser
 * trocado à mão ("Cai em"). Mantém a opção "é minha conta?" da versão original.
 */
export default function BancoForm({ inicial, periodo, dataPadrao, cartoes = [], onSalvarCartao, onSalvar, onCancelar }) {
    const id = useId();
    const { toast } = useFeedback();
    const form = useRef(null);
    const editando = Boolean(inicial);

    const [nome, setNome] = useState(inicial?.nome ?? "");
    const [valor, setValor] = useState(inicial?.valor ?? 0);
    const [data, setData] = useState(inicial?.data ?? dataPadrao);
    const ctl = useCartaoDoLancamento({ inicial, cartoes, periodo, data, sempreCaiEm: true, padrao: "primeiro" });
    const [descricao, setDescricao] = useState(inicial?.descricao ?? "");
    const [ehMeu, setEhMeu] = useState(inicial ? inicial.ehMeu !== false : true);
    const [dono, setDono] = useState(inicial?.dono ?? "");
    const [pago, setPago] = useState(inicial?.pago === true);
    const [tentou, setTentou] = useState(false);
    const [enviando, setEnviando] = useState(false);

    const { cartaoSalvo, criando: criandoCartao } = ctl;
    const nomeFinal = nome.trim() || (criandoCartao ? ctl.novoCartao.nome.trim() : cartaoSalvo?.nome ?? "");
    const dados = {
        nome: nomeFinal,
        descricao: descricao.trim(),
        valor,
        data,
        pago,
        ehMeu,
        dono: ehMeu ? "" : dono.trim(),
        ...ctl.campos(),
    };
    const erros = tentou ? validarBanco(dados) : {};

    async function enviar(manter) {
        setTentou(true);
        if (temErros(validarBanco(dados)) || ctl.novoInvalido()) {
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
            setDono("");
            setPago(false);
            setEhMeu(true);
            ctl.reiniciar();
            setTentou(false);
            requestAnimationFrame(() => form.current?.querySelector("[data-autofocus]")?.focus());
        }
    }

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
            <CartaoDoLancamento
                id={id}
                ctl={ctl}
                tentou={tentou}
                cartoes={cartoes}
                rotulo="Cartão / banco"
                rotuloSemBanco="Sem banco (outro / sem fechamento)"
            />

            <Campo
                id={`${id}-nome`}
                rotulo={cartaoSalvo || criandoCartao ? "O que foi?" : "Nome"}
                opcional={Boolean(cartaoSalvo || criandoCartao)}
                erro={erros.nome}
            >
                <input
                    type="text"
                    value={nome}
                    maxLength={80}
                    autoComplete="off"
                    placeholder={cartaoSalvo || criandoCartao ? "Ex.: Tênis, fatura, parcela 3/10" : "Ex.: Cartão da loja, empréstimo"}
                    data-autofocus
                    onChange={(e) => setNome(e.target.value)}
                />
            </Campo>

            <div className="form__grade">
                <Campo id={`${id}-valor`} rotulo="Valor" erro={erros.valor}>
                    <CampoMoeda value={valor} onChange={setValor} />
                </Campo>
                <Campo id={`${id}-data`} rotulo="Data da compra" erro={erros.data}>
                    <CampoData value={data} onChange={(v) => { setData(v); }} />
                </Campo>
            </div>

            <Campo id={`${id}-descricao`} rotulo="Descrição" opcional erro={erros.descricao}>
                <textarea
                    rows={2}
                    maxLength={300}
                    value={descricao}
                    placeholder="Ex.: parcela 3/10 da geladeira"
                    onChange={(e) => setDescricao(e.target.value)}
                />
            </Campo>

            <Interruptor
                id={`${id}-meu`}
                rotulo="É a minha conta"
                descricao="Desligado = conta de outra pessoa; não desconta do seu saldo."
                checked={ehMeu}
                onChange={setEhMeu}
            />

            {!ehMeu && (
                <Campo id={`${id}-dono`} rotulo="De quem é a conta?" erro={erros.dono}>
                    <input
                        type="text"
                        value={dono}
                        maxLength={60}
                        autoComplete="off"
                        placeholder="Ex.: Ana"
                        onChange={(e) => setDono(e.target.value)}
                    />
                </Campo>
            )}

            <Interruptor
                id={`${id}-pago`}
                rotulo="Já está pago"
                descricao="Não muda o saldo; só mostra o que ainda falta pagar."
                checked={pago}
                onChange={setPago}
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
