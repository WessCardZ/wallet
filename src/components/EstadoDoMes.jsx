import EstadoVazio from "./ui/EstadoVazio";

/** Mostra "carregando" ou "erro" enquanto o mês não está pronto; senão, o conteúdo. */
export default function EstadoDoMes({ estado, onTentar, children }) {
    if (estado === "erro") {
        return (
            <EstadoVazio
                icone="info"
                titulo="Não foi possível carregar este mês"
                texto="Verifique sua conexão e tente novamente."
            >
                <button type="button" className="btn btn--primario" onClick={onTentar}>Tentar de novo</button>
            </EstadoVazio>
        );
    }

    if (estado !== "pronto") {
        return (
            <div className="esqueleto" aria-busy="true" aria-label="Carregando o mês">
                <span className="esqueleto__bloco esqueleto__bloco--hero" />
                <div className="esqueleto__grade">
                    <span className="esqueleto__bloco" />
                    <span className="esqueleto__bloco" />
                    <span className="esqueleto__bloco" />
                    <span className="esqueleto__bloco" />
                </div>
                <span className="esqueleto__bloco esqueleto__bloco--lista" />
            </div>
        );
    }

    return children;
}
