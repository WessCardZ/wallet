import { useSearchParams, useOutletContext } from "react-router-dom";
import Icone from "../../components/ui/Icone";
import Segmentado from "../../components/ui/Segmentado";
import EstadoVazio from "../../components/ui/EstadoVazio";
import EstadoDoMes from "../../components/EstadoDoMes";
import Lista from "../../components/Lista";
import { useFeedback } from "../../context/FeedbackContext";
import { montarMovimentos, totaisDosMovimentos } from "../../lib/calculos";
import { formatarBRL } from "../../lib/dinheiro";
import { MESES, somarMeses } from "../../lib/datas";

const ABAS = {
    gastos: {
        colecao: "gastos",
        tipoNovo: "gasto",
        rotulo: "Gastos",
        botao: "Adicionar gasto",
        vazio: ["Nenhum gasto neste mês", "Registre compras e despesas do dia a dia, com data e descrição."],
    },
    fixos: {
        colecao: "gastosFixos",
        tipoNovo: "fixo",
        rotulo: "Fixos",
        botao: "Adicionar gasto fixo",
        vazio: ["Nenhum gasto fixo neste mês", "Aluguel, internet, assinaturas: cadastre uma vez e ele se repete até dezembro."],
    },
    bancos: {
        colecao: "bancos",
        tipoNovo: "banco",
        rotulo: "Cartão e bancos",
        botao: "Adicionar compra / fatura",
        vazio: ["Nenhuma fatura caindo neste mês", "Compras no cartão entram na fatura pelo dia de fechamento e caem no mês certo. Contas de outras pessoas não descontam do seu saldo."],
    },
};

export default function Saidas() {
    const { carteira, estado, recarregar, abrirNovo, movAcoes, periodo, acoes } = useOutletContext();
    const { toast } = useFeedback();
    const [params, setParams] = useSearchParams();
    const chave = ABAS[params.get("aba")] ? params.get("aba") : "gastos";
    const aba = ABAS[chave];

    const itens = carteira[aba.colecao];
    const movs = montarMovimentos(aba.colecao, itens);
    const totais = totaisDosMovimentos(movs);
    const aberto = totaisDosMovimentos(movs.filter((m) => !m.concluido)).saidas;

    const anterior = somarMeses(periodo.ano, periodo.mes, -1);

    async function copiarFixos() {
        const n = await acoes.copiarFixosDoMesAnterior();
        toast(
            n > 0
                ? `${n} ${n === 1 ? "gasto fixo copiado" : "gastos fixos copiados"} de ${MESES[anterior.mes]}`
                : { tipo: "info", mensagem: `Não havia gastos fixos em ${MESES[anterior.mes]}.` }
        );
    }

    return (
        <EstadoDoMes estado={estado} onTentar={recarregar}>
            <div className="pilha">
                <Segmentado
                    rotulo="Tipo de saída"
                    value={chave}
                    onChange={(v) => setParams({ aba: v }, { replace: true })}
                    opcoes={Object.entries(ABAS).map(([valor, a]) => ({ valor, rotulo: a.rotulo }))}
                />

                <section className="cartao">
                    <header className="cartao__cabecalho">
                        <div>
                            <h2 className="cartao__titulo">{aba.rotulo}</h2>
                            <p className="cartao__sub">
                                Total <strong>{formatarBRL(totais.saidas)}</strong>
                                {aberto > 0 && <> · falta pagar <strong>{formatarBRL(aberto)}</strong></>}
                            </p>
                        </div>
                        <button type="button" className="btn btn--primario btn--pequeno" onClick={() => abrirNovo(aba.tipoNovo)}>
                            <Icone nome="mais" tamanho={16} /> {aba.botao}
                        </button>
                    </header>

                    {itens.length === 0 ? (
                        <EstadoVazio icone={chave === "bancos" ? "cartao" : chave === "fixos" ? "repetir" : "saida"} titulo={aba.vazio[0]} texto={aba.vazio[1]}>
                            {chave === "fixos" && (
                                <button type="button" className="btn btn--secundario" onClick={copiarFixos}>
                                    <Icone nome="copiar" /> Copiar de {MESES[anterior.mes]}
                                </button>
                            )}
                        </EstadoVazio>
                    ) : (
                        <Lista colecao={aba.colecao} itens={itens} acoes={movAcoes} />
                    )}
                </section>
            </div>
        </EstadoDoMes>
    );
}
