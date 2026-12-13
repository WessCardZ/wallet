import { useState } from "react";
import Campo from "./ui/Campo";
import Segmentado from "./ui/Segmentado";
import Icone from "./ui/Icone";
import { BANCOS_SUGERIDOS, OUTRO_BANCO } from "../lib/bancos";
import { calcularMesDaCobranca } from "../lib/competencia";
import { MESES, diasNoMes, lerMesId, mesIdDe } from "../lib/datas";

const nomeDoMesId = (id) => MESES[lerMesId(id).mes];

/** Explica, com o mês de hoje, em qual mês cai cada compra. */
export function explicarCartao(cartao, hoje = new Date()) {
    const ano = hoje.getFullYear();
    const mes = hoje.getMonth();
    const fecha = Math.min(Number(cartao.diaFechamento) || 0, diasNoMes(ano, mes));
    if (fecha < 1) return [];

    const iso = (dia) => `${mesIdDe(ano, mes)}-${String(dia).padStart(2, "0")}`;
    const depois = nomeDoMesId(calcularMesDaCobranca(iso(fecha), cartao));
    const linhas = [];
    if (fecha > 1) {
        const antes = nomeDoMesId(calcularMesDaCobranca(iso(1), cartao));
        const faixa = fecha === 2 ? "dia 1" : `dias 1 a ${fecha - 1}`;
        linhas.push(`Compras dos ${faixa} de ${MESES[mes]} caem em ${antes}.`);
    }
    linhas.push(`Compras a partir do dia ${fecha} caem em ${depois}.`);
    return linhas;
}

/**
 * Campos de um cartão: banco (lista pronta ou outro), dia em que a fatura
 * fecha e quando ela vence. Usado no cadastro e dentro do formulário de compra.
 */
export default function CartaoCampos({ id, valor, onChange, erros = {} }) {
    const [outro, setOutro] = useState(Boolean(valor.nome) && !BANCOS_SUGERIDOS.includes(valor.nome));
    const selecionado = outro ? OUTRO_BANCO : BANCOS_SUGERIDOS.includes(valor.nome) ? valor.nome : "";
    const explicacao = explicarCartao(valor);

    return (
        <>
            <Campo id={`${id}-banco`} rotulo="Banco" erro={outro ? undefined : erros.nome}>
                <select
                    value={selecionado}
                    onChange={(e) => {
                        const v = e.target.value;
                        if (v === OUTRO_BANCO) {
                            setOutro(true);
                            onChange({ nome: "" });
                        } else {
                            setOutro(false);
                            onChange({ nome: v });
                        }
                    }}
                >
                    <option value="" disabled>Escolha o banco…</option>
                    {BANCOS_SUGERIDOS.map((b) => (
                        <option key={b} value={b}>{b}</option>
                    ))}
                    <option value={OUTRO_BANCO}>Outro…</option>
                </select>
            </Campo>

            {outro && (
                <Campo id={`${id}-nome`} rotulo="Nome do banco ou cartão" erro={erros.nome}>
                    <input
                        type="text"
                        value={valor.nome}
                        maxLength={40}
                        autoComplete="off"
                        placeholder="Ex.: Cartão da loja"
                        onChange={(e) => onChange({ nome: e.target.value })}
                    />
                </Campo>
            )}

            <Campo
                id={`${id}-fecha`}
                rotulo="Dia em que a fatura fecha"
                erro={erros.diaFechamento}
                dica="Está no app do banco, em “fatura” ou “melhor dia de compra”."
            >
                <input
                    type="number"
                    inputMode="numeric"
                    min={1}
                    max={31}
                    value={valor.diaFechamento}
                    placeholder="Ex.: 10"
                    onChange={(e) => onChange({ diaFechamento: e.target.value === "" ? "" : Number(e.target.value) })}
                />
            </Campo>

            <div className="campo">
                <span className="campo__rotulo">A fatura vence</span>
                <Segmentado
                    rotulo="Quando a fatura vence"
                    value={valor.vence}
                    onChange={(v) => onChange({ vence: v })}
                    opcoes={[
                        { valor: "seguinte", rotulo: "No mês seguinte" },
                        { valor: "mesmo", rotulo: "No mesmo mês" },
                    ]}
                />
                <p className="campo__dica">Em relação ao mês em que a fatura fecha. O mais comum é “no mês seguinte”.</p>
            </div>

            {explicacao.length > 0 && (
                <p className="nota-info">
                    <Icone nome="info" tamanho={16} />
                    <span>{explicacao.join(" ")}</span>
                </p>
            )}
        </>
    );
}
