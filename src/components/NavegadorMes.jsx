import { useEffect, useRef, useState } from "react";
import Icone from "./ui/Icone";
import { MESES, MESES_CURTOS, somarMeses } from "../lib/datas";

/**
 * Navegação de mês: setas ‹ › e um seletor (ano + 12 meses) para pular direto,
 * inclusive entre anos — útil para lançar algo retroativo.
 */
export default function NavegadorMes({ periodo, onMudar }) {
    const [aberto, setAberto] = useState(false);
    const [anoPainel, setAnoPainel] = useState(periodo.ano);
    const raiz = useRef(null);
    const hoje = new Date();
    const ehAtual = periodo.ano === hoje.getFullYear() && periodo.mes === hoje.getMonth();

    useEffect(() => {
        if (aberto) setAnoPainel(periodo.ano);
    }, [aberto, periodo.ano]);

    useEffect(() => {
        if (!aberto) return undefined;
        const fora = (e) => {
            if (raiz.current && !raiz.current.contains(e.target)) setAberto(false);
        };
        const tecla = (e) => {
            if (e.key === "Escape") setAberto(false);
        };
        document.addEventListener("mousedown", fora);
        document.addEventListener("keydown", tecla);
        return () => {
            document.removeEventListener("mousedown", fora);
            document.removeEventListener("keydown", tecla);
        };
    }, [aberto]);

    const ir = (delta) => onMudar(somarMeses(periodo.ano, periodo.mes, delta));

    return (
        <div className="mes" ref={raiz}>
            <button type="button" className="btn-icone" aria-label="Mês anterior" onClick={() => ir(-1)}>
                <Icone nome="esquerda" />
            </button>

            <button
                type="button"
                className="mes__atual"
                aria-haspopup="dialog"
                aria-expanded={aberto}
                onClick={() => setAberto((a) => !a)}
            >
                <Icone nome="calendario" tamanho={16} />
                <span>
                    {MESES[periodo.mes]} <span className="mes__ano">{periodo.ano}</span>
                </span>
            </button>

            <button type="button" className="btn-icone" aria-label="Próximo mês" onClick={() => ir(1)}>
                <Icone nome="direita" />
            </button>

            {aberto && (
                <div className="mes__painel" role="dialog" aria-label="Escolher mês">
                    <div className="mes__anos">
                        <button type="button" className="btn-icone" aria-label="Ano anterior" onClick={() => setAnoPainel((a) => a - 1)}>
                            <Icone nome="esquerda" />
                        </button>
                        <strong>{anoPainel}</strong>
                        <button type="button" className="btn-icone" aria-label="Próximo ano" onClick={() => setAnoPainel((a) => a + 1)}>
                            <Icone nome="direita" />
                        </button>
                    </div>

                    <div className="mes__grade">
                        {MESES_CURTOS.map((nome, i) => {
                            const selecionado = anoPainel === periodo.ano && i === periodo.mes;
                            const mesDeHoje = anoPainel === hoje.getFullYear() && i === hoje.getMonth();
                            return (
                                <button
                                    key={nome}
                                    type="button"
                                    className={`mes__opcao ${mesDeHoje ? "mes__opcao--hoje" : ""}`}
                                    aria-pressed={selecionado}
                                    aria-label={`${MESES[i]} de ${anoPainel}`}
                                    onClick={() => {
                                        onMudar({ ano: anoPainel, mes: i });
                                        setAberto(false);
                                    }}
                                >
                                    {nome}
                                </button>
                            );
                        })}
                    </div>

                    <button
                        type="button"
                        className="btn btn--fantasma btn--pequeno btn--bloco"
                        disabled={ehAtual}
                        onClick={() => {
                            onMudar({ ano: hoje.getFullYear(), mes: hoje.getMonth() });
                            setAberto(false);
                        }}
                    >
                        Ir para o mês atual
                    </button>
                </div>
            )}
        </div>
    );
}
