import { ehISOValida, hojeISO, lerISO, mesIdDaData, mesIdDe, MESES } from "../../lib/datas";

/** Aviso mostrado quando a data escolhida cai em outro mês que o da tela. */
export function dicaDaData(iso, periodo) {
    if (!periodo || !ehISOValida(iso)) return undefined;
    if (mesIdDaData(iso) === mesIdDe(periodo.ano, periodo.mes)) return undefined;
    const { ano, mes } = lerISO(iso);
    return `Será lançado em ${MESES[mes]} de ${ano}.`;
}

/**
 * Data com atalho "Hoje". O padrão é preenchido pelo formulário; aqui a pessoa
 * pode trocar livremente (inclusive para dias passados ou futuros).
 */
export default function CampoData({ value, onChange, min, max, ...resto }) {
    return (
        <div className="input-data">
            <input
                type="date"
                value={value ?? ""}
                min={min}
                max={max}
                onChange={(e) => onChange(e.target.value)}
                {...resto}
            />
            {value !== hojeISO() && (!min || hojeISO() >= min) && (!max || hojeISO() <= max) && (
                <button type="button" className="btn btn--fantasma btn--pequeno" onClick={() => onChange(hojeISO())}>
                    Hoje
                </button>
            )}
        </div>
    );
}
