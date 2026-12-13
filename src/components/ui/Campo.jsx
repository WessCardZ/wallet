import { cloneElement, isValidElement } from "react";

/**
 * Rótulo + controle + mensagem de erro/dica, ligados por aria.
 * O filho único recebe id, aria-invalid e aria-describedby automaticamente.
 */
export default function Campo({ id, rotulo, erro, dica, opcional = false, className = "", children }) {
    const descricaoId = erro ? `${id}-erro` : dica ? `${id}-dica` : undefined;
    const controle = isValidElement(children)
        ? cloneElement(children, {
            id,
            "aria-invalid": erro ? true : undefined,
            "aria-describedby": descricaoId,
        })
        : children;

    return (
        <div className={`campo ${erro ? "campo--erro" : ""} ${className}`.trim()}>
            {rotulo && (
                <label htmlFor={id} className="campo__rotulo">
                    {rotulo}
                    {opcional && <span className="campo__opcional"> · opcional</span>}
                </label>
            )}
            {controle}
            {erro ? (
                <p id={`${id}-erro`} className="campo__erro" role="alert">{erro}</p>
            ) : dica ? (
                <p id={`${id}-dica`} className="campo__dica">{dica}</p>
            ) : null}
        </div>
    );
}
