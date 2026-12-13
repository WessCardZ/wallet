import { useCallback, useEffect, useRef, useState } from "react";
import { carregarWalletPorMesId } from "../firebase";
import { mesIdDe } from "../lib/datas";
import { normalizarCarteira } from "../lib/modelo";

/**
 * Lê (só leitura) os 12 meses de um ano para somar o acumulado por banco.
 * Só busca quando `ativo` (a pessoa abriu a visão "Ano"), e de novo em `recarregar()`.
 * Devolve { meses: { "AAAA-MM": carteira | null }, estado, falhas }.
 *   estado: "ocioso" | "carregando" | "pronto" | "erro"
 * Meses que falharem ficam fora de `meses` (viram "não carregado" no total) e entram em `falhas`.
 */
export function useAnoCarteiras({ uid, ano, ativo }) {
    const [meses, setMeses] = useState({});
    const [estado, setEstado] = useState("ocioso");
    const [falhas, setFalhas] = useState(0);
    const [versao, setVersao] = useState(0);
    const reqRef = useRef(0);

    useEffect(() => {
        if (!ativo || !uid) return undefined;
        const req = ++reqRef.current;
        setEstado("carregando");
        (async () => {
            const ids = Array.from({ length: 12 }, (_, m) => mesIdDe(ano, m));
            const resultados = await Promise.allSettled(ids.map((id) => carregarWalletPorMesId(uid, id)));
            if (req !== reqRef.current) return; // ano mudou no meio do caminho
            const lidos = {};
            let erros = 0;
            resultados.forEach((r, i) => {
                if (r.status === "fulfilled") lidos[ids[i]] = normalizarCarteira(r.value, ids[i]);
                else erros += 1;
            });
            setMeses(lidos);
            setFalhas(erros);
            setEstado(erros === 12 ? "erro" : "pronto");
        })();
        return () => {
            reqRef.current += 1;
        };
    }, [uid, ano, ativo, versao]);

    const recarregar = useCallback(() => setVersao((v) => v + 1), []);
    return { meses, estado, falhas, recarregar };
}
