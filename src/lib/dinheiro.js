// Utilitários de dinheiro. Os valores continuam sendo guardados no Firestore
// como número em reais (ex.: 12.5), igual ao app original, mas as somas são
// feitas em centavos inteiros para não acumular erro de ponto flutuante
// (0.1 + 0.2 !== 0.3).

const formatadorBRL = new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
});

const formatadorNumero = new Intl.NumberFormat("pt-BR", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
});

/**
 * Converte texto/número digitado em número. Aceita "12,5", "12.5",
 * "1.234,56" e "R$ 1.234,56". Vazio ou inválido vira 0.
 */
export function parseValor(valor) {
    if (valor === "" || valor === null || valor === undefined) return 0;
    if (typeof valor === "number") return Number.isFinite(valor) ? valor : 0;

    let texto = String(valor).replace(/[R$\s ]/g, "");
    if (!texto) return 0;

    // Com vírgula, o ponto é separador de milhar ("1.234,56").
    if (texto.includes(",")) {
        texto = texto.replace(/\./g, "").replace(",", ".");
    }

    const numero = parseFloat(texto);
    return Number.isFinite(numero) ? numero : 0;
}

export const paraCentavos = (reais) => Math.round((Number(reais) || 0) * 100);
export const deCentavos = (centavos) => centavos / 100;

/** 1234.5 -> "R$ 1.234,50" */
export function formatarBRL(valor) {
    return formatadorBRL.format(Number(valor) || 0);
}

/** 1234.5 -> "1.234,50" (sem o símbolo da moeda) */
export function formatarNumero(valor) {
    return formatadorNumero.format(Number(valor) || 0);
}

/** "+ R$ 10,00" / "− R$ 10,00" — usado nas listas. */
export function formatarComSinal(valor, sinal) {
    const texto = formatarBRL(Math.abs(valor));
    if (sinal > 0) return `+ ${texto}`;
    if (sinal < 0) return `− ${texto}`;
    return texto;
}
