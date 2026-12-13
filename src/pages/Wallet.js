import { useCallback, useEffect, useMemo, useState } from "react";
import { Outlet, useNavigate } from "react-router-dom";

import { signOut } from "../firebase";
import { useAuth } from "../context/AuthContext";
import useConfig from "../hooks/useConfig";
import useWallet from "../hooks/useWallet";
import useAcoesMovimento from "../hooks/useAcoesMovimento";
import { calcularResumo, montarHistorico } from "../lib/calculos";

import AppShell from "../components/AppShell";
import NovoLancamento from "../components/NovoLancamento";
import SomarValorModal from "../components/SomarValorModal";
import LancamentoModal, { TIPO_DA_COLECAO } from "../components/LancamentoModal";
import TelaCarregando from "../components/ui/TelaCarregando";
import EstadoVazio from "../components/ui/EstadoVazio";

/**
 * Casca do app logado (rota /wallet). Carrega a configuração e o mês, calcula o
 * resumo e o histórico UMA vez, e entrega tudo às páginas filhas (Painel,
 * Histórico, Saídas, Entradas, Configurações) por <Outlet context>.
 */
export default function Wallet() {
    const navigate = useNavigate();
    const { user } = useAuth();

    const cfg = useConfig(user.uid);
    const [periodo, setPeriodo] = useState(() => {
        const hoje = new Date();
        return { ano: hoje.getFullYear(), mes: hoje.getMonth() };
    });
    const wallet = useWallet({ uid: user.uid, ...periodo });

    // Janela aberta: { tipo: "escolher" | "gasto" | "fixo" | "banco" | "entrada" | "somar", item?, mov? }
    const [pedido, setPedido] = useState(null);

    // Quem nunca configurou o rendimento vai primeiro para /config.
    useEffect(() => {
        if (cfg.estado === "inexistente") navigate("/config", { replace: true });
    }, [cfg.estado, navigate]);

    const resumo = useMemo(
        () =>
            cfg.config
                ? calcularResumo(cfg.config, wallet.carteira, {
                    ...periodo,
                    anterior: wallet.anterior,
                    proximo: wallet.proximo,
                })
                : null,
        [cfg.config, wallet.carteira, wallet.anterior, wallet.proximo, periodo]
    );
    const historico = useMemo(() => montarHistorico(wallet.carteira, cfg.config?.cartoes ?? []), [wallet.carteira, cfg.config]);

    const abrirNovo = useCallback((tipo, extra) => setPedido(tipo ? { tipo, ...extra } : { tipo: "escolher" }), []);
    const abrirEditar = useCallback((mov) => setPedido({ tipo: TIPO_DA_COLECAO[mov.colecao], item: mov.item }), []);
    const abrirSomar = useCallback((mov) => setPedido({ tipo: "somar", mov }), []);
    const fechar = useCallback(() => setPedido(null), []);

    const movAcoes = useAcoesMovimento({ acoes: wallet, abrirEditar, abrirSomar });

    const sair = useCallback(async () => {
        await signOut();
        navigate("/", { replace: true });
    }, [navigate]);

    if (cfg.estado === "carregando" || cfg.estado === "inexistente") {
        return <TelaCarregando texto="Carregando suas finanças..." />;
    }

    if (cfg.estado === "erro") {
        return (
            <div className="tela-centro">
                <EstadoVazio icone="info" titulo="Não foi possível carregar seus dados" texto="Verifique a conexão e tente de novo.">
                    <button type="button" className="btn btn--primario" onClick={cfg.recarregar}>Tentar de novo</button>
                    <button type="button" className="btn btn--fantasma" onClick={sair}>Sair</button>
                </EstadoVazio>
            </div>
        );
    }

    const contexto = {
        email: user.email,
        onSair: sair,
        config: cfg.config,
        salvarConfig: cfg.salvar,
        salvarCartao: cfg.salvarCartao,
        removerCartao: cfg.removerCartao,
        uid: user.uid,
        irParaMes: (ano, mes) => setPeriodo({ ano, mes }),
        periodo,
        carteira: wallet.carteira,
        estado: wallet.estado,
        docExiste: wallet.docExiste,
        recarregar: wallet.recarregar,
        acoes: wallet,
        resumo,
        historico,
        movAcoes,
        abrirNovo,
    };

    return (
        <AppShell
            email={user.email}
            periodo={periodo}
            onMudarPeriodo={setPeriodo}
            onNovo={() => abrirNovo()}
            onSair={sair}
            salvando={wallet.salvando}
        >
            <Outlet context={contexto} />

            {pedido?.tipo === "escolher" && (
                <NovoLancamento onEscolher={setPedido} onFechar={fechar} />
            )}

            {["gasto", "fixo", "banco", "entrada"].includes(pedido?.tipo) && (
                <LancamentoModal
                    key={pedido.item?.id ?? pedido.tipo + (pedido.subtipo ?? "")}
                    pedido={pedido}
                    periodo={periodo}
                    cartoes={cfg.config.cartoes}
                    onSalvarCartao={cfg.salvarCartao}
                    acoes={wallet}
                    onFechar={fechar}
                    onIrParaMes={(ano, mes) => setPeriodo({ ano, mes })}
                />
            )}

            {pedido?.tipo === "somar" && (
                <SomarValorModal mov={pedido.mov} acoes={wallet} onFechar={fechar} />
            )}
        </AppShell>
    );
}
