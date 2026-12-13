import { useMemo } from "react";
import { Link, useOutletContext } from "react-router-dom";
import Icone from "../../components/ui/Icone";
import EstadoVazio from "../../components/ui/EstadoVazio";
import EstadoDoMes from "../../components/EstadoDoMes";
import Resumo from "../../components/Resumo";
import MovimentoItem from "../../components/MovimentoItem";
import { useFeedback } from "../../context/FeedbackContext";
import { ordenarMovimentos } from "../../lib/calculos";
import { MESES, somarMeses } from "../../lib/datas";

export default function Painel() {
    const { resumo, historico, carteira, estado, docExiste, periodo, abrirNovo, acoes, recarregar, movAcoes } = useOutletContext();
    const { toast } = useFeedback();

    const pendencias = useMemo(
        () =>
            ordenarMovimentos(
                historico.filter((m) => m.tipo === "saida" && m.afetaSaldo && !m.concluido),
                "antigos"
            ).slice(0, 5),
        [historico]
    );
    const recentes = historico.slice(0, 6);

    const anterior = somarMeses(periodo.ano, periodo.mes, -1);
    const semFixos = carteira.gastosFixos.length === 0;

    async function copiarFixos() {
        const n = await acoes.copiarFixosDoMesAnterior();
        toast(
            n > 0
                ? `${n} ${n === 1 ? "gasto fixo copiado" : "gastos fixos copiados"} de ${MESES[anterior.mes]}`
                : { tipo: "info", mensagem: `Não havia gastos fixos em ${MESES[anterior.mes]}.` }
        );
    }

    return (
        <EstadoDoMes estado={estado} onTentar={recarregar}>
            {resumo && <Resumo resumo={resumo} periodo={periodo} />}

            {historico.length === 0 ? (
                <EstadoVazio
                    icone="carteira"
                    titulo={`Nada lançado em ${MESES[periodo.mes]} ainda`}
                    texto="Registre gastos, dinheiro a mais e contas para acompanhar o saldo do mês."
                >
                    <button type="button" className="btn btn--primario" onClick={() => abrirNovo()}>
                        <Icone nome="mais" /> Novo lançamento
                    </button>
                    {semFixos && (
                        <button type="button" className="btn btn--secundario" onClick={copiarFixos}>
                            <Icone nome="copiar" /> Copiar gastos fixos de {MESES[anterior.mes]}
                        </button>
                    )}
                </EstadoVazio>
            ) : (
                <div className="duas-colunas duas-colunas--lista">
                    <section className="cartao" aria-labelledby="titulo-pendencias">
                        <header className="cartao__cabecalho">
                            <div>
                                <h2 id="titulo-pendencias" className="cartao__titulo">Falta pagar</h2>
                                <p className="cartao__sub">As próximas contas em aberto</p>
                            </div>
                            <Link to="/wallet/saidas" className="link-seta">Ver saídas <Icone nome="direita" tamanho={16} /></Link>
                        </header>
                        {pendencias.length === 0 ? (
                            <p className="texto-suave">Nenhuma conta em aberto. Bom trabalho!</p>
                        ) : (
                            <ul className="lista">
                                {pendencias.map((mov) => (
                                    <MovimentoItem key={mov.chave} mov={mov} acoes={movAcoes} mostrarData />
                                ))}
                            </ul>
                        )}
                        {semFixos && docExiste && (
                            <button type="button" className="btn btn--fantasma btn--pequeno" onClick={copiarFixos}>
                                <Icone nome="copiar" tamanho={16} /> Copiar gastos fixos de {MESES[anterior.mes]}
                            </button>
                        )}
                    </section>

                    <section className="cartao" aria-labelledby="titulo-recentes">
                        <header className="cartao__cabecalho">
                            <div>
                                <h2 id="titulo-recentes" className="cartao__titulo">Últimas movimentações</h2>
                                <p className="cartao__sub">Com a data de cada uma</p>
                            </div>
                            <Link to="/wallet/historico" className="link-seta">Histórico <Icone nome="direita" tamanho={16} /></Link>
                        </header>
                        <ul className="lista">
                            {recentes.map((mov) => (
                                <MovimentoItem key={mov.chave} mov={mov} acoes={movAcoes} mostrarData />
                            ))}
                        </ul>
                    </section>
                </div>
            )}
        </EstadoDoMes>
    );
}
