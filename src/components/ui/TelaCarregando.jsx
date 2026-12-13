export default function TelaCarregando({ texto = "Carregando..." }) {
    return (
        <div className="tela-centro" role="status" aria-live="polite">
            <span className="spinner spinner--grande" aria-hidden="true" />
            <p className="texto-suave">{texto}</p>
        </div>
    );
}
