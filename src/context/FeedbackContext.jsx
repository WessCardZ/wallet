import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import Modal from "../components/ui/Modal";
import Icone from "../components/ui/Icone";

// Feedback visual para o usuário:
//   toast({ tipo, mensagem, acao })   -> aviso rápido no canto da tela
//   confirmar({ titulo, ... })        -> Promise<boolean>   (substitui window.confirm)
//   escolher({ titulo, opcoes })      -> Promise<valor|null> (substitui window.prompt)
// Substitui os alert/confirm/prompt do navegador, que bloqueiam a tela e
// ficam feios (e difíceis de usar) no celular.

const FeedbackContext = createContext(null);

function Toast({ toast, onFechar }) {
    useEffect(() => {
        const timer = setTimeout(() => onFechar(toast.id), toast.duracao);
        return () => clearTimeout(timer);
    }, [toast, onFechar]);

    const icone = toast.tipo === "erro" ? "info" : toast.tipo === "info" ? "info" : "check";
    return (
        <div className={`toast toast--${toast.tipo}`} role={toast.tipo === "erro" ? "alert" : "status"}>
            <Icone nome={icone} tamanho={18} />
            <span className="toast__texto">{toast.mensagem}</span>
            {toast.acao && (
                <button
                    type="button"
                    className="toast__acao"
                    onClick={() => {
                        toast.acao.onClick();
                        onFechar(toast.id);
                    }}
                >
                    {toast.acao.rotulo}
                </button>
            )}
        </div>
    );
}

export function FeedbackProvider({ children }) {
    const [toasts, setToasts] = useState([]);
    const [dialogo, setDialogo] = useState(null);
    const contador = useRef(0);
    const dialogoRef = useRef(null);
    dialogoRef.current = dialogo;

    const fecharToast = useCallback((id) => setToasts((l) => l.filter((t) => t.id !== id)), []);

    const toast = useCallback((opcoes) => {
        const o = typeof opcoes === "string" ? { mensagem: opcoes } : opcoes;
        const novo = {
            id: ++contador.current,
            tipo: o.tipo ?? "sucesso",
            mensagem: o.mensagem,
            acao: o.acao,
            duracao: o.duracao ?? (o.acao || o.tipo === "erro" ? 6000 : 3500),
        };
        setToasts((l) => [...l.slice(-2), novo]);
    }, []);

    const abrirDialogo = useCallback((dados, valorSeSubstituido) => {
        dialogoRef.current?.resolve(valorSeSubstituido);
        return new Promise((resolve) => setDialogo({ ...dados, resolve }));
    }, []);

    const confirmar = useCallback((opcoes) => abrirDialogo({ tipo: "confirmar", ...opcoes }, false), [abrirDialogo]);
    const escolher = useCallback((opcoes) => abrirDialogo({ tipo: "escolher", ...opcoes }, null), [abrirDialogo]);

    const responder = (valor) => {
        dialogo?.resolve(valor);
        setDialogo(null);
    };

    const valor = useMemo(() => ({ toast, confirmar, escolher }), [toast, confirmar, escolher]);

    return (
        <FeedbackContext.Provider value={valor}>
            {children}

            <div className="toasts" aria-live="polite">
                {toasts.map((t) => (
                    <Toast key={t.id} toast={t} onFechar={fecharToast} />
                ))}
            </div>

            {dialogo?.tipo === "confirmar" && (
                <Modal
                    titulo={dialogo.titulo}
                    descricao={dialogo.mensagem}
                    largura="sm"
                    onFechar={() => responder(false)}
                >
                    <div className="form__acoes">
                        <button type="button" className="btn btn--fantasma" onClick={() => responder(false)}>
                            {dialogo.cancelar ?? "Cancelar"}
                        </button>
                        <button
                            type="button"
                            data-autofocus
                            className={`btn ${dialogo.perigo ? "btn--perigo" : "btn--primario"}`}
                            onClick={() => responder(true)}
                        >
                            {dialogo.confirmar ?? "Confirmar"}
                        </button>
                    </div>
                </Modal>
            )}

            {dialogo?.tipo === "escolher" && (
                <Modal
                    titulo={dialogo.titulo}
                    descricao={dialogo.mensagem}
                    largura="sm"
                    onFechar={() => responder(null)}
                >
                    <div className="opcoes">
                        {dialogo.opcoes.map((op) => (
                            <button
                                key={op.valor}
                                type="button"
                                className={`opcao ${op.perigo ? "opcao--perigo" : ""}`}
                                onClick={() => responder(op.valor)}
                            >
                                <strong>{op.rotulo}</strong>
                                {op.descricao && <span>{op.descricao}</span>}
                            </button>
                        ))}
                    </div>
                    <div className="form__acoes">
                        <button type="button" className="btn btn--fantasma" onClick={() => responder(null)}>
                            Cancelar
                        </button>
                    </div>
                </Modal>
            )}
        </FeedbackContext.Provider>
    );
}

export function useFeedback() {
    const ctx = useContext(FeedbackContext);
    if (!ctx) throw new Error("useFeedback precisa estar dentro de <FeedbackProvider>");
    return ctx;
}
