import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { carregarWalletPorMesId, salvarWalletPorMesId } from "../firebase";
import { useFeedback } from "../context/FeedbackContext";
import {
    ajustarDiaNoMes, hojeISO, lerISO, mesIdDe, somarMeses,
} from "../lib/datas";
import { mesDoDocumento } from "../lib/competencia";
import { deCentavos, paraCentavos } from "../lib/dinheiro";
import { carteiraVazia, gerarId, normalizarCarteira, prepararNovo } from "../lib/modelo";

const VAZIA = carteiraVazia();

/**
 * Estado e ações da carteira de UM mês (wallets/{uid}/meses/{AAAA-MM}).
 * O documento do mês X guarda tudo o que CAI em X (veja lib/competencia.js).
 * Além dele, carrega só para leitura o mês anterior (folgas do trabalho que
 * gera o salário de X) e o seguinte (projeção do que cai em X+1).
 *
 * O que ele resolve em relação à versão anterior:
 *  - Cada lançamento tem `id`; as ações usam o id (e não a posição na lista,
 *    que mudava quando a lista era filtrada/ordenada).
 *  - O lançamento é gravado no mês em que ele CAI: a data decide (gasto, dinheiro
 *    a mais), a regra do cartão ou das horas extras também (`caiEm`).
 *  - Duas ações seguidas não se sobrescrevem: cada mês tem uma fila de gravações
 *    e o estado mais recente fica numa ref (antes era lido de uma closure velha).
 *  - Trocar de mês rápido não mistura dados (respostas antigas são descartadas).
 *  - Falha ao gravar mostra aviso e recarrega o que está de fato salvo.
 */
export default function useWallet({ uid, ano, mes }) {
    const { toast } = useFeedback();
    const mesId = mesIdDe(ano, mes);

    const [carteira, setCarteira] = useState(VAZIA);
    const [anterior, setAnterior] = useState(null);
    const [proximo, setProximo] = useState(null);
    const [carregadoId, setCarregadoId] = useState(null); // de qual mês é `carteira`
    const [estadoBruto, setEstado] = useState("carregando"); // carregando | pronto | erro
    const [docExiste, setDocExiste] = useState(true);
    const [emAndamento, setEmAndamento] = useState(0);
    const [tentativa, setTentativa] = useState(0);

    // Entre trocar de mês e o efeito de carregar rodar, `carteira` ainda é do mês
    // anterior. Nesse intervalo o mês novo conta como "carregando" e mostra vazio,
    // para que nenhuma ação grave dados no mês errado.
    const mesCorreto = carregadoId === mesId;
    const estado = mesCorreto ? estadoBruto : estadoBruto === "erro" ? "erro" : "carregando";
    const carteiraDoMes = mesCorreto ? carteira : VAZIA;

    const idAnterior = (() => { const r = somarMeses(ano, mes, -1); return mesIdDe(r.ano, r.mes); })();
    const idProximo = (() => { const r = somarMeses(ano, mes, 1); return mesIdDe(r.ano, r.mes); })();
    const vizinhosRef = useRef({ idAnterior, idProximo });
    vizinhosRef.current = { idAnterior, idProximo };

    const carteiraRef = useRef(carteira);
    const estadoRef = useRef(estado);
    const mesIdRef = useRef(mesId);
    const filas = useRef(new Map());
    estadoRef.current = estado;
    mesIdRef.current = mesId;

    /* ------------------------------------------------------------
       CARREGAR
    ------------------------------------------------------------ */
    useEffect(() => {
        if (!uid) return undefined;
        let cancelado = false;
        setEstado("carregando");

        (async () => {
            try {
                // Se ainda há gravação pendente destes meses, espera antes de ler.
                await Promise.all(
                    [mesId, idAnterior, idProximo].map((id) =>
                        (filas.current.get(id) ?? Promise.resolve()).catch(() => { })
                    )
                );
                // Se qualquer um falhar, o mês todo vira "erro": mostrar um salário
                // calculado sem as folgas do mês anterior seria um número errado.
                const [dados, dadosAnt, dadosProx] = await Promise.all([
                    carregarWalletPorMesId(uid, mesId),
                    carregarWalletPorMesId(uid, idAnterior),
                    carregarWalletPorMesId(uid, idProximo),
                ]);
                if (cancelado) return;
                const normalizada = normalizarCarteira(dados, mesId);
                carteiraRef.current = normalizada;
                setCarteira(normalizada);
                setAnterior(normalizarCarteira(dadosAnt, idAnterior));
                setProximo(normalizarCarteira(dadosProx, idProximo));
                setCarregadoId(mesId);
                setDocExiste(Boolean(dados));
                setEstado("pronto");
            } catch (err) {
                console.error("Erro ao carregar o mês:", err);
                if (!cancelado) setEstado("erro");
            }
        })();

        return () => {
            cancelado = true;
        };
    }, [uid, mesId, idAnterior, idProximo, tentativa]);

    const recarregar = useCallback(() => setTentativa((t) => t + 1), []);

    /* ------------------------------------------------------------
       GRAVAÇÃO (fila por mês)
    ------------------------------------------------------------ */
    const enfileirar = useCallback((idDoMes, tarefa) => {
        const anterior = filas.current.get(idDoMes) ?? Promise.resolve();
        const proxima = anterior.catch(() => { }).then(tarefa);
        filas.current.set(idDoMes, proxima);
        setEmAndamento((n) => n + 1);
        return proxima.finally(() => setEmAndamento((n) => n - 1));
    }, []);

    /** Altera o mês que está na tela: atualiza na hora e grava em seguida. */
    const aplicar = useCallback(
        (atualizador) => {
            const anterior = carteiraRef.current;
            const proximo = atualizador(anterior);
            if (proximo === anterior) return Promise.resolve();

            carteiraRef.current = proximo;
            setCarteira(proximo);
            setDocExiste(true);

            const id = mesIdRef.current;
            return enfileirar(id, () => salvarWalletPorMesId(uid, id, proximo));
        },
        [uid, enfileirar]
    );

    /** Altera qualquer mês (se não for o da tela, lê, altera e grava). */
    const alterarMes = useCallback(
        (idAlvo, atualizador) => {
            if (idAlvo === mesIdRef.current) return aplicar(atualizador);
            return enfileirar(idAlvo, async () => {
                const dados = await carregarWalletPorMesId(uid, idAlvo);
                const base = normalizarCarteira(dados, idAlvo);
                const novo = atualizador(base);
                if (novo === base) return;
                await salvarWalletPorMesId(uid, idAlvo, novo);
                // Se foi num mês vizinho, a projeção / o salário da tela acompanham.
                if (idAlvo === vizinhosRef.current.idProximo) setProximo(novo);
                else if (idAlvo === vizinhosRef.current.idAnterior) setAnterior(novo);
            });
        },
        [uid, aplicar, enfileirar]
    );

    const protegido = useCallback(
        async (tarefa, mensagem = "Não foi possível salvar. Verifique a conexão e tente de novo.") => {
            try {
                await tarefa();
                return true;
            } catch (err) {
                console.error(err);
                toast({ tipo: "erro", mensagem });
                recarregar(); // volta para o que está realmente salvo
                return false;
            }
        },
        [toast, recarregar]
    );

    /* ------------------------------------------------------------
       AÇÕES
    ------------------------------------------------------------ */
    const acoes = useMemo(() => {
        const pronto = () => estadoRef.current === "pronto";
        const naoPronto = { ok: false, mesIdAlvo: mesIdRef.current, foraDoMes: false };

        /** Novo lançamento (gasto, banco ou entrada extra). A data define o mês. */
        const adicionar = async (colecao, dados) => {
            if (!pronto()) return naoPronto;
            const item = prepararNovo(dados);
            const alvo = mesDoDocumento(colecao, item) ?? mesIdRef.current;
            const ok = await protegido(() =>
                alterarMes(alvo, (c) => ({ ...c, [colecao]: [...c[colecao], item] }))
            );
            return { ok, mesIdAlvo: alvo, foraDoMes: alvo !== mesIdRef.current, item };
        };

        /**
         * Edita um lançamento. Se a nova data cair em outro mês, ele é MOVIDO
         * (grava no mês novo antes de tirar do antigo, para nunca perder o item).
         */
        const atualizar = async (colecao, id, patch) => {
            if (!pronto()) return naoPronto;
            const atual = carteiraRef.current[colecao].find((i) => i.id === id);
            if (!atual) return naoPronto;

            const novo = { ...atual, ...patch };
            // Gasto fixo é uma série que se repete por id: não muda de mês.
            // Item antigo (sem data / sem `caiEm`) também fica onde está.
            const alvo = mesDoDocumento(colecao, novo) ?? mesIdRef.current;
            const substituir = (c) => ({ ...c, [colecao]: c[colecao].map((i) => (i.id === id ? novo : i)) });

            if (alvo === mesIdRef.current) {
                const ok = await protegido(() => aplicar(substituir));
                return { ok, mesIdAlvo: alvo, foraDoMes: false };
            }

            const ok = await protegido(async () => {
                await alterarMes(alvo, (c) => ({ ...c, [colecao]: [...c[colecao], novo] }));
                await aplicar((c) => ({ ...c, [colecao]: c[colecao].filter((i) => i.id !== id) }));
            });
            return { ok, mesIdAlvo: alvo, foraDoMes: true };
        };

        const remover = async (colecao, id) => {
            if (!pronto()) return false;
            return protegido(() =>
                aplicar((c) => ({ ...c, [colecao]: c[colecao].filter((i) => i.id !== id) }))
            );
        };

        /** Pago <-> pendente (saídas) ou recebido <-> a receber (entradas). */
        const alternarConcluido = async (colecao, id) => {
            if (!pronto()) return false;
            return protegido(() =>
                aplicar((c) => ({
                    ...c,
                    [colecao]: c[colecao].map((i) => {
                        if (i.id !== id) return i;
                        return colecao === "extras"
                            ? { ...i, recebido: i.recebido === false }
                            : { ...i, pago: i.pago !== true };
                    }),
                }))
            );
        };

        /** "+ Somar valor": soma ao total e guarda o que foi (rastreável). */
        const somarValor = async (colecao, id, valor, descricao = "") => {
            if (!pronto()) return false;
            return protegido(() =>
                aplicar((c) => ({
                    ...c,
                    [colecao]: c[colecao].map((i) =>
                        i.id !== id
                            ? i
                            : {
                                ...i,
                                valor: deCentavos(paraCentavos(i.valor) + paraCentavos(valor)),
                                ajustes: [
                                    ...(i.ajustes ?? []),
                                    {
                                        id: gerarId(),
                                        valor,
                                        descricao: descricao.trim(),
                                        data: hojeISO(),
                                        criadoEm: new Date().toISOString(),
                                    },
                                ],
                            }
                    ),
                }))
            );
        };

        /**
         * Gasto fixo: mesma regra de antes — cria uma cópia em cada mês, do mês
         * da data escolhida até dezembro daquele ano. Só o primeiro mês herda
         * "pago"; os seguintes nascem pendentes.
         */
        const adicionarFixo = async (dados) => {
            if (!pronto()) return naoPronto;
            const base = { ...prepararNovo(dados), fixo: true };
            const { ano: anoInicio, mes: mesInicio } = lerISO(base.data);
            const inicioMes = mesIdDe(anoInicio, mesInicio);

            const ok = await protegido(() =>
                Promise.all(
                    Array.from({ length: 12 - mesInicio }, (_, k) => {
                        const m = mesInicio + k;
                        const copia = {
                            ...base,
                            inicioMes,
                            data: ajustarDiaNoMes(base.data, anoInicio, m),
                            pago: k === 0 ? Boolean(base.pago) : false,
                        };
                        return alterarMes(mesIdDe(anoInicio, m), (c) =>
                            c.gastosFixos.some((g) => g.id === copia.id)
                                ? c
                                : { ...c, gastosFixos: [...c.gastosFixos, copia] }
                        );
                    })
                )
            );
            return { ok, mesIdAlvo: inicioMes, foraDoMes: inicioMes !== mesIdRef.current, meses: 12 - mesInicio };
        };

        /** escopo: "mes" (só este) ou "adiante" (este e os próximos 36 meses). */
        const removerFixo = async (id, escopo) => {
            if (!pronto()) return false;
            const tirar = (c) => {
                const lista = c.gastosFixos.filter((g) => g.id !== id);
                return lista.length === c.gastosFixos.length ? c : { ...c, gastosFixos: lista };
            };
            const idAtual = mesIdRef.current;
            const { ano: a0, mes: m0 } = lerISO(`${idAtual}-01`);

            return protegido(async () => {
                const tarefas = [aplicar(tirar)];
                if (escopo === "adiante") {
                    for (let k = 1; k <= 36; k++) {
                        const { ano: a, mes: m } = somarMeses(a0, m0, k);
                        // alterarMes só grava se o mês existir e tiver esse gasto.
                        tarefas.push(alterarMes(mesIdDe(a, m), tirar));
                    }
                }
                await Promise.all(tarefas);
            });
        };

        /** Copia os gastos fixos do mês anterior (todos voltam como pendentes). */
        const copiarFixosDoMesAnterior = async () => {
            if (!pronto()) return 0;
            const { ano: a, mes: m } = somarMeses(ano, mes, -1);
            let copiados = 0;
            await protegido(async () => {
                const dados = await carregarWalletPorMesId(uid, mesIdDe(a, m));
                const anterior = normalizarCarteira(dados, mesIdDe(a, m));
                const novos = anterior.gastosFixos.map((g) => ({
                    ...g,
                    pago: false,
                    data: g.data ? ajustarDiaNoMes(g.data, ano, mes) : null,
                }));
                copiados = novos.length;
                if (!novos.length) return;
                await aplicar((c) => ({
                    ...c,
                    gastosFixos: [
                        ...c.gastosFixos,
                        ...novos.filter((n) => !c.gastosFixos.some((g) => g.id === n.id)),
                    ],
                }));
            });
            return copiados;
        };

        const alternarDiaRemovido = async (dia) => {
            if (!pronto()) return false;
            return protegido(() =>
                aplicar((c) => ({
                    ...c,
                    diasRemovidos: c.diasRemovidos.includes(dia)
                        ? c.diasRemovidos.filter((d) => d !== dia)
                        : [...c.diasRemovidos, dia].sort((x, y) => x - y),
                }))
            );
        };

        return {
            adicionar, atualizar, remover, alternarConcluido, somarValor,
            adicionarFixo, removerFixo, copiarFixosDoMesAnterior, alternarDiaRemovido,
        };
    }, [uid, ano, mes, aplicar, alterarMes, protegido]);

    return {
        carteira: carteiraDoMes,
        anterior: mesCorreto ? anterior : null,
        proximo: mesCorreto ? proximo : null,
        estado,
        docExiste,
        salvando: emAndamento > 0,
        recarregar,
        ...acoes,
    };
}
