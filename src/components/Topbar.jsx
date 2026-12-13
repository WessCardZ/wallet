import { Link } from "react-router-dom";
import Icone from "./ui/Icone";
import NavegadorMes from "./NavegadorMes";
import { Marca } from "./Sidebar";

export default function Topbar({ titulo, periodo, onMudarPeriodo, onNovo, salvando }) {
    return (
        <header className="topbar">
            <div className="topbar__linha">
                <div className="topbar__marca"><Marca /></div>
                <h1 className="topbar__titulo">{titulo}</h1>

                <span className={`salvando ${salvando ? "salvando--ativo" : ""}`} role="status" aria-live="polite">
                    {salvando && (
                        <>
                            <span className="spinner" aria-hidden="true" /> Salvando…
                        </>
                    )}
                </span>

                <div className="topbar__desktop">
                    <NavegadorMes periodo={periodo} onMudar={onMudarPeriodo} />
                    <button type="button" className="btn btn--primario" onClick={onNovo}>
                        <Icone nome="mais" /> Novo lançamento
                    </button>
                </div>

                <Link to="/wallet/configuracoes" className="btn-icone topbar__config" aria-label="Configurações">
                    <Icone nome="config" />
                </Link>
            </div>

            <div className="topbar__mobile">
                <NavegadorMes periodo={periodo} onMudar={onMudarPeriodo} />
            </div>
        </header>
    );
}
