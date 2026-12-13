import Modal from "./ui/Modal";
import Icone from "./ui/Icone";

const OPCOES = [
    { tipo: "gasto", icone: "saida", titulo: "Gasto", texto: "Compra ou despesa do dia a dia" },
    { tipo: "entrada", icone: "entrada", titulo: "Dinheiro a mais", texto: "Freela, reembolso, valor a receber, horas extras", subtipo: "valor" },
    { tipo: "fixo", icone: "repetir", titulo: "Gasto fixo", texto: "Conta que se repete todo mês" },
    { tipo: "banco", icone: "cartao", titulo: "Banco / cartão", texto: "Fatura, parcela ou dívida" },
];

/** Menu "O que você quer lançar?" (botão + do celular e botão do topo no desktop). */
export default function NovoLancamento({ onEscolher, onFechar }) {
    return (
        <Modal titulo="Novo lançamento" descricao="O que você quer registrar?" onFechar={onFechar}>
            <div className="escolhas">
                {OPCOES.map((op, i) => (
                    <button
                        key={op.tipo}
                        type="button"
                        className={`escolha escolha--${op.tipo}`}
                        data-autofocus={i === 0 ? true : undefined}
                        onClick={() => onEscolher({ tipo: op.tipo, subtipo: op.subtipo })}
                    >
                        <span className="escolha__icone"><Icone nome={op.icone} tamanho={22} /></span>
                        <span className="escolha__texto">
                            <strong>{op.titulo}</strong>
                            <small>{op.texto}</small>
                        </span>
                    </button>
                ))}
            </div>
        </Modal>
    );
}
