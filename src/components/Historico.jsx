import { useMemo, useState } from "react";
import Icone from "./ui/Icone";
import Segmentado from "./ui/Segmentado";
import EstadoVazio from "./ui/EstadoVazio";
import MovimentoItem from "./MovimentoItem";
import { BancoAno, BancoChips, BancoResumo, EscopoDoPeriodo } from "./PorBanco";
import { useAnoCarteiras } from "../hooks/useAnoCarteiras";
import { SEM_BANCO, TODOS, totaisDoAno, totaisPorBanco } from "../lib/porBanco";
import {
    FILTROS_PADRAO, agruparPorDia, filtrarHistorico, totaisDosMovimentos,
} from "../lib/calculos";
import { formatarBRL, formatarComSinal } from "../lib/dinheiro";
import { MESES, formatarData, hojeISO, mesIdDe, rotuloDia } from "../lib/datas";

/**
 * Histórico do mês: o que aconteceu, quanto foi, a descrição e quando.
 * Agrupado por dia (do mais recente para o mais antigo) com filtros simples.
 */
export default function Historico({ movimentos, acoes, periodo, onNovo, carteira, cartoes = [], uid, onIrParaMes, bancoEscolhido = TODOS, onBanco, escopo = "mes", onEscopo }) {
    // `bancoEscolhido` e `escopo` ("mes" | "ano") vêm da página: assim a escolha sobrevive à troca de mês.
    const [filtros, setFiltros] = useState(FILTROS_PADRAO);
    const atualizar = (parcial) => setFiltros((f) => ({ ...f, ...parcial }));

    // Totais por banco (do mês) e, só quando pedido, do ano inteiro.
    const totaisBanco = useMemo(() => totaisPorBanco(carteira, cartoes), [carteira, cartoes]);
    const temBancos = cartoes.length > 0;
    const verAno = temBancos && escopo === "ano";
    const ano = useAnoCarteiras({ uid, ano: periodo.ano, ativo: verAno });
    const mesAtualId = mesIdDe(periodo.ano, periodo.mes);
    const dadosAno = useMemo(
        // O mês aberto vem da tela (já com o que acabou de ser editado), os outros do Firestore.
        () => totaisDoAno({ ...ano.meses, [mesAtualId]: carteira }, cartoes, periodo.ano),
        [ano.meses, carteira, cartoes, periodo.ano, mesAtualId]
    );
    // Se o cartão escolhido for removido, volta para "Todos".
    const bancoValido = bancoEscolhido === TODOS || bancoEscolhido === SEM_BANCO || cartoes.some((c) => c.id === bancoEscolhido);
    const banco = bancoValido ? bancoEscolhido : TODOS;
    const valoresChips = useMemo(() => {
        if (verAno) {
            return {
                [TODOS]: dadosAno.acumulado.geral,
                [SEM_BANCO]: dadosAno.acumulado.semBanco,
                ...dadosAno.acumulado.bancos,
            };
        }
        return {
            [TODOS]: totaisBanco.geral,
            [SEM_BANCO]: totaisBanco.semBanco.total,
            ...Object.fromEntries(totaisBanco.bancos.map((b) => [b.cartao.id, b.total])),
        };
    }, [verAno, dadosAno, totaisBanco]);

    const filtrados = useMemo(() => filtrarHistorico(movimentos, { ...filtros, banco }), [movimentos, filtros, banco]);
    const totais = useMemo(() => totaisDosMovimentos(filtrados), [filtrados]);
    const agrupado = filtros.ordem !== "maior";
    const grupos = useMemo(() => (agrupado ? agruparPorDia(filtrados) : []), [agrupado, filtrados]);
    const hoje = hojeISO();

    const filtrando = banco !== TODOS || filtros.tipo !== "todos" || filtros.status !== "todos" || filtros.busca.trim() !== "";

    if (movimentos.length === 0 && !temBancos) {
        return (
            <EstadoVazio
                icone="historico"
                titulo={`Nenhuma movimentação em ${MESES[periodo.mes]}`}
                texto="Tudo o que você lançar neste mês — entradas, dinheiro a mais e gastos — aparece aqui, com data e descrição."
            >
                <button type="button" className="btn btn--primario" onClick={onNovo}>
                    <Icone nome="mais" /> Novo lançamento
                </button>
            </EstadoVazio>
        );
    }

    return (
        <div className="historico">
            <p className="nota-info">
                <Icone nome="info" tamanho={16} />
                <span>
                    Tudo o que cai em {MESES[periodo.mes]}. A data de cada item é a de quando aconteceu
                    (compra no cartão, dia trabalhado), por isso pode ser de outro mês.
                </span>
            </p>

            {temBancos && (
                <section className="por-banco" aria-label="Totais por banco ou cartão">
                    <div className="por-banco__topo">
                        <h2 className="por-banco__titulo">Por banco / cartão</h2>
                        <EscopoDoPeriodo value={escopo} onChange={onEscopo} />
                    </div>
                    <BancoChips cartoes={cartoes} valor={banco} onChange={onBanco} valores={valoresChips} />
                    {verAno ? (
                        <BancoAno
                            grupo={banco}
                            cartoes={cartoes}
                            dadosAno={dadosAno}
                            ano={periodo.ano}
                            estado={ano.estado}
                            falhas={ano.falhas}
                            mesAtual={mesAtualId}
                            onRecarregar={ano.recarregar}
                            onMudarAno={(d) => onIrParaMes(periodo.ano + d, periodo.mes)}
                            onEscolherMes={(m) => {
                                onEscopo("mes");
                                onIrParaMes(periodo.ano, m);
                            }}
                        />
                    ) : (
                        <BancoResumo grupo={banco} cartoes={cartoes} totais={totaisBanco} periodo={periodo} />
                    )}
                </section>
            )}

            {verAno ? null : (
            <>
            <section className="filtros" aria-label="Filtros do histórico">
                {banco === TODOS && (
                <Segmentado
                    rotulo="Tipo"
                    value={filtros.tipo}
                    onChange={(tipo) => atualizar({ tipo })}
                    opcoes={[
                        { valor: "todos", rotulo: "Tudo" },
                        { valor: "entradas", rotulo: "Entradas", icone: "entrada" },
                        { valor: "saidas", rotulo: "Saídas", icone: "saida" },
                    ]}
                />
                )}

                <div className="filtros__linha">
                    <label className="busca">
                        <Icone nome="busca" tamanho={18} />
                        <input
                            type="search"
                            value={filtros.busca}
                            placeholder="Buscar lançamento…"
                            aria-label="Buscar no histórico"
                            onChange={(e) => atualizar({ busca: e.target.value })}
                        />
                    </label>

                    <select
                        aria-label="Filtrar por situação"
                        value={filtros.status}
                        onChange={(e) => atualizar({ status: e.target.value })}
                    >
                        <option value="todos">Toda situação</option>
                        <option value="pendentes">Pendentes (a pagar / a receber)</option>
                        <option value="concluidos">Concluídos (pagos / recebidos)</option>
                    </select>

                    <select
                        aria-label="Ordenar por"
                        value={filtros.ordem}
                        onChange={(e) => atualizar({ ordem: e.target.value })}
                    >
                        <option value="recentes">Mais recentes</option>
                        <option value="antigos">Mais antigos</option>
                        <option value="maior">Maior valor</option>
                    </select>
                </div>
            </section>

            <section className="totais" aria-label="Totais do que está na tela" aria-live="polite">
                <span className="totais__contagem">
                    {totais.quantidade} {totais.quantidade === 1 ? "movimentação" : "movimentações"}
                </span>
                {banco === TODOS && (
                <span className="totais__item texto-positivo">
                    <Icone nome="entrada" tamanho={14} /> {formatarBRL(totais.entradas)}
                </span>
                )}
                <span className="totais__item texto-negativo">
                    <Icone nome="saida" tamanho={14} /> {formatarBRL(totais.saidas)}
                </span>
                {banco === TODOS && (
                <strong className={`totais__saldo ${totais.saldo < 0 ? "texto-negativo" : ""}`}>
                    Saldo {formatarComSinal(Math.abs(totais.saldo), totais.saldo > 0 ? 1 : totais.saldo < 0 ? -1 : 0)}
                </strong>
                )}
            </section>

            {filtrados.length === 0 ? (
                <EstadoVazio icone="busca" titulo="Nada encontrado" texto="Nenhuma movimentação combina com esses filtros.">
                    {filtrando && (
                        <button type="button" className="btn btn--secundario" onClick={() => { setFiltros(FILTROS_PADRAO); onBanco(TODOS); }}>
                            Limpar filtros
                        </button>
                    )}
                </EstadoVazio>
            ) : agrupado ? (
                grupos.map((g) => (
                    <section key={g.chave} className="dia">
                        <header className="dia__cabecalho">
                            <h2 className="dia__titulo">
                                {rotuloDia(g.data, hoje)}
                                {g.data && <small> · {formatarData(g.data)}</small>}
                            </h2>
                            <span className={`dia__saldo ${g.saldo < 0 ? "texto-negativo" : g.saldo > 0 ? "texto-positivo" : "texto-suave"}`}>
                                {formatarComSinal(Math.abs(g.saldo), g.saldo > 0 ? 1 : g.saldo < 0 ? -1 : 0)}
                            </span>
                        </header>
                        <ul className="lista">
                            {g.itens.map((mov) => (
                                <MovimentoItem key={mov.chave} mov={mov} acoes={acoes} />
                            ))}
                        </ul>
                    </section>
                ))
            ) : (
                <ul className="lista">
                    {filtrados.map((mov) => (
                        <MovimentoItem key={mov.chave} mov={mov} acoes={acoes} mostrarData />
                    ))}
                </ul>
            )}
            </>
            )}
        </div>
    );
}
