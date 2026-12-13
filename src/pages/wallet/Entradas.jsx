import { Link, useOutletContext } from "react-router-dom";
import Icone from "../../components/ui/Icone";
import EstadoVazio from "../../components/ui/EstadoVazio";
import EstadoDoMes from "../../components/EstadoDoMes";
import Lista from "../../components/Lista";
import { formatarBRL } from "../../lib/dinheiro";
import { MESES } from "../../lib/datas";

export default function Entradas() {
    const { carteira, resumo, config, estado, recarregar, abrirNovo, movAcoes, periodo } = useOutletContext();
    const pj = config.tipo === "pj";

    return (
        <EstadoDoMes estado={estado} onTentar={recarregar}>
            <div className="pilha">
                {resumo && (
                    <section className="cartao cartao--destaque" aria-label="Receita base">
                        <div className="base">
                            <div>
                                <p className="indicador__rotulo">
                                    {pj ? `Trabalho de ${MESES[resumo.trabalho.mes]}, pago em ${MESES[periodo.mes]}` : `Salário · ${MESES[periodo.mes]}`}
                                </p>
                                <p className="base__valor">{formatarBRL(resumo.receitaBase)}</p>
                                <p className="cartao__sub">
                                    {pj
                                        ? `${resumo.trabalho.dias} dias × ${config.horasDia}h${config.minutosDia ? `${config.minutosDia}min` : ""} × ${formatarBRL(config.valorHora)}/h`
                                        : "Valor fixo mensal"}
                                </p>
                            </div>
                            <Link to="/wallet/configuracoes" className="btn btn--fantasma btn--pequeno">
                                <Icone nome="editar" tamanho={16} /> Ajustar
                            </Link>
                        </div>
                        <p className="nota-info">
                            <Icone nome="info" tamanho={16} />
                            {pj
                                ? `O salário de ${MESES[periodo.mes]} é o trabalho de ${MESES[resumo.trabalho.mes]}. O que você trabalha em ${MESES[periodo.mes]} cai no mês seguinte.`
                                : "A receita base fica separada do que entra a mais."}
                        </p>
                    </section>
                )}

                <section className="cartao">
                    <header className="cartao__cabecalho">
                        <div>
                            <h2 className="cartao__titulo">Dinheiro a mais e horas extras</h2>
                            {resumo && (
                                <p className="cartao__sub">
                                    <strong>{formatarBRL(resumo.dinheiroExtra + resumo.horasExtras)}</strong> caem em {MESES[periodo.mes]}
                                    {resumo.aReceber > 0 && <> · <strong>{formatarBRL(resumo.aReceber)}</strong> a receber</>}
                                </p>
                            )}
                        </div>
                        <div className="cartao__acoes">
                            <button type="button" className="btn btn--primario btn--pequeno" onClick={() => abrirNovo("entrada", { subtipo: "valor" })}>
                                <Icone nome="mais" tamanho={16} /> Dinheiro a mais
                            </button>
                            <button type="button" className="btn btn--secundario btn--pequeno" onClick={() => abrirNovo("entrada", { subtipo: "hora" })}>
                                <Icone nome="relogio" tamanho={16} /> Horas extras
                            </button>
                        </div>
                    </header>

                    {carteira.extras.length === 0 ? (
                        <EstadoVazio
                            icone="entrada"
                            titulo={`Nada extra caindo em ${MESES[periodo.mes]}`}
                            texto="Freela, reembolso, “vou receber X de fulano”… Registre aqui para subir o saldo sem misturar com o salário. Horas extras trabalhadas no mês anterior também aparecem aqui."
                        />
                    ) : (
                        <Lista colecao="extras" itens={carteira.extras} acoes={movAcoes} />
                    )}
                </section>
            </div>
        </EstadoDoMes>
    );
}
