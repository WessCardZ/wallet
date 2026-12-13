import Icone from "./Icone";

export default function EstadoVazio({ icone = "carteira", titulo, texto, children }) {
    return (
        <div className="vazio">
            <span className="vazio__icone"><Icone nome={icone} tamanho={26} /></span>
            <h3 className="vazio__titulo">{titulo}</h3>
            {texto && <p className="vazio__texto">{texto}</p>}
            {children && <div className="vazio__acoes">{children}</div>}
        </div>
    );
}
