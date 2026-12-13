import { Link, useOutletContext } from "react-router-dom";
import Icone from "./ui/Icone";
import EstadoVazio from "./ui/EstadoVazio";
import { DIAS_SEMANA_CURTOS, MESES, diasNoMes } from "../lib/datas";

/**
 * Dias do mês em que você NÃO trabalhou (PJ). Cada dia de trabalho vira um botão;
 * desmarcar tira o dia do cálculo da receita. Mesma regra de antes.
 */
export default function DiasRemovidos() {
    const { config, carteira, periodo, acoes, resumo, estado } = useOutletContext();
    const { ano, mes } = periodo;

    if (config.tipo !== "pj") {
        return (
            <EstadoVazio icone="calendario" titulo="Só para quem recebe por hora" texto="Com salário fixo (CLT), os dias trabalhados não mudam a receita.">
                <Link to="/wallet/configuracoes" className="btn btn--secundario">Voltar às configurações</Link>
            </EstadoVazio>
        );
    }

    const dias = Array.from({ length: diasNoMes(ano, mes) }, (_, i) => i + 1).filter((dia) =>
        config.diasTrabalhados.includes(new Date(ano, mes, dia).getDay())
    );

    return (
        <section className="cartao">
            <header className="cartao__cabecalho">
                <div>
                    <h2 className="cartao__titulo">Trabalho de {MESES[mes]} de {ano}</h2>
                    <p className="cartao__sub">
                        Toque nos dias em que você <strong>não</strong> trabalhou em {MESES[mes]}.
                        {" "}Esses dias valem <strong>{resumo?.projecao.diasTrabalhados ?? 0}</strong>, e o pagamento cai em {MESES[(mes + 1) % 12]}.
                    </p>
                </div>
                <Link to="/wallet/configuracoes" className="btn btn--fantasma btn--pequeno">
                    <Icone nome="esquerda" tamanho={16} /> Voltar
                </Link>
            </header>

            {dias.length === 0 ? (
                <p className="texto-suave">Nenhum dia de trabalho neste mês com a configuração atual.</p>
            ) : (
                <div className="calendario" role="group" aria-label="Dias de trabalho do mês" aria-busy={estado !== "pronto"}>
                    {dias.map((dia) => {
                        const folga = carteira.diasRemovidos.includes(dia);
                        const semana = DIAS_SEMANA_CURTOS[new Date(ano, mes, dia).getDay()];
                        return (
                            <button
                                key={dia}
                                type="button"
                                className={`calendario__dia ${folga ? "calendario__dia--folga" : ""}`}
                                aria-pressed={folga}
                                aria-label={`${semana}, dia ${dia}: ${folga ? "não trabalhado" : "trabalhado"}`}
                                disabled={estado !== "pronto"}
                                onClick={() => acoes.alternarDiaRemovido(dia)}
                            >
                                <small>{semana}</small>
                                <strong>{dia}</strong>
                                <Icone nome={folga ? "folga" : "check"} tamanho={14} />
                            </button>
                        );
                    })}
                </div>
            )}
        </section>
    );
}
