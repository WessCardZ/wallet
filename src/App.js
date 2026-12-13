import { BrowserRouter as Router, Routes, Route, Navigate } from "react-router-dom";

import { ThemeProvider } from "./context/ThemeContext";
import { AuthProvider, RequireAuth } from "./context/AuthContext";
import { FeedbackProvider } from "./context/FeedbackContext";

import Login from "./pages/Login";
import Wallet from "./pages/Wallet";
import ConfigAccount from "./pages/ConfigAccount";

import Painel from "./pages/wallet/Painel";
import HistoricoPage from "./pages/wallet/HistoricoPage";
import Saidas from "./pages/wallet/Saidas";
import Entradas from "./pages/wallet/Entradas";
import Configuracoes from "./pages/wallet/Configuracoes";
import DiasRemovidos from "./components/DiasRemovidos";

function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <FeedbackProvider>
          <Router>
            <Routes>
              <Route path="/" element={<Login />} />
              <Route path="/config" element={<RequireAuth><ConfigAccount /></RequireAuth>} />

              <Route path="/wallet" element={<RequireAuth><Wallet /></RequireAuth>}>
                <Route index element={<Painel />} />
                <Route path="historico" element={<HistoricoPage />} />
                <Route path="saidas" element={<Saidas />} />
                <Route path="entradas" element={<Entradas />} />
                <Route path="configuracoes" element={<Configuracoes />} />
                <Route path="configuracoes/dias" element={<DiasRemovidos />} />
              </Route>

              <Route path="*" element={<Navigate to="/wallet" replace />} />
            </Routes>
          </Router>
        </FeedbackProvider>
      </AuthProvider>
    </ThemeProvider>
  );
}

export default App;
