import { NavLink } from "react-router-dom";
import Icone from "./ui/Icone";

export const ITENS_MENU = [
    { to: "/wallet", rotulo: "Painel", icone: "painel", end: true },
    { to: "/wallet/historico", rotulo: "Histórico", icone: "historico" },
    { to: "/wallet/saidas", rotulo: "Saídas", icone: "saida" },
    { to: "/wallet/entradas", rotulo: "Entradas", icone: "entrada" },
    { to: "/wallet/configuracoes", rotulo: "Configurações", icone: "config" },
];

export function Marca() {
    return (
        <div className="marca">
            <span className="marca__logo"><Icone nome="carteira" tamanho={20} /></span>
            <span className="marca__nome">Sobrinha</span>
        </div>
    );
}

/** Menu lateral — aparece só no desktop (≥ 1024px). No celular vira a barra inferior. */
export default function Sidebar({ email, onNovo, onSair }) {
    return (
        <aside className="sidebar">
            <Marca />

            <button type="button" className="btn btn--primario btn--bloco" onClick={onNovo}>
                <Icone nome="mais" /> Novo lançamento
            </button>

            <nav className="menu" aria-label="Principal">
                {ITENS_MENU.map((item) => (
                    <NavLink
                        key={item.to}
                        to={item.to}
                        end={item.end}
                        className={({ isActive }) => `menu__item ${isActive ? "menu__item--ativo" : ""}`}
                    >
                        <Icone nome={item.icone} />
                        {item.rotulo}
                    </NavLink>
                ))}
            </nav>

            <div className="sidebar__rodape">
                <div className="usuario" title={email}>
                    <span className="usuario__avatar" aria-hidden="true">{(email ?? "?").charAt(0).toUpperCase()}</span>
                    <span className="usuario__email">{email}</span>
                </div>
                <button type="button" className="menu__item" onClick={onSair}>
                    <Icone nome="sair" /> Sair
                </button>
            </div>
        </aside>
    );
}
