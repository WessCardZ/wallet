import { useId, useState } from "react";
import Campo from "./ui/Campo";
import CampoMoeda from "./ui/CampoMoeda";
import Segmentado from "./ui/Segmentado";
import { DIAS_SEMANA_CURTOS, MESES } from "../lib/datas";
import { formatarBRL } from "../lib/dinheiro";
import { calcularDiasTrabalhados, calcularReceitaBase } from "../lib/calculos";
import { carteiraVazia, normalizarConfig } from "../lib/modelo";

/**
 * Formulário de rendimento (PJ por hora ou CLT salário fixo), usado tanto na
 * primeira configuração (/config) quanto em Configurações. Salva TODOS os
 * campos, então alternar entre PJ e CLT não apaga o que foi preenchido no outro.
 */
export default function ConfigForm({ inicial, periodo, rotuloSalvar = "Salvar", diasRemovidos = [], onSalvar, children }) {
    const id = useId();
    const base = normalizarConfig(inicial);

    const [tipo, setTipo] = useState(base.tipo);
    const [valorHora, setValorHora] = useState(base.valorHora);
    const [horasDia, setHorasDia] = useState(base.horasDia ? String(base.horasDia) : "");
    const [minutosDia, setMinutosDia] = useState(base.minutosDia ? String(base.minutosDia) : "");
    const [dias, setDias] = useState(base.diasTrabalhados);
    const [salario, setSalario] = useState(base.salarioMensal);
    const [carga, setCarga] = useState(String(base.cargaHorariaSemanal));
    const [tentou, setTentou] = useState(false);
    const [enviando, setEnviando] = useState(false);
    const [erroGeral, setErroGeral] = useState("");

    const rascunho = {
        tipo,
        valorHora,
        horasDia: Number(horasDia) || 0,
        minutosDia: Number(minutosDia) || 0,
        diasTrabalhados: dias,
        salarioMensal: salario,
        cargaHorariaSemanal: Number(carga) || 44,
    };

    const erros = {};
    if (tipo === "pj") {
        if (!(valorHora > 0)) erros.valorHora = "Informe quanto você ganha por hora.";
        if (rascunho.minutosDia < 0 || rascunho.minutosDia > 59) erros.minutosDia = "Minutos entre 0 e 59.";
        else if (rascunho.horasDia === 0 && rascunho.minutosDia === 0) erros.horasDia = "Informe as horas por dia.";
        else if (rascunho.horasDia < 0 || rascunho.horasDia > 24) erros.horasDia = "Horas entre 0 e 24.";
        if (dias.length === 0) erros.dias = "Escolha pelo menos um dia da semana.";
    } else if (!(salario > 0)) {
        erros.salario = "Informe o salário mensal.";
    }
    const visiveis = tentou ? erros : {};
    const invalido = Object.keys(erros).length > 0;

    // Estimativa do mês exibido, só para a pessoa conferir se a conta bate.
    const diasDoMes = calcularDiasTrabalhados(rascunho, { ...carteiraVazia(), diasRemovidos }, periodo.ano, periodo.mes);
    const estimativa = calcularReceitaBase(rascunho, diasDoMes);

    async function enviar(e) {
        e.preventDefault();
        setTentou(true);
        setErroGeral("");
        if (invalido) return;
        setEnviando(true);
        try {
            await onSalvar(rascunho);
        } catch (err) {
            console.error(err);
            setErroGeral("Não foi possível salvar. Verifique a conexão e tente de novo.");
        } finally {
            setEnviando(false);
        }
    }

    const alternarDia = (d) =>
        setDias((atual) => (atual.includes(d) ? atual.filter((x) => x !== d) : [...atual, d].sort((a, b) => a - b)));

    return (
        <form className="form" noValidate onSubmit={enviar}>
            <Segmentado
                rotulo="Como você recebe"
                value={tipo}
                onChange={setTipo}
                opcoes={[
                    { valor: "pj", rotulo: "PJ · por hora", icone: "relogio" },
                    { valor: "clt", rotulo: "CLT · salário fixo", icone: "carteira" },
                ]}
            />

            {tipo === "pj" ? (
                <>
                    <Campo id={`${id}-vh`} rotulo="Valor por hora" erro={visiveis.valorHora}>
                        <CampoMoeda value={valorHora} onChange={setValorHora} />
                    </Campo>

                    <div className="form__grade">
                        <Campo id={`${id}-h`} rotulo="Horas por dia" erro={visiveis.horasDia}>
                            <input
                                type="number"
                                inputMode="numeric"
                                min="0"
                                max="24"
                                placeholder="8"
                                value={horasDia}
                                onChange={(e) => setHorasDia(e.target.value)}
                            />
                        </Campo>
                        <Campo id={`${id}-m`} rotulo="Minutos por dia" erro={visiveis.minutosDia}>
                            <input
                                type="number"
                                inputMode="numeric"
                                min="0"
                                max="59"
                                placeholder="0"
                                value={minutosDia}
                                onChange={(e) => setMinutosDia(e.target.value)}
                            />
                        </Campo>
                    </div>

                    <div className={`campo ${visiveis.dias ? "campo--erro" : ""}`}>
                        <span className="campo__rotulo" id={`${id}-dias`}>Dias que você trabalha</span>
                        <div className="dias" role="group" aria-labelledby={`${id}-dias`}>
                            {DIAS_SEMANA_CURTOS.map((nome, i) => (
                                <button
                                    key={nome}
                                    type="button"
                                    className="dias__botao"
                                    aria-pressed={dias.includes(i)}
                                    onClick={() => alternarDia(i)}
                                >
                                    {nome}
                                </button>
                            ))}
                        </div>
                        {visiveis.dias && <p className="campo__erro" role="alert">{visiveis.dias}</p>}
                    </div>
                </>
            ) : (
                <>
                    <Campo id={`${id}-sal`} rotulo="Salário mensal" erro={visiveis.salario}>
                        <CampoMoeda value={salario} onChange={setSalario} />
                    </Campo>
                    <Campo id={`${id}-carga`} rotulo="Carga horária semanal" opcional dica="Só informativo por enquanto.">
                        <input
                            type="number"
                            inputMode="numeric"
                            min="1"
                            max="80"
                            value={carga}
                            onChange={(e) => setCarga(e.target.value)}
                        />
                    </Campo>
                </>
            )}

            {!invalido && (
                <p className="form__previa" aria-live="polite">
                    {tipo === "pj"
                        ? <>Trabalhando em {MESES[periodo.mes]}: {diasDoMes} dias → <strong>{formatarBRL(estimativa)}</strong>, que caem em {MESES[(periodo.mes + 1) % 12]}.</>
                        : <>Receita base mensal: <strong>{formatarBRL(estimativa)}</strong></>}
                </p>
            )}

            {erroGeral && <p className="campo__erro" role="alert">{erroGeral}</p>}

            <div className="form__acoes form__acoes--coluna-mobile">
                {children}
                <button type="submit" className="btn btn--primario" disabled={enviando}>
                    {enviando ? "Salvando…" : rotuloSalvar}
                </button>
            </div>
        </form>
    );
}
