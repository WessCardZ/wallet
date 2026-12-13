import { NavLink } from "react-router-dom";
import Icone from "./ui/Icone";

const ESQUERDA = [
    { to: "/wallet", rotulo: "Painel", icone: "painel", end: true },
    { to: "/wallet/historico", rotulo: "Histórico", icone: "historico" },
];
const DIREITA = [
    { to: "/wallet/saidas", rotulo: "Saídas", icone: "saida" },
    { to: "/wallet/entradas", rotulo: "Entradas", icone: "entrada" },
];

function Aba({ item }) {
    return (
        <NavLink
            to={item.to}
            end={item.end}
            className={({ isActive }) => `abas__item ${isActive ? "abas__item--ativo" : ""}`}
        >
            <Icone nome={item.icone} tamanho={22} />
            <span>{item.rotulo}</span>
        </NavLink>
    );
}

/** Barra inferior do celular/tablet, com o botão + no centro (alcançável com o polegar). */
export default function BottomNav({ onNovo }) {
    return (
        <nav className="abas" aria-label="Principal">
            {ESQUERDA.map((item) => <Aba key={item.to} item={item} />)}
            <button type="button" className="abas__novo" onClick={onNovo} aria-label="Novo lançamento">
                <Icone nome="mais" tamanho={26} />
            </button>
            {DIREITA.map((item) => <Aba key={item.to} item={item} />)}
        </nav>
    );
}
