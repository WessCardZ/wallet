import Modal from "./ui/Modal";
import GastoForm from "./GastoForm";
import BancoForm from "./BancoForm";
import ExtraForm from "./ExtraForm";
import { useFeedback } from "../context/FeedbackContext";
import { dataPadraoParaMes, MESES, lerMesId } from "../lib/datas";

export const COLECAO_DO_TIPO = {
    gasto: "gastos",
    fixo: "gastosFixos",
    banco: "bancos",
    entrada: "extras",
};

export const TIPO_DA_COLECAO = {
    gastos: "gasto",
    gastosFixos: "fixo",
    bancos: "banco",
    extras: "entrada",
};

const TITULOS = {
    gasto: ["Novo gasto", "Editar gasto"],
    fixo: ["Novo gasto fixo", "Editar gasto fixo"],
    banco: ["Nova compra ou fatura", "Editar compra ou fatura"],
    entrada: ["Nova entrada", "Editar entrada"],
};

const AVISOS = {
    gasto: ["Gasto adicionado", "Gasto atualizado"],
    fixo: ["Gasto fixo criado", "Gasto fixo atualizado"],
    banco: ["Banco / cartão adicionado", "Banco / cartão atualizado"],
    entrada: ["Entrada adicionada", "Entrada atualizada"],
};

/**
 * Janela de criar/editar lançamento. A data escolhida decide em qual mês o
 * lançamento é gravado; quando é outro mês que o da tela, avisa onde foi parar
 * e oferece ir até lá.
 */
export default function LancamentoModal({ pedido, periodo, cartoes = [], onSalvarCartao, acoes, onFechar, onIrParaMes }) {
    const { toast } = useFeedback();
    const { tipo, item, subtipo } = pedido;
    const colecao = COLECAO_DO_TIPO[tipo];
    const editando = Boolean(item);
    const dataPadrao = dataPadraoParaMes(periodo.ano, periodo.mes);

    async function salvar(dados, manter) {
        let r;
        if (editando) r = await acoes.atualizar(colecao, item.id, dados);
        else if (tipo === "fixo") r = await acoes.adicionarFixo(dados);
        else r = await acoes.adicionar(colecao, dados);

        if (!r?.ok) return false;

        let mensagem = AVISOS[tipo][editando ? 1 : 0];
        if (tipo === "fixo" && !editando && r.meses > 1) mensagem = `Gasto fixo criado em ${r.meses} meses`;

        if (r.foraDoMes) {
            const { ano, mes } = lerMesId(r.mesIdAlvo);
            toast({
                mensagem: `${mensagem} em ${MESES[mes]} de ${ano}`,
                acao: { rotulo: "Ver mês", onClick: () => onIrParaMes(ano, mes) },
            });
        } else {
            toast(mensagem);
        }

        if (!manter) onFechar();
        return true;
    }

    const comum = {
        inicial: item,
        periodo,
        dataPadrao,
        onSalvar: salvar,
        onCancelar: onFechar,
    };

    return (
        <Modal
            titulo={TITULOS[tipo][editando ? 1 : 0]}
            descricao={
                tipo === "fixo" && !editando
                    ? "Cria o gasto em cada mês, do mês escolhido até dezembro."
                    : tipo === "fixo"
                        ? "A alteração vale só para este mês."
                        : undefined
            }
            onFechar={onFechar}
        >
            {tipo === "gasto" && <GastoForm modo="gasto" cartoes={cartoes} onSalvarCartao={onSalvarCartao} {...comum} />}
            {tipo === "fixo" && <GastoForm modo="fixo" cartoes={cartoes} onSalvarCartao={onSalvarCartao} {...comum} />}
            {tipo === "banco" && <BancoForm cartoes={cartoes} onSalvarCartao={onSalvarCartao} {...comum} />}
            {tipo === "entrada" && <ExtraForm subtipoInicial={subtipo} {...comum} />}
        </Modal>
    );
}

