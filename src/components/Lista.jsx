import MovimentoItem from "./MovimentoItem";
import { montarMovimentos, ordenarMovimentos } from "../lib/calculos";

/**
 * Lista de lançamentos de UMA coleção (gastos, fixos, bancos ou extras),
 * do mais recente para o mais antigo.
 */
export default function Lista({ colecao, itens, acoes, mostrarData = true, ordem = "recentes" }) {
    const movimentos = ordenarMovimentos(montarMovimentos(colecao, itens), ordem);

    return (
        <ul className="lista">
            {movimentos.map((mov) => (
                <MovimentoItem key={mov.chave} mov={mov} acoes={acoes} mostrarData={mostrarData} />
            ))}
        </ul>
    );
}
