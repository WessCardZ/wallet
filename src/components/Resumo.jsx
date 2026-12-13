import Icone from "./ui/Icone";
import { formatarBRL } from "../lib/dinheiro";
import { MESES } from "../lib/datas";

function Barra({ proporcao, tom = "marca" }) {
    const pct = Math.max(0, Math.min(1, proporcao || 0)) * 100;
    return (
        <span className={`barra barra--${tom}`} aria-hidden="true">
            <span className="barra__preenchimento" style={{ width: `${pct}%` }} />
        </span>
    );
}

function Indicador({ rotulo, valor, nota, tom, barra }) {
    return (
        <article className="indicador">
            <p className="indicador__rotulo">{rotulo}</p>
            <p className={`indicador__valor ${tom ? `texto-${tom}` : ""}`}>{valor}</p>
            {barra !== undefined && <Barra proporcao={barra} tom="positivo" />}
            {nota && <p className="indicador__nota">{nota}</p>}
        </article>
    );
}

function Quebra({ titulo, icone, tom, total, linhas }) {
    return (
        <section className="cartao quebra" aria-label={titulo}>
            <header className="quebra__cabecalho">
                <h2 className="cartao__titulo">
                    <span className={`quebra__icone quebra__icone--${tom}`}><Icone nome={icone} tamanho={16} /></span>
                    {titulo}
                </h2>
                <strong className={`texto-${tom}`}>{formatarBRL(total)}</strong>
            </header>
            <ul className="quebra__linhas">
                {linhas.map((l) => (
                    <li key={l.rotulo}>
                        <div className="quebra__linha">
                            <span>
                                {l.rotulo}
                                {l.nota && <small> {l.nota}</small>}
                            </span>
                            <span className={l.valor === 0 ? "texto-suave" : ""}>{formatarBRL(l.valor)}</span>
                        </div>
                        <Barra proporcao={total > 0 ? l.valor / total : 0} tom={tom} />
                    </li>
                ))}
            </ul>
        </section>
    );
}

const dias = (n) => `${n} ${n === 1 ? "dia" : "dias"}`;

/**
 * Projeção: o que foi trabalhado neste mês cai no mês seguinte. Mostra a estimativa
 * do mês inteiro (menos as folgas marcadas) e o que já foi lançado para lá.
 */
function Projecao({ p, pj }) {
    const temExtras = p.horasExtras > 0 || p.dinheiroExtra > 0;
    return (
        <section className="cartao projecao" aria-label={`Projeção para ${MESES[p.mes]}`}>
            <header className="cartao__cabecalho">
                <div>
                    <h2 className="cartao__titulo">
                        <Icone nome="calendario" tamanho={18} /> Cai em {MESES[p.mes]}
                    </h2>
                    <p className="cartao__sub">
                        {pj
                            ? `O que você trabalha em ${MESES[p.trabalhoMes]} só entra em ${MESES[p.mes]}.`
                            : `Seu salário de ${MESES[p.mes]}.`}
                    </p>
                </div>
                <strong className={p.sobra < 0 ? "texto-negativo" : "texto-positivo"}>{formatarBRL(p.sobra)}</strong>
            </header>

            <dl className="projecao__linhas">
                <div>
                    <dt>
                        {pj ? `Trabalho de ${MESES[p.trabalhoMes]}` : "Salário"}
                        {pj && <small> {dias(p.diasTrabalhados)} no mês</small>}
                    </dt>
                    <dd>{formatarBRL(p.receitaBase)}</dd>
                </div>
                {temExtras && (
                    <div>
                        <dt>Horas extras e dinheiro a mais já lançados</dt>
                        <dd>{formatarBRL(p.horasExtras + p.dinheiroExtra)}</dd>
                    </div>
                )}
                <div>
                    <dt>
                        Saídas já lançadas para {MESES[p.mes]}
                        <small> fixos, gastos e cartão</small>
                    </dt>
                    <dd className="texto-negativo">− {formatarBRL(p.saidasLancadas)}</dd>
                </div>
                <div className="projecao__total">
                    <dt>Sobra prevista em {MESES[p.mes]}</dt>
                    <dd>{formatarBRL(p.sobra)}</dd>
                </div>
            </dl>

            <p className="nota-info">
                <Icone nome="info" tamanho={16} />
                <span>
                    {pj
                        ? `Estimativa com o mês de ${MESES[p.trabalhoMes]} inteiro, menos as folgas que você marcou. `
                        : ""}
                    Vai mudando conforme você lança as contas de {MESES[p.mes]}.
                </span>
            </p>
        </section>
    );
}

/**
 * Cabeçalho do painel: a sobra do mês em destaque, de onde vem e para onde vai o
 * dinheiro que CAI neste mês, e a projeção do mês seguinte. O "dinheiro a mais"
 * aparece em linha própria, separado do salário.
 */
export default function Resumo({ resumo, periodo }) {
    const negativo = resumo.saldo < 0;
    const pj = resumo.tipo === "pj";
    const mesNome = MESES[periodo.mes];
    const trabalho = resumo.trabalho;

    return (
        <>
            <section className="resumo" aria-label="Resumo do mês">
                <article className={`saldo ${negativo ? "saldo--negativo" : ""}`}>
                    <p className="saldo__rotulo">Sobra de {mesNome}</p>
                    <p className="saldo__valor">{formatarBRL(resumo.saldo)}</p>

                    {negativo ? (
                        <p className="saldo__nota saldo__nota--alerta">
                            <Icone nome="info" tamanho={16} /> O que sai em {mesNome} passa do que entra em {formatarBRL(Math.abs(resumo.saldo))}.
                        </p>
                    ) : resumo.aReceber > 0 ? (
                        <p className="saldo__nota">
                            Confirmado <strong>{formatarBRL(resumo.saldoConfirmado)}</strong> · ainda a receber{" "}
                            <strong>{formatarBRL(resumo.aReceber)}</strong>
                        </p>
                    ) : (
                        <p className="saldo__nota">
                            {pj
                                ? `Salário do trabalho de ${MESES[trabalho.mes]} (${dias(trabalho.dias)}), menos o que sai em ${mesNome}.`
                                : `Salário, menos o que sai em ${mesNome}.`}
                        </p>
                    )}

                    <div className="saldo__fluxo">
                        <div className="fluxo fluxo--entrada">
                            <span className="fluxo__icone"><Icone nome="entrada" tamanho={16} /></span>
                            <span>
                                <small>Entra em {mesNome}</small>
                                <strong>{formatarBRL(resumo.entradas)}</strong>
                            </span>
                        </div>
                        <div className="fluxo fluxo--saida">
                            <span className="fluxo__icone"><Icone nome="saida" tamanho={16} /></span>
                            <span>
                                <small>Sai em {mesNome}</small>
                                <strong>{formatarBRL(resumo.gastos)}</strong>
                            </span>
                        </div>
                    </div>
                </article>

                <div className="indicadores">
                    <Indicador
                        rotulo="Já pago"
                        valor={formatarBRL(resumo.pago)}
                        barra={resumo.progressoPago}
                        nota={`${Math.round(resumo.progressoPago * 100)}% do que sai`}
                    />
                    <Indicador
                        rotulo="Falta pagar"
                        valor={formatarBRL(resumo.pendente)}
                        nota={resumo.pendente > 0 ? "ainda em aberto" : "tudo em dia"}
                    />
                    {pj ? (
                        <Indicador
                            rotulo="Dias trabalhados"
                            valor={String(trabalho.dias)}
                            nota={`em ${MESES[trabalho.mes]}, pagos agora`}
                        />
                    ) : (
                        <Indicador
                            rotulo="Confirmado"
                            valor={formatarBRL(resumo.saldoConfirmado)}
                            nota="sem o que ainda vai receber"
                        />
                    )}
                    <Indicador
                        rotulo="A receber"
                        valor={formatarBRL(resumo.aReceber)}
                        nota={resumo.aReceber > 0 ? "entradas extras pendentes" : "nada pendente"}
                    />
                </div>
            </section>

            <div className="duas-colunas">
                <Quebra
                    titulo={`Entra em ${mesNome}`}
                    icone="entrada"
                    tom="positivo"
                    total={resumo.entradas}
                    linhas={[
                        {
                            rotulo: pj ? `Trabalho de ${MESES[trabalho.mes]}` : "Salário",
                            nota: pj ? dias(trabalho.dias) : undefined,
                            valor: resumo.receitaBase,
                        },
                        { rotulo: "Horas extras", valor: resumo.horasExtras },
                        {
                            rotulo: "Dinheiro a mais",
                            nota: resumo.aReceber > 0 ? `(${formatarBRL(resumo.aReceber)} a receber)` : undefined,
                            valor: resumo.dinheiroExtra,
                        },
                    ]}
                />
                <Quebra
                    titulo={`Sai em ${mesNome}`}
                    icone="saida"
                    tom="negativo"
                    total={resumo.gastos}
                    linhas={[
                        { rotulo: "Gastos fixos", valor: resumo.gastosFixos },
                        { rotulo: "Gastos do mês", valor: resumo.gastosVariaveis },
                        { rotulo: "Cartão e bancos", nota: "faturas deste mês", valor: resumo.gastosBancos },
                    ]}
                />
            </div>

            {resumo.projecao.carregada && <Projecao p={resumo.projecao} pj={pj} />}
        </>
    );
}
