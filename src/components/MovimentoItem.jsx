import { useId, useState } from "react";
import Icone from "./ui/Icone";
import { formatarComSinal, formatarBRL } from "../lib/dinheiro";
import { MESES, formatarData, formatarDataCurta, lerMesId } from "../lib/datas";

const ICONE = { gasto: "saida", fixo: "repetir", banco: "cartao", dinheiro: "entrada", hora: "relogio" };

/**
 * Uma linha de lançamento. Toque/clique abre os detalhes (descrição, data,
 * valores somados) e as ações; o selo "Pago / A receber…" muda o status direto.
 */
export default function MovimentoItem({ mov, acoes, mostrarData = false }) {
    const [aberto, setAberto] = useState(false);
    const detalhesId = useId();

    const meta = [mostrarData ? formatarDataCurta(mov.data) : null, mov.detalhe, !mov.afetaSaldo ? "não afeta seu saldo" : null]
        .filter(Boolean)
        .join(" · ");
    const podeSomar = mov.tipo === "saida";
    const ajustes = mov.item.ajustes ?? [];

    return (
        <li className={`mov mov--${mov.tipo} ${mov.concluido ? "mov--concluido" : ""} ${!mov.afetaSaldo ? "mov--neutro" : ""}`}>
            <div className="mov__linha">
                <button
                    type="button"
                    className="mov__corpo"
                    aria-expanded={aberto}
                    aria-controls={detalhesId}
                    onClick={() => setAberto((a) => !a)}
                >
                    <span className={`mov__icone mov__icone--${mov.tipo}`}>
                        <Icone nome={ICONE[mov.natureza]} tamanho={18} />
                    </span>
                    <span className="mov__texto">
                        <span className="mov__titulo">{mov.titulo}</span>
                        {meta && <span className="mov__meta">{meta}</span>}
                    </span>
                    <span className="mov__valor">{formatarComSinal(mov.valor, mov.sinal)}</span>
                </button>

                <button
                    type="button"
                    className={`selo selo--acao selo--${mov.concluido ? "ok" : "pendente"}`}
                    aria-pressed={mov.concluido}
                    title={mov.concluido ? `Marcar como “${mov.rotuloPendente}”` : `Marcar como “${mov.rotuloConcluido}”`}
                    onClick={() => acoes.alternar(mov)}
                >
                    {mov.concluido && <Icone nome="check" tamanho={13} />}
                    {mov.concluido ? mov.rotuloConcluido : mov.rotuloPendente}
                </button>
            </div>

            {aberto && (
                <div id={detalhesId} className="mov__detalhes">
                    <dl className="mov__dados">
                        <div>
                            <dt>{mov.rotuloData ?? "Data"}</dt>
                            <dd>{mov.data ? formatarData(mov.data) : "Sem data — edite para escolher"}</dd>
                        </div>
                        {mov.caiEm && (
                            <div>
                                <dt>Cai em</dt>
                                <dd>{MESES[lerMesId(mov.caiEm).mes]} de {lerMesId(mov.caiEm).ano}</dd>
                            </div>
                        )}
                        {mov.item.origem && (
                            <div>
                                <dt>De quem</dt>
                                <dd>{mov.item.origem}</dd>
                            </div>
                        )}
                        <div className="mov__dados-largo">
                            <dt>Descrição</dt>
                            <dd className={mov.descricao ? "" : "texto-suave"}>{mov.descricao || "Sem descrição"}</dd>
                        </div>
                        {ajustes.length > 0 && (
                            <div className="mov__dados-largo">
                                <dt>Valores somados</dt>
                                <dd>
                                    <ul className="mov__ajustes">
                                        {ajustes.map((a) => (
                                            <li key={a.id}>
                                                <strong>+ {formatarBRL(a.valor)}</strong>
                                                {a.descricao ? ` · ${a.descricao}` : ""} · {formatarDataCurta(a.data)}
                                            </li>
                                        ))}
                                    </ul>
                                </dd>
                            </div>
                        )}
                    </dl>

                    <div className="mov__acoes">
                        <button type="button" className="btn btn--secundario btn--pequeno" onClick={() => acoes.editar(mov)}>
                            <Icone nome="editar" tamanho={16} /> Editar
                        </button>
                        {podeSomar && (
                            <button type="button" className="btn btn--secundario btn--pequeno" onClick={() => acoes.somar(mov)}>
                                <Icone nome="somar" tamanho={16} /> Somar valor
                            </button>
                        )}
                        <button type="button" className="btn btn--perigo-suave btn--pequeno" onClick={() => acoes.remover(mov)}>
                            <Icone nome="lixeira" tamanho={16} /> Remover
                        </button>
                    </div>
                </div>
            )}
        </li>
    );
}
