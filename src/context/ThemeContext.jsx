import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";

// Tema: "auto" (segue o sistema), "claro" ou "escuro". A escolha fica no
// navegador e é aplicada em <html data-theme="...">; o CSS faz o resto.

const CHAVE = "sobrinha:tema";
const ThemeContext = createContext({ tema: "auto", definirTema: () => { } });

function lerTema() {
    try {
        const salvo = localStorage.getItem(CHAVE);
        return ["auto", "claro", "escuro"].includes(salvo) ? salvo : "auto";
    } catch {
        return "auto";
    }
}

export function ThemeProvider({ children }) {
    const [tema, setTema] = useState(lerTema);

    useEffect(() => {
        const raiz = document.documentElement;
        if (tema === "auto") raiz.removeAttribute("data-theme");
        else raiz.setAttribute("data-theme", tema === "claro" ? "light" : "dark");
    }, [tema]);

    const definirTema = useCallback((novo) => {
        setTema(novo);
        try {
            localStorage.setItem(CHAVE, novo);
        } catch {
            /* modo privado: tudo bem, só não persiste */
        }
    }, []);

    const valor = useMemo(() => ({ tema, definirTema }), [tema, definirTema]);
    return <ThemeContext.Provider value={valor}>{children}</ThemeContext.Provider>;
}

export const useTheme = () => useContext(ThemeContext);
