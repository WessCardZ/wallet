import { useId } from "react";
import Icone from "./Icone";

/** Grupo de opções exclusivas (rádios nativos, com visual de "abas"). */
export default function Segmentado({ opcoes, value, onChange, nome, rotulo, className = "" }) {
    const grupo = useId();
    return (
        <div className={`segmentado ${className}`.trim()} role="radiogroup" aria-label={rotulo}>
            {opcoes.map((op) => (
                <label key={op.valor} className="segmentado__opcao">
                    <input
                        type="radio"
                        name={nome ?? grupo}
                        value={op.valor}
                        checked={value === op.valor}
                        onChange={() => onChange(op.valor)}
                    />
                    <span>
                        {op.icone && <Icone nome={op.icone} tamanho={16} />}
                        {op.rotulo}
                    </span>
                </label>
            ))}
        </div>
    );
}
