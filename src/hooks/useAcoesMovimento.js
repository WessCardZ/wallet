import { useMemo } from "react";
import { useFeedback } from "../context/FeedbackContext";

/**
 * Ações de uma linha de lançamento (marcar pago/recebido, editar, remover,
 * somar valor), já com confirmação e aviso visual. Usado pela Lista e pelo
 * Histórico para que o comportamento seja idêntico nos dois lugares.
 */
export default function useAcoesMovimento({ acoes, abrirEditar, abrirSomar }) {
    const { toast, confirmar, escolher } = useFeedback();

    return useMemo(
        () => ({
            alternar: (mov) => acoes.alternarConcluido(mov.colecao, mov.id),

            editar: (mov) => abrirEditar(mov),

            somar: (mov) => abrirSomar(mov),

            remover: async (mov) => {
                // Gasto fixo existe em vários meses: pergunta o alcance (antes era um prompt() "1/2").
                if (mov.colecao === "gastosFixos") {
                    const escopo = await escolher({
                        titulo: `Remover “${mov.titulo}”?`,
                        mensagem: "Este gasto fixo se repete em outros meses.",
                        opcoes: [
                            { valor: "mes", rotulo: "Só este mês", descricao: "Os outros meses continuam como estão." },
                            { valor: "adiante", rotulo: "Deste mês em diante", descricao: "Remove também dos meses seguintes.", perigo: true },
                        ],
                    });
                    if (!escopo) return;
                    if (await acoes.removerFixo(mov.id, escopo)) {
                        toast(escopo === "mes" ? "Gasto fixo removido deste mês" : "Gasto fixo removido deste mês em diante");
                    }
                    return;
                }

                const ok = await confirmar({
                    titulo: `Remover “${mov.titulo}”?`,
                    mensagem: "Essa ação não pode ser desfeita.",
                    confirmar: "Remover",
                    perigo: true,
                });
                if (!ok) return;
                if (await acoes.remover(mov.colecao, mov.id)) toast("Lançamento removido");
            },
        }),
        [acoes, abrirEditar, abrirSomar, toast, confirmar, escolher]
    );
}
