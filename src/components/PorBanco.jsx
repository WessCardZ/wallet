import Icone from "./ui/Icone";
import Segmentado from "./ui/Segmentado";
import { explicarCartao } from "./CartaoCampos";
import { SEM_BANCO, TODOS, acumuladoDoGrupo, totalDoGrupo, valorDaLinha } from "../lib/porBanco";
import { formatarBRL } from "../lib/dinheiro";
import { MESES } from "../lib/datas";

/** Nome do grupo escolhido no filtro. */
export function nomeDoGrupo(grupo, cartoes) {
    if (grupo === TODOS) return "Todos os gastos";
    if (grupo === SEM_BANCO) return "Sem banco";
    return cartoes.find((c) => c.id === grupo)?.nome ?? "Banco";
}

/** Mês | Ano. */
export function EscopoDoPeriodo({ value, onChange }) {
    return (
        <Segmentado
            rotulo="Período dos totais"
            value={value}
            onChange={onChange}
            opcoes={[
                { valor: "mes", rotulo: "Este mês" },
                { valor: "ano", rotulo: "Ano" },
            ]}
        />
    );
}

/**
 * Atalhos "Todos · Sem banco · cada cartão", cada um com o seu total.
 * `valores` = { [grupo]: total } (do mês ou do ano, conforme o escopo).
 */
export function BancoChips({ cartoes, valor, onChange, valores }) {
    const opcoes = [
        { id: TODOS, rotulo: "Todos" },
        { id: SEM_BANCO, rotulo: "Sem banco" },
        ...cartoes.map((c) => ({ id: c.id, rotulo: c.nome })),
    ];
    return (
        <div className="bancos-chips" role="group" aria-label="Filtrar por banco ou cartão">
            {opcoes.map((o) => (
                <button
                    key={o.id}
                    type="button"
                    className="chip-banco"
                    aria-pressed={valor === o.id}
                    onClick={() => onChange(o.id)}
                >
                    <span className="chip-banco__nome">
                        {o.id !== TODOS && o.id !== SEM_BANCO && <Icone nome="cartao" tamanho={14} />}
                        {o.rotulo}
                    </span>
                    <span className="chip-banco__valor">{formatarBRL(valores[o.id] ?? 0)}</span>
                </button>
            ))}
        </div>
    );
}

/** Resumo do mês para o grupo escolhido. */
export function BancoResumo({ grupo, cartoes, totais, periodo }) {
    const nome = nomeDoGrupo(grupo, cartoes);
    const g =
        grupo === TODOS
            ? null
            : grupo === SEM_BANCO
                ? totais.semBanco
                : totais.bancos.find((b) => b.cartao.id === grupo) ?? null;
    const cartao = cartoes.find((c) => c.id === grupo);
    const total = totalDoGrupo(totais, grupo);
    const qtd = grupo === TODOS ? totais.semBanco.qtd + totais.bancos.reduce((a, b) => a + b.qtd, 0) : g?.qtd ?? 0;
    const pago = grupo === TODOS ? totais.semBanco.pago + totais.bancos.reduce((a, b) => a + b.pago, 0) : g?.pago ?? 0;
    const deOutros = grupo === TODOS ? totais.semBanco.deOutros + totais.bancos.reduce((a, b) => a + b.deOutros, 0) : g?.deOutros ?? 0;

    return (
        <section className="banco-resumo" aria-label={`Total de ${nome} em ${MESES[periodo.mes]}`} aria-live="polite">
            <div className="banco-resumo__topo">
                <div>
                    <p className="banco-resumo__rotulo">
                        {nome} · cai em {MESES[periodo.mes]}
                    </p>
                    <p className="banco-resumo__valor">{formatarBRL(total)}</p>
                </div>
                <div className="banco-resumo__numeros">
                    <span>{qtd} {qtd === 1 ? "lançamento" : "lançamentos"}</span>
                    <span>Pago <strong>{formatarBRL(pago)}</strong></span>
                    <span>Falta pagar <strong>{formatarBRL(Math.max(0, Math.round((total - pago) * 100) / 100))}</strong></span>
                </div>
            </div>

            {grupo === TODOS && (
                <p className="banco-resumo__nota">
                    Soma de “Sem banco” ({formatarBRL(totais.semBanco.total)}) e de cada cartão. Nada é contado duas vezes.
                </p>
            )}
            {cartao && (
                <p className="banco-resumo__nota">
                    Fecha dia {cartao.diaFechamento} · fatura vence no mês {cartao.vence === "mesmo" ? "do fechamento" : "seguinte"}.{" "}
                    {explicarCartao(cartao).join(" ")}
                </p>
            )}
            {grupo === SEM_BANCO && (
                <p className="banco-resumo__nota">Gastos que você não ligou a nenhum cartão.</p>
            )}
            {deOutros > 0 && (
                <p className="banco-resumo__nota">
                    Fora do total: {formatarBRL(deOutros)} em contas de outras pessoas (não descontam do seu saldo).
                </p>
            )}
        </section>
    );
}

/** Acumulado do ano, mês a mês, para o grupo escolhido. */
export function BancoAno({ grupo, cartoes, dadosAno, ano, estado, falhas, onRecarregar, onMudarAno, onEscolherMes, mesAtual }) {
    const nome = nomeDoGrupo(grupo, cartoes);
    const maximo = Math.max(1, ...dadosAno.meses.map((l) => valorDaLinha(l, grupo)));
    const total = acumuladoDoGrupo(dadosAno, grupo);

    return (
        <section className="banco-ano" aria-label={`${nome} em ${ano}`}>
            <header className="banco-ano__topo">
                <div>
                    <p className="banco-resumo__rotulo">{nome} · acumulado de {ano}</p>
                    <p className="banco-resumo__valor">{formatarBRL(total)}</p>
                </div>
                <div className="banco-ano__acoes">
                    <button type="button" className="btn btn--fantasma btn--pequeno" onClick={() => onMudarAno(-1)} aria-label={`Ir para ${ano - 1}`}>
                        <Icone nome="esquerda" tamanho={16} /> {ano - 1}
                    </button>
                    <button type="button" className="btn btn--fantasma btn--pequeno" onClick={() => onMudarAno(1)} aria-label={`Ir para ${ano + 1}`}>
                        {ano + 1} <Icone nome="direita" tamanho={16} />
                    </button>
                    <button type="button" className="btn btn--secundario btn--pequeno" onClick={onRecarregar} disabled={estado === "carregando"}>
                        {estado === "carregando" ? "Atualizando…" : "Atualizar"}
                    </button>
                </div>
            </header>

            {estado === "erro" && (
                <p className="banco-resumo__nota texto-negativo">Não foi possível carregar o ano. Toque em Atualizar.</p>
            )}
            {estado === "pronto" && falhas > 0 && (
                <p className="banco-resumo__nota texto-negativo">
                    {falhas} {falhas === 1 ? "mês não carregou" : "meses não carregaram"}: o total pode estar incompleto.
                </p>
            )}

            <ol className="banco-ano__lista">
                {dadosAno.meses.map((l) => {
                    const v = valorDaLinha(l, grupo);
                    return (
                        <li key={l.mesId}>
                            <button
                                type="button"
                                className={`banco-ano__linha ${l.mesId === mesAtual ? "banco-ano__linha--atual" : ""}`}
                                onClick={() => onEscolherMes(l.mes)}
                                aria-label={`${MESES[l.mes]}: ${l.carregado ? formatarBRL(v) : "sem dados"}. Abrir o mês`}
                            >
                                <span className="banco-ano__mes">{MESES[l.mes]}</span>
                                <span className="banco-ano__barra" aria-hidden="true">
                                    <span style={{ width: `${(v / maximo) * 100}%` }} />
                                </span>
                                <span className="banco-ano__valor">{l.carregado ? formatarBRL(v) : "—"}</span>
                            </button>
                        </li>
                    );
                })}
            </ol>
            <p className="banco-resumo__nota">
                Cada mês mostra o que cai nele (mesma regra da tela do mês). Toque num mês para abri-lo.
            </p>
        </section>
    );
}
