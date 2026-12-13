import { useId, useState } from "react";
import Modal from "./ui/Modal";
import CartaoCampos from "./CartaoCampos";
import { temErros, validarCartao } from "../lib/modelo";

/** Cadastrar ou editar um cartão (nome do banco + fechamento da fatura). */
export default function CartaoModal({ inicial, onSalvar, onFechar }) {
    const id = useId();
    const [valor, setValor] = useState({
        nome: inicial?.nome ?? "",
        diaFechamento: inicial?.diaFechamento ?? "",
        vence: inicial?.vence ?? "seguinte",
    });
    const [tentou, setTentou] = useState(false);
    const [enviando, setEnviando] = useState(false);
    const erros = tentou ? validarCartao(valor) : {};

    async function enviar(e) {
        e.preventDefault();
        setTentou(true);
        if (temErros(validarCartao(valor))) return;
        setEnviando(true);
        try {
            await onSalvar({ ...inicial, ...valor, nome: valor.nome.trim() });
            onFechar();
        } catch {
            // quem chamou já avisou do erro; a janela fica aberta para tentar de novo
        } finally {
            setEnviando(false);
        }
    }

    return (
        <Modal
            titulo={inicial ? "Editar cartão" : "Novo cartão"}
            descricao="O dia de fechamento decide em qual mês cada compra cai."
            onFechar={onFechar}
        >
            <form className="form" noValidate onSubmit={enviar}>
                <CartaoCampos id={id} valor={valor} onChange={(patch) => setValor((v) => ({ ...v, ...patch }))} erros={erros} />
                <div className="form__acoes">
                    <button type="button" className="btn btn--fantasma" onClick={onFechar}>Cancelar</button>
                    <button type="submit" className="btn btn--primario" disabled={enviando}>
                        {inicial ? "Salvar alterações" : "Adicionar cartão"}
                    </button>
                </div>
            </form>
        </Modal>
    );
}
