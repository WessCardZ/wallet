// Utilitários de data. Todas as datas de lançamento são guardadas como
// string "YYYY-MM-DD" (sem horário e sem fuso), para que "11/12" nunca vire
// "10/12" por causa de UTC. Isso importa no Brasil: depois das 21h, o
// `toISOString()` já devolve o dia seguinte.

export const MESES = [
    "Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho",
    "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro",
];

export const MESES_CURTOS = [
    "jan", "fev", "mar", "abr", "mai", "jun",
    "jul", "ago", "set", "out", "nov", "dez",
];

export const DIAS_SEMANA_CURTOS = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];

const pad = (n) => String(n).padStart(2, "0");

/** Date (horário local) -> "YYYY-MM-DD" */
export function paraISO(date) {
    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** "Hoje" no horário local do usuário. */
export function hojeISO(agora = new Date()) {
    return paraISO(agora);
}

export function ehISOValida(iso) {
    if (typeof iso !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) return false;
    const [a, m, d] = iso.split("-").map(Number);
    const dt = new Date(a, m - 1, d);
    return dt.getFullYear() === a && dt.getMonth() === m - 1 && dt.getDate() === d;
}

/** "2026-12-11" -> { ano: 2026, mes: 11 (0-11), dia: 11 } */
export function lerISO(iso) {
    const [ano, mes, dia] = iso.split("-").map(Number);
    return { ano, mes: mes - 1, dia };
}

/** (2026, 11) -> "2026-12" — mesmo formato do id dos documentos no Firestore. */
export function mesIdDe(ano, mes) {
    return `${ano}-${pad(mes + 1)}`;
}

/** "2026-12-11" -> "2026-12" */
export function mesIdDaData(iso) {
    return iso.slice(0, 7);
}

export function lerMesId(mesId) {
    const [ano, mes] = mesId.split("-").map(Number);
    return { ano, mes: mes - 1 };
}

export function diasNoMes(ano, mes) {
    return new Date(ano, mes + 1, 0).getDate();
}

/** Soma (ou subtrai) meses atravessando o ano. */
export function somarMeses(ano, mes, delta) {
    const total = ano * 12 + mes + delta;
    return { ano: Math.floor(total / 12), mes: ((total % 12) + 12) % 12 };
}

export function nomeDoMes(mes, ano) {
    return ano === undefined ? MESES[mes] : `${MESES[mes]} de ${ano}`;
}

/**
 * Data que os formulários já vêm preenchidos.
 * - Vendo o mês atual: hoje.
 * - Vendo outro mês: dia 1 daquele mês (senão o lançamento "sumiria" da tela
 *   que a pessoa está olhando, indo parar no mês de hoje).
 */
export function dataPadraoParaMes(ano, mes, agora = new Date()) {
    if (ano === agora.getFullYear() && mes === agora.getMonth()) return hojeISO(agora);
    return `${ano}-${pad(mes + 1)}-01`;
}

/** Mantém o mesmo dia do mês em outro mês (31 -> 28/29/30 quando preciso). */
export function ajustarDiaNoMes(iso, ano, mes) {
    const { dia } = lerISO(iso);
    return `${ano}-${pad(mes + 1)}-${pad(Math.min(dia, diasNoMes(ano, mes)))}`;
}

/** "2026-12-11" -> "11/12/2026" */
export function formatarData(iso) {
    if (!ehISOValida(iso)) return "Sem data";
    const { ano, mes, dia } = lerISO(iso);
    return `${pad(dia)}/${pad(mes + 1)}/${ano}`;
}

/** "2026-12-11" -> "11/12" */
export function formatarDataCurta(iso) {
    if (!ehISOValida(iso)) return "Sem data";
    const { mes, dia } = lerISO(iso);
    return `${pad(dia)}/${pad(mes + 1)}`;
}

/** Último dia do mês no formato ISO — usado para travar o campo de data. */
export function ultimoDiaISO(ano, mes) {
    return `${ano}-${pad(mes + 1)}-${pad(diasNoMes(ano, mes))}`;
}

/** "Hoje", "Ontem", "Amanhã" ou "Qui, 10 de dez". */
export function rotuloDia(iso, hoje = hojeISO()) {
    if (!ehISOValida(iso)) return "Sem data";
    if (iso === hoje) return "Hoje";

    const h = lerISO(hoje);
    if (iso === paraISO(new Date(h.ano, h.mes, h.dia - 1))) return "Ontem";
    if (iso === paraISO(new Date(h.ano, h.mes, h.dia + 1))) return "Amanhã";

    const { ano, mes, dia } = lerISO(iso);
    const semana = DIAS_SEMANA_CURTOS[new Date(ano, mes, dia).getDay()];
    const base = `${semana}, ${dia} de ${MESES_CURTOS[mes]}`;
    return ano === h.ano ? base : `${base} de ${ano}`;
}
