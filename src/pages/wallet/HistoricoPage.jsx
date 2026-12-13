import { useState } from "react";
import { useOutletContext } from "react-router-dom";
import { TODOS } from "../../lib/porBanco";
import EstadoDoMes from "../../components/EstadoDoMes";
import Historico from "../../components/Historico";

export default function HistoricoPage() {
    const { historico, movAcoes, periodo, estado, recarregar, abrirNovo, carteira, config, uid, irParaMes } = useOutletContext();
    // Banco e período dos totais ficam aqui para não voltarem a "Todos" ao trocar de mês.
    const [banco, setBanco] = useState(TODOS);
    const [escopo, setEscopo] = useState("mes");
    return (
        <EstadoDoMes estado={estado} onTentar={recarregar}>
            <Historico
                movimentos={historico}
                acoes={movAcoes}
                periodo={periodo}
                onNovo={() => abrirNovo()}
                carteira={carteira}
                cartoes={config.cartoes}
                uid={uid}
                onIrParaMes={irParaMes}
                bancoEscolhido={banco}
                onBanco={setBanco}
                escopo={escopo}
                onEscopo={setEscopo}
            />
        </EstadoDoMes>
    );
}
