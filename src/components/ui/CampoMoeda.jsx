import { formatarNumero, paraCentavos } from "../../lib/dinheiro";

/**
 * Campo de dinheiro estilo app de banco: o usuário digita só números e o valor
 * "sobe" pela direita (1 → 0,01 · 12 → 0,12 · 1250 → 12,50). Não existe valor
 * inválido, e o teclado numérico abre no celular. `value` e `onChange` usam
 * número em reais.
 */
export default function CampoMoeda({ value, onChange, placeholder = "0,00", ...resto }) {
    const texto = paraCentavos(value) === 0 ? "" : formatarNumero(value);

    return (
        <div className="input-moeda">
            <span className="input-moeda__prefixo" aria-hidden="true">R$</span>
            <input
                type="text"
                inputMode="numeric"
                autoComplete="off"
                placeholder={placeholder}
                value={texto}
                onChange={(e) => {
                    const digitos = e.target.value.replace(/\D/g, "").slice(0, 11);
                    onChange(digitos ? parseInt(digitos, 10) / 100 : 0);
                }}
                {...resto}
            />
        </div>
    );
}
