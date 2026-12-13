import { useEffect, useId, useRef } from "react";
import { createPortal } from "react-dom";
import Icone from "./Icone";

// Modal acessível: role="dialog", Esc fecha (só o de cima), foco preso dentro,
// foco volta para quem abriu, rolagem da página travada. No celular vira uma
// "folha" (bottom sheet) — veja .modal em styles/components.css.

const pilha = [];
let overflowOriginal = "";

const FOCAVEIS =
    'a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

export default function Modal({
    titulo,
    descricao,
    onFechar,
    children,
    largura = "md",
    fecharAoClicarFora = true,
}) {
    const id = useId();
    const tituloId = `${id}-titulo`;
    const refDialogo = useRef(null);
    const refFechar = useRef(onFechar);
    refFechar.current = onFechar;

    useEffect(() => {
        const anterior = document.activeElement;
        if (pilha.length === 0) overflowOriginal = document.body.style.overflow;
        pilha.push(id);
        document.body.style.overflow = "hidden";

        const aoTeclar = (e) => {
            if (pilha[pilha.length - 1] !== id) return;
            if (e.key === "Escape") {
                e.stopPropagation();
                refFechar.current?.();
                return;
            }
            if (e.key === "Tab" && refDialogo.current) {
                const itens = [...refDialogo.current.querySelectorAll(FOCAVEIS)];
                if (itens.length === 0) {
                    e.preventDefault();
                    return;
                }
                const primeiro = itens[0];
                const ultimo = itens[itens.length - 1];
                if (e.shiftKey && document.activeElement === primeiro) {
                    e.preventDefault();
                    ultimo.focus();
                } else if (!e.shiftKey && document.activeElement === ultimo) {
                    e.preventDefault();
                    primeiro.focus();
                }
            }
        };
        document.addEventListener("keydown", aoTeclar);

        // Foco inicial: campo marcado com data-autofocus ou o primeiro campo do corpo.
        const quadro = requestAnimationFrame(() => {
            const corpo = refDialogo.current;
            if (!corpo) return;
            const alvo =
                corpo.querySelector("[data-autofocus]") ||
                corpo.querySelector(".modal__corpo input:not([type=hidden]), .modal__corpo select, .modal__corpo textarea") ||
                corpo.querySelector(".modal__corpo button") ||
                corpo;
            alvo.focus({ preventScroll: true });
        });

        return () => {
            cancelAnimationFrame(quadro);
            document.removeEventListener("keydown", aoTeclar);
            pilha.splice(pilha.indexOf(id), 1);
            if (pilha.length === 0) document.body.style.overflow = overflowOriginal;
            if (anterior && document.contains(anterior)) anterior.focus?.({ preventScroll: true });
        };
    }, [id]);

    return createPortal(
        <div className="modal-raiz">
            <div
                className="modal-fundo"
                onMouseDown={(e) => {
                    if (fecharAoClicarFora && e.target === e.currentTarget) refFechar.current?.();
                }}
            >
                <div
                    ref={refDialogo}
                    className={`modal modal--${largura}`}
                    role="dialog"
                    aria-modal="true"
                    aria-labelledby={tituloId}
                    tabIndex={-1}
                >
                    <div className="modal__alca" aria-hidden="true" />
                    <header className="modal__cabecalho">
                        <div>
                            <h2 id={tituloId} className="modal__titulo">{titulo}</h2>
                            {descricao && <p className="modal__descricao">{descricao}</p>}
                        </div>
                        <button
                            type="button"
                            className="btn-icone"
                            onClick={() => refFechar.current?.()}
                            aria-label="Fechar"
                        >
                            <Icone nome="fechar" />
                        </button>
                    </header>
                    <div className="modal__corpo">{children}</div>
                </div>
            </div>
        </div>,
        document.body
    );
}
