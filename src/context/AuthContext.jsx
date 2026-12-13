import { createContext, useContext, useEffect, useMemo, useState } from "react";
import { Navigate } from "react-router-dom";
import { auth, onAuthStateChanged } from "../firebase";
import TelaCarregando from "../components/ui/TelaCarregando";

// Uma única assinatura do estado de login para o app todo. Antes, cada página
// lia `auth.currentUser` na montagem — que é null logo após recarregar a
// página, deixando a tela de configuração presa em "Carregando...".

const AuthContext = createContext({ user: null, pronto: false });

export function AuthProvider({ children }) {
    const [estado, setEstado] = useState({ user: null, pronto: false });

    useEffect(
        () => onAuthStateChanged(auth, (user) => setEstado({ user, pronto: true })),
        []
    );

    const valor = useMemo(() => estado, [estado]);
    return <AuthContext.Provider value={valor}>{children}</AuthContext.Provider>;
}

export const useAuth = () => useContext(AuthContext);

/** Protege rotas: sem login volta para a tela inicial. */
export function RequireAuth({ children }) {
    const { user, pronto } = useAuth();
    if (!pronto) return <TelaCarregando texto="Verificando login..." />;
    if (!user) return <Navigate to="/" replace />;
    return children;
}
