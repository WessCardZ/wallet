import { useId, useRef, useState } from "react";
import Campo from "./ui/Campo";
import CampoMoeda from "./ui/CampoMoeda";
import CampoData, { dicaDaData } from "./ui/CampoData";
import Interruptor from "./ui/Interruptor";
import Segmentado from "./ui/Segmentado";
import { MESES, ehISOValida, hojeISO, lerMesId, mesIdDe } from "../lib/datas";
import { mesDasHorasExtras } from "../lib/competencia";
import { formatarBRL } from "../lib/dinheiro";
import { ehEntradaDeHoras, temErros, validarEntrada } from "../lib/modelo";
import { valorDaEntrada } from "../lib/calculos";

/**
 * Entradas extras — dinheiro que entra além do salário base.
 *  - "Dinheiro a mais": freela, reembolso, "vou receber X de fulano"…
 *  - "Horas extras": horas × valor/hora (como era antes).
 * Cada entrada pode estar "recebida" ou "a receber"; a que ainda não chegou
 * conta no saldo previsto, mas aparece separada em "a receber".
 */
export default function ExtraForm({ inicial, subtipoInicial = "valor", periodo, dataPadrao, onSalvar, onCancelar }) {
    const id = useId();
    const form = useRef(null);
    const editando = Boolean(inicial);

    const [tipo, setTipo] = useState(inicial ? (ehEntradaDeHoras(inicial) ? "hora" : "valor") : subtipoInicial);
    const [nome, setNome] = useState(inicial?.nome ?? "");
    const [origem, setOrigem] = useState(inicial?.origem ?? "");
    const [valor, setValor] = useState(inicial?.valor ?? 0);
    const [horas, setHoras] = useState(inicial?.horas !== undefined ? String(inicial.horas || "") : "");
    const [minutos, setMinutos] = useState(inicial?.minutos !== undefined ? String(inicial.minutos || "") : "");
    const [valorHora, setValorHora] = useState(inicial?.valorHora ?? 0);
    const [data, setData] = useState(inicial?.data ?? dataPadrao);
    const [descricao, setDescricao] = useState(inicial?.descricao ?? "");
    const [recebidoManual, setRecebidoManual] = useState(inicial ? inicial.recebido !== false : null);
    const [tentou, setTentou] = useState(false);
    const [enviando, setEnviando] = useState(false);

    // Horas extras: trabalhou em um mês, o pagamento cai no seguinte (como o salário).
    // Item antigo (sem `caiEm`) continua no mês onde está.
    const caiHoras = inicial && ehEntradaDeHoras(inicial) && !inicial.caiEm
        ? mesIdDe(periodo.ano, periodo.mes)
        : mesDasHorasExtras(data);
    const mesAtualId = mesIdDe(new Date().getFullYear(), new Date().getMonth());

    // Dinheiro a mais com data de hoje ou passada: já caiu na conta; futura: "a receber".
    // Horas extras: só contam como recebidas se o mês em que caem já passou.
    const recebido = recebidoManual ?? (tipo === "hora" ? Boolean(caiHoras) && caiHoras < mesAtualId : data <= hojeISO());

    const dados =
        tipo === "hora"
            ? {
                tipo,
                horas: Number(horas) || 0,
                minutos: Number(minutos) || 0,
                valorHora,
                data,
                caiEm: caiHoras,
                descricao: descricao.trim(),
                recebido,
            }
            : {
                tipo,
                nome: nome.trim(),
                origem: origem.trim(),
                valor,
                data,
                descricao: descricao.trim(),
                recebido,
            };
    const erros = tentou ? validarEntrada(dados) : {};
    const totalHoras = tipo === "hora" ? valorDaEntrada(dados) : 0;

    async function enviar(manter) {
        setTentou(true);
        if (temErros(validarEntrada(dados))) {
            requestAnimationFrame(() => form.current?.querySelector('[aria-invalid="true"]')?.focus());
            return;
        }
        setEnviando(true);
        const ok = await onSalvar(dados, manter);
        setEnviando(false);
        if (ok && manter) {
            setNome("");
            setOrigem("");
            setValor(0);
            setHoras("");
            setMinutos("");
            setValorHora(0);
            setDescricao("");
            setRecebidoManual(null);
            setTentou(false);
            requestAnimationFrame(() => form.current?.querySelector("[data-autofocus]")?.focus());
        }
    }

    return (
        <form
            ref={form}
            className="form"
            noValidate
            onSubmit={(e) => {
                e.preventDefault();
                enviar(false);
            }}
        >
            {!editando && (
                <Segmentado
                    rotulo="Tipo de entrada"
                    value={tipo}
                    onChange={(v) => {
                        setTipo(v);
                        setTentou(false);
                    }}
                    opcoes={[
                        { valor: "valor", rotulo: "Dinheiro a mais", icone: "entrada" },
                        { valor: "hora", rotulo: "Horas extras", icone: "relogio" },
                    ]}
                />
            )}

            {tipo === "valor" ? (
                <>
                    <Campo id={`${id}-nome`} rotulo="O que é?" erro={erros.nome}>
                        <input
                            type="text"
                            value={nome}
                            maxLength={80}
                            autoComplete="off"
                            placeholder="Ex.: Freela do site, reembolso, venda"
                            data-autofocus
                            onChange={(e) => setNome(e.target.value)}
                        />
                    </Campo>

                    <Campo id={`${id}-origem`} rotulo="De quem?" opcional erro={erros.origem}>
                        <input
                            type="text"
                            value={origem}
                            maxLength={80}
                            autoComplete="off"
                            placeholder="Ex.: Fulano"
                            onChange={(e) => setOrigem(e.target.value)}
                        />
                    </Campo>

                    <div className="form__grade">
                        <Campo id={`${id}-valor`} rotulo="Valor" erro={erros.valor}>
                            <CampoMoeda value={valor} onChange={setValor} />
                        </Campo>
                        <Campo
                            id={`${id}-data`}
                            rotulo={recebido ? "Data em que recebeu" : "Data prevista"}
                            erro={erros.data}
                            dica={dicaDaData(data, periodo)}
                        >
                            <CampoData value={data} onChange={setData} />
                        </Campo>
                    </div>
                </>
            ) : (
                <>
                    <div className="form__grade form__grade--3">
                        <Campo id={`${id}-horas`} rotulo="Horas" erro={erros.horas}>
                            <input
                                type="number"
                                inputMode="numeric"
                                min="0"
                                max="999"
                                placeholder="0"
                                value={horas}
                                data-autofocus
                                onChange={(e) => setHoras(e.target.value)}
                            />
                        </Campo>
                        <Campo id={`${id}-minutos`} rotulo="Minutos" erro={erros.minutos}>
                            <input
                                type="number"
                                inputMode="numeric"
                                min="0"
                                max="59"
                                placeholder="0"
                                value={minutos}
                                onChange={(e) => setMinutos(e.target.value)}
                            />
                        </Campo>
                        <Campo id={`${id}-valorhora`} rotulo="Valor por hora" erro={erros.valorHora}>
                            <CampoMoeda value={valorHora} onChange={setValorHora} />
                        </Campo>
                    </div>

                    <Campo
                        id={`${id}-data`}
                        rotulo="Dia em que trabalhou"
                        erro={erros.data}
                        dica={caiHoras && ehISOValida(data) ? `Cai em ${MESES[lerMesId(caiHoras).mes]} de ${lerMesId(caiHoras).ano}, como o salário.` : undefined}
                    >
                        <CampoData value={data} onChange={setData} />
                    </Campo>

                    <p className="form__previa" aria-live="polite">
                        Total: <strong>{formatarBRL(totalHoras)}</strong>
                    </p>
                </>
            )}

            <Campo id={`${id}-descricao`} rotulo="Descrição" opcional erro={erros.descricao}>
                <textarea
                    rows={2}
                    maxLength={300}
                    value={descricao}
                    placeholder={tipo === "valor" ? "Detalhes: combinado, forma de pagamento…" : "Ex.: plantão de sábado"}
                    onChange={(e) => setDescricao(e.target.value)}
                />
            </Campo>

            <Interruptor
                id={`${id}-recebido`}
                rotulo="Já recebi"
                descricao="Desligado = ainda vou receber. Entra no saldo previsto, separado como “a receber”."
                checked={recebido}
                onChange={setRecebidoManual}
            />

            <div className="form__acoes">
                <button type="button" className="btn btn--fantasma" onClick={onCancelar}>Cancelar</button>
                {!editando && (
                    <button type="button" className="btn btn--secundario" disabled={enviando} onClick={() => enviar(true)}>
                        Salvar e novo
                    </button>
                )}
                <button type="submit" className="btn btn--primario" disabled={enviando}>
                    {editando ? "Salvar alterações" : "Adicionar"}
                </button>
            </div>
        </form>
    );
}
