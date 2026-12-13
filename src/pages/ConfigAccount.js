import { Link, useNavigate } from "react-router-dom";
import { signOut } from "../firebase";
import { useAuth } from "../context/AuthContext";
import useConfig from "../hooks/useConfig";
import ConfigForm from "../components/ConfigForm";
import TelaCarregando from "../components/ui/TelaCarregando";
import EstadoVazio from "../components/ui/EstadoVazio";
import Icone from "../components/ui/Icone";
import { CONFIG_PADRAO } from "../lib/modelo";

/**
 * Primeira configuração (e edição pela rota /config): como a pessoa recebe.
 * Reaproveita o mesmo ConfigForm de Configurações.
 */
export default function ConfigAccount() {
    const navigate = useNavigate();
    const { user } = useAuth();
    const { config, estado, salvar, recarregar } = useConfig(user.uid);

    if (estado === "carregando") return <TelaCarregando texto="Carregando sua configuração..." />;

    if (estado === "erro") {
        return (
            <div className="tela-centro">
                <EstadoVazio icone="info" titulo="Não foi possível carregar" texto="Verifique a conexão e tente de novo.">
                    <button type="button" className="btn btn--primario" onClick={recarregar}>Tentar de novo</button>
                </EstadoVazio>
            </div>
        );
    }

    const hoje = new Date();
    const periodo = { ano: hoje.getFullYear(), mes: hoje.getMonth() };
    const primeiraVez = estado === "inexistente";

    return (
        <div className="entrada entrada--simples">
            <main className="entrada__cartao entrada__cartao--larga">
                <div className="entrada__cabecalho">
                    <div className="marca marca--mobile marca--visivel">
                        <span className="marca__logo"><Icone nome="carteira" tamanho={20} /></span>
                        <span className="marca__nome">Sobrinha</span>
                    </div>
                    <h1 className="entrada__titulo">{primeiraVez ? "Como você recebe?" : "Seu rendimento"}</h1>
                    <p className="texto-suave">
                        Isso define o saldo previsto de cada mês. Você pode mudar depois em Configurações.
                    </p>
                </div>

                <ConfigForm
                    inicial={config ?? CONFIG_PADRAO}
                    periodo={periodo}
                    rotuloSalvar={primeiraVez ? "Salvar e continuar" : "Salvar"}
                    onSalvar={async (nova) => {
                        await salvar(nova);
                        navigate("/wallet", { replace: true });
                    }}
                >
                    {primeiraVez ? (
                        <button type="button" className="btn btn--fantasma" onClick={() => signOut().then(() => navigate("/", { replace: true }))}>
                            Sair
                        </button>
                    ) : (
                        <Link to="/wallet" className="btn btn--fantasma">Cancelar</Link>
                    )}
                </ConfigForm>
            </main>
        </div>
    );
}
