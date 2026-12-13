import { useId, useState } from "react";
import Modal from "./ui/Modal";
import Campo from "./ui/Campo";
import CampoMoeda from "./ui/CampoMoeda";
import { formatarBRL } from "../lib/dinheiro";
import { useFeedback } from "../context/FeedbackContext";

/**
 * "+ Somar valor": acrescenta ao total de um gasto/banco (ex.: mais uma compra
 * no cartão) guardando o que foi, para ficar rastreável no item.
 */
export default function SomarValorModal({ mov, acoes, onFechar }) {
    const id = useId();
    const { toast } = useFeedback();
    const [valor, setValor] = useState(0);
    const [descricao, setDescricao] = useState("");
    const [erro, setErro] = useState("");
    const [enviando, setEnviando] = useState(false);

    async function enviar(e) {
        e.preventDefault();
        if (!(valor > 0)) {
            setErro("Informe um valor maior que zero.");
            return;
        }
        setEnviando(true);
        const ok = await acoes.somarValor(mov.colecao, mov.id, valor, descricao);
        setEnviando(false);
        if (ok) {
            toast(`${formatarBRL(valor)} somados a “${mov.titulo}”`);
            onFechar();
        }
    }

    return (
        <Modal
            titulo="Somar valor"
            descricao={`“${mov.titulo}” hoje está em ${formatarBRL(mov.valor)}.`}
            largura="sm"
            onFechar={onFechar}
        >
            <form className="form" noValidate onSubmit={enviar}>
                <Campo id={`${id}-valor`} rotulo="Valor a somar" erro={erro}>
                    <CampoMoeda
                        value={valor}
                        onChange={(v) => {
                            setValor(v);
                            setErro("");
                        }}
                        data-autofocus
                    />
                </Campo>
                <Campo id={`${id}-desc`} rotulo="O que foi?" opcional>
                    <input
                        type="text"
                        value={descricao}
                        maxLength={120}
                        autoComplete="off"
                        placeholder="Ex.: lanche, presente"
                        onChange={(e) => setDescricao(e.target.value)}
                    />
                </Campo>
                <p className="form__previa">
                    Novo total: <strong>{formatarBRL(mov.valor + valor)}</strong>
                </p>
                <div className="form__acoes">
                    <button type="button" className="btn btn--fantasma" onClick={onFechar}>Cancelar</button>
                    <button type="submit" className="btn btn--primario" disabled={enviando}>Somar</button>
                </div>
            </form>
        </Modal>
    );
}
