import { useLocation } from "react-router-dom";
import Sidebar from "./Sidebar";
import Topbar from "./Topbar";
import BottomNav from "./BottomNav";

const TITULOS = {
    "/wallet": "Painel",
    "/wallet/historico": "Histórico",
    "/wallet/saidas": "Saídas",
    "/wallet/entradas": "Entradas",
    "/wallet/configuracoes": "Configurações",
    "/wallet/configuracoes/dias": "Dias não trabalhados",
};

/**
 * Estrutura do app:
 *   desktop  → menu lateral + topo (mês e botão novo) + conteúdo centralizado
 *   celular  → topo compacto + conteúdo + barra de abas inferior com o botão +
 */
export default function AppShell({ email, periodo, onMudarPeriodo, onNovo, onSair, salvando, children }) {
    const { pathname } = useLocation();
    const titulo = TITULOS[pathname.replace(/\/$/, "")] ?? "Sobrinha";

    return (
        <div className="app">
            <a href="#conteudo" className="pular-link">Pular para o conteúdo</a>
            <Sidebar email={email} onNovo={onNovo} onSair={onSair} />
            <div className="app__principal">
                <Topbar
                    titulo={titulo}
                    periodo={periodo}
                    onMudarPeriodo={onMudarPeriodo}
                    onNovo={onNovo}
                    salvando={salvando}
                />
                <main id="conteudo" className="pagina">
                    {children}
                </main>
            </div>
            <BottomNav onNovo={onNovo} />
        </div>
    );
}
