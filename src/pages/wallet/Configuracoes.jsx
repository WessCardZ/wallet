import { useState } from "react";
import { Link, useOutletContext } from "react-router-dom";
import Icone from "../../components/ui/Icone";
import Segmentado from "../../components/ui/Segmentado";
import ConfigForm from "../../components/ConfigForm";
import CartaoModal from "../../components/CartaoModal";
import { explicarCartao } from "../../components/CartaoCampos";
import { useFeedback } from "../../context/FeedbackContext";
import { useTheme } from "../../context/ThemeContext";
import { MESES } from "../../lib/datas";

export default function Configuracoes() {
    const { config, salvarConfig, salvarCartao, removerCartao, periodo, email, onSair, carteira } = useOutletContext();
    const { toast, confirmar } = useFeedback();
    const [editandoCartao, setEditandoCartao] = useState(null); // null | "novo" | cartão

    async function remover(cartao) {
        const ok = await confirmar({
            titulo: `Remover o cartão ${cartao.nome}?`,
            mensagem: "Nada é apagado: as compras já lançadas continuam onde estão, mas passam a contar em “Sem banco” e o dia de fechamento deixa de ser lembrado.",
            confirmar: "Remover",
            perigo: true,
        });
        if (!ok) return;
        try {
            await removerCartao(cartao.id);
            toast("Cartão removido");
        } catch {
            toast({ tipo: "erro", mensagem: "Não foi possível remover. Tente de novo." });
        }
    }
    const { tema, definirTema } = useTheme();

    return (
        <div className="pilha pilha--estreita">
            <section className="cartao">
                <header className="cartao__cabecalho">
                    <div>
                        <h2 className="cartao__titulo">Rendimento</h2>
                        <p className="cartao__sub">Define a receita base de cada mês.</p>
                    </div>
                </header>
                <ConfigForm
                    inicial={config}
                    periodo={periodo}
                    diasRemovidos={carteira?.diasRemovidos ?? []}
                    rotuloSalvar="Salvar alterações"
                    onSalvar={async (nova) => {
                        await salvarConfig(nova);
                        toast("Configuração salva");
                    }}
                >
                    {config.tipo === "pj" && (
                        <Link to="/wallet/configuracoes/dias" className="btn btn--secundario">
                            <Icone nome="calendario" /> Folgas do trabalho de {MESES[periodo.mes]}
                        </Link>
                    )}
                </ConfigForm>
            </section>

            <section className="cartao" aria-labelledby="titulo-cartoes">
                <header className="cartao__cabecalho">
                    <div>
                        <h2 id="titulo-cartoes" className="cartao__titulo">Cartões e bancos</h2>
                        <p className="cartao__sub">
                            O dia de fechamento da fatura decide em que mês cada compra cai: antes de fechar, num mês; depois, no seguinte.
                        </p>
                    </div>
                    <button type="button" className="btn btn--primario btn--pequeno" onClick={() => setEditandoCartao("novo")}>
                        <Icone nome="mais" tamanho={16} /> Novo cartão
                    </button>
                </header>

                {config.cartoes.length === 0 ? (
                    <p className="texto-suave">
                        Nenhum cartão cadastrado. Sem ele, toda compra feita num mês cai no mês seguinte.
                    </p>
                ) : (
                    <ul className="lista">
                        {config.cartoes.map((c) => (
                            <li key={c.id} className="mov cartao-item">
                                <div className="cartao-item__corpo">
                                    <span className="mov__icone mov__icone--saida"><Icone nome="cartao" tamanho={18} /></span>
                                    <span className="mov__texto">
                                        <span className="mov__titulo">{c.nome}</span>
                                        <span className="mov__meta">
                                            Fecha dia {c.diaFechamento} · vence {c.vence === "mesmo" ? "no mesmo mês" : "no mês seguinte"}
                                        </span>
                                        <span className="mov__meta">{explicarCartao(c).join(" ")}</span>
                                    </span>
                                </div>
                                <div className="mov__acoes">
                                    <button type="button" className="btn btn--secundario btn--pequeno" onClick={() => setEditandoCartao(c)}>
                                        <Icone nome="editar" tamanho={16} /> Editar
                                    </button>
                                    <button type="button" className="btn btn--perigo-suave btn--pequeno" onClick={() => remover(c)}>
                                        <Icone nome="lixeira" tamanho={16} /> Remover
                                    </button>
                                </div>
                            </li>
                        ))}
                    </ul>
                )}
            </section>

            <section className="cartao">
                <header className="cartao__cabecalho">
                    <div>
                        <h2 className="cartao__titulo">Aparência</h2>
                        <p className="cartao__sub">“Automático” segue o tema do seu aparelho.</p>
                    </div>
                </header>
                <Segmentado
                    rotulo="Tema"
                    value={tema}
                    onChange={definirTema}
                    opcoes={[
                        { valor: "auto", rotulo: "Automático" },
                        { valor: "claro", rotulo: "Claro", icone: "sol" },
                        { valor: "escuro", rotulo: "Escuro", icone: "lua" },
                    ]}
                />
            </section>

            <section className="cartao">
                <header className="cartao__cabecalho">
                    <div>
                        <h2 className="cartao__titulo">Conta</h2>
                        <p className="cartao__sub">{email}</p>
                    </div>
                    <button type="button" className="btn btn--perigo-suave btn--pequeno" onClick={onSair}>
                        <Icone nome="sair" tamanho={16} /> Sair
                    </button>
                </header>
            </section>

            {editandoCartao && (
                <CartaoModal
                    inicial={editandoCartao === "novo" ? undefined : editandoCartao}
                    onFechar={() => setEditandoCartao(null)}
                    onSalvar={async (c) => {
                        try {
                            await salvarCartao(c);
                            toast(editandoCartao === "novo" ? "Cartão adicionado" : "Cartão atualizado");
                        } catch (err) {
                            toast({ tipo: "erro", mensagem: "Não foi possível salvar o cartão. Tente de novo." });
                            throw err;
                        }
                    }}
                />
            )}
        </div>
    );
}
