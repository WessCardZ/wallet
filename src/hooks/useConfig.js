import { useCallback, useEffect, useState } from "react";
import { carregarConfig, salvarConfig } from "../firebase";
import { gerarId, normalizarCartao, normalizarConfig } from "../lib/modelo";

/**
 * Carrega e salva a configuração de rendimento do usuário.
 * estado: "carregando" | "pronto" | "inexistente" (nunca configurou) | "erro"
 *
 * "inexistente" e "erro" são casos DIFERENTES: antes, uma falha de rede era
 * tratada como "sem configuração" e jogava a pessoa na tela de configuração.
 */
export default function useConfig(uid) {
    const [config, setConfig] = useState(null);
    const [estado, setEstado] = useState("carregando");
    const [tentativa, setTentativa] = useState(0);

    useEffect(() => {
        if (!uid) return undefined;
        let cancelado = false;
        setEstado("carregando");

        carregarConfig(uid)
            .then((dados) => {
                if (cancelado) return;
                if (!dados) {
                    setConfig(null);
                    setEstado("inexistente");
                } else {
                    setConfig(normalizarConfig(dados));
                    setEstado("pronto");
                }
            })
            .catch((err) => {
                console.error("Erro ao carregar configuração:", err);
                if (!cancelado) setEstado("erro");
            });

        return () => {
            cancelado = true;
        };
    }, [uid, tentativa]);

    /** Salva (com merge) e atualiza o estado local. Lança erro se falhar. */
    const salvar = useCallback(
        async (nova) => {
            // Mantém o que o formulário não mexe (por exemplo, os cartões).
            const limpa = normalizarConfig({ ...config, ...nova });
            await salvarConfig(uid, limpa);
            setConfig(limpa);
            setEstado("pronto");
            return limpa;
        },
        [uid, config]
    );

    /** Cria ou atualiza um cartão (pelo id). Devolve o cartão salvo. */
    const salvarCartao = useCallback(
        async (cartao) => {
            const novo = normalizarCartao({ ...cartao, id: cartao.id ?? gerarId() });
            const outros = (config?.cartoes ?? []).filter((c) => c.id !== novo.id);
            await salvar({ cartoes: [...outros, novo] });
            return novo;
        },
        [config, salvar]
    );

    const removerCartao = useCallback(
        (id) => salvar({ cartoes: (config?.cartoes ?? []).filter((c) => c.id !== id) }),
        [config, salvar]
    );

    const recarregar = useCallback(() => setTentativa((t) => t + 1), []);

    return { config, estado, salvar, salvarCartao, removerCartao, recarregar };
}
