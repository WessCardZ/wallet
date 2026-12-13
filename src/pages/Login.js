import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
    auth,
    provider,
    signInWithPopup,
    signInWithEmailAndPassword,
    createUserWithEmailAndPassword,
    carregarConfig,
    signOut,
} from "../firebase";
import { useAuth } from "../context/AuthContext";
import Campo from "../components/ui/Campo";
import Icone from "../components/ui/Icone";
import TelaCarregando from "../components/ui/TelaCarregando";

const validarEmail = (email) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);

function mensagemDeErro(err) {
    switch (err?.code) {
        case "auth/invalid-credential":
        case "auth/invalid-login-credentials":
        case "auth/wrong-password":
        case "auth/user-not-found":
            return "E-mail ou senha incorretos.";
        case "auth/invalid-email":
            return "Digite um e-mail válido.";
        case "auth/email-already-in-use":
            return "Já existe uma conta com esse e-mail. Tente entrar.";
        case "auth/weak-password":
            return "A senha precisa ter pelo menos 6 caracteres.";
        case "auth/too-many-requests":
            return "Muitas tentativas. Aguarde um pouco e tente de novo.";
        case "auth/network-request-failed":
            return "Sem conexão. Verifique sua internet.";
        case "auth/popup-blocked":
            return "O navegador bloqueou a janela do Google. Libere pop-ups e tente de novo.";
        case "auth/popup-closed-by-user":
        case "auth/cancelled-popup-request":
            return null; // a pessoa só fechou a janela: não é erro
        default:
            return "Não foi possível concluir. Tente novamente.";
    }
}

function CampoSenha({ id, value, onChange, autoComplete, placeholder, ...resto }) {
    const [visivel, setVisivel] = useState(false);
    return (
        <div className="input-senha">
            <input
                id={id}
                type={visivel ? "text" : "password"}
                value={value}
                autoComplete={autoComplete}
                placeholder={placeholder}
                onChange={(e) => onChange(e.target.value)}
                {...resto}
            />
            <button
                type="button"
                className="btn-icone"
                aria-label={visivel ? "Ocultar senha" : "Mostrar senha"}
                aria-pressed={visivel}
                onClick={() => setVisivel((v) => !v)}
            >
                <Icone nome={visivel ? "olhoOff" : "olho"} />
            </button>
        </div>
    );
}

export default function Login() {
    const navigate = useNavigate();
    const { user, pronto } = useAuth();

    const [criando, setCriando] = useState(false);
    const [email, setEmail] = useState("");
    const [senha, setSenha] = useState("");
    const [confirmar, setConfirmar] = useState("");
    const [erros, setErros] = useState({});
    const [mensagem, setMensagem] = useState("");
    const [enviando, setEnviando] = useState(null); // "entrar" | "criar" | "google"
    const [falhaConfig, setFalhaConfig] = useState(false);
    const [tentativa, setTentativa] = useState(0);

    // Já logado: vai para o painel (ou para /config se nunca configurou).
    useEffect(() => {
        if (!pronto || !user) return undefined;
        let cancelado = false;
        setFalhaConfig(false);

        carregarConfig(user.uid)
            .then((config) => {
                if (!cancelado) navigate(config ? "/wallet" : "/config", { replace: true });
            })
            .catch((err) => {
                // Falha de rede NÃO é "sem configuração": não manda para /config.
                console.error(err);
                if (!cancelado) setFalhaConfig(true);
            });

        return () => {
            cancelado = true;
        };
    }, [pronto, user, navigate, tentativa]);

    if (!pronto || (user && !falhaConfig)) {
        return <TelaCarregando texto={user ? "Entrando..." : "Verificando login..."} />;
    }

    if (falhaConfig) {
        return (
            <div className="entrada">
                <div className="entrada__cartao entrada__cartao--centro">
                    <h1 className="entrada__titulo">Não foi possível entrar</h1>
                    <p className="texto-suave">Não conseguimos carregar seus dados. Verifique a conexão e tente de novo.</p>
                    <div className="form__acoes">
                        <button type="button" className="btn btn--fantasma" onClick={() => signOut()}>Sair</button>
                        <button type="button" className="btn btn--primario" onClick={() => setTentativa((t) => t + 1)}>Tentar de novo</button>
                    </div>
                </div>
            </div>
        );
    }

    async function enviar(e) {
        e.preventDefault();
        setMensagem("");

        const novos = {};
        if (!email.trim()) novos.email = "Digite seu e-mail.";
        else if (!validarEmail(email.trim())) novos.email = "Digite um e-mail válido.";
        if (!senha) novos.senha = "Digite sua senha.";
        else if (criando && senha.length < 6) novos.senha = "A senha precisa ter pelo menos 6 caracteres.";
        if (criando && senha !== confirmar) novos.confirmar = "As senhas não coincidem.";
        setErros(novos);
        if (Object.keys(novos).length) return;

        setEnviando(criando ? "criar" : "entrar");
        try {
            if (criando) await createUserWithEmailAndPassword(auth, email.trim(), senha);
            else await signInWithEmailAndPassword(auth, email.trim(), senha);
            // O redirecionamento acontece no efeito acima, quando o login é detectado.
        } catch (err) {
            setMensagem(mensagemDeErro(err) ?? "");
            setEnviando(null);
        }
    }

    async function entrarComGoogle() {
        setMensagem("");
        setEnviando("google");
        try {
            await signInWithPopup(auth, provider);
        } catch (err) {
            setMensagem(mensagemDeErro(err) ?? "");
            setEnviando(null);
        }
    }

    const ocupado = enviando !== null;

    return (
        <div className="entrada">
            <aside className="entrada__marca">
                <div className="marca marca--grande">
                    <span className="marca__logo"><Icone nome="carteira" tamanho={26} /></span>
                    <span className="marca__nome">Sobrinha</span>
                </div>
                <h2>Seu dinheiro do mês, claro como um extrato.</h2>
                <ul>
                    <li><Icone nome="check" tamanho={18} /> Saldo previsto e quanto dá para gastar por dia</li>
                    <li><Icone nome="check" tamanho={18} /> Dinheiro a mais separado do salário</li>
                    <li><Icone nome="check" tamanho={18} /> Histórico completo, com data e descrição</li>
                </ul>
            </aside>

            <main className="entrada__cartao">
                <div className="entrada__cabecalho">
                    <div className="marca marca--mobile">
                        <span className="marca__logo"><Icone nome="carteira" tamanho={20} /></span>
                        <span className="marca__nome">Sobrinha</span>
                    </div>
                    <h1 className="entrada__titulo">{criando ? "Criar conta" : "Entrar"}</h1>
                    <p className="texto-suave">
                        {criando ? "Leva menos de um minuto." : "Bem-vindo de volta."}
                    </p>
                </div>

                <form className="form" noValidate onSubmit={enviar}>
                    <Campo id="login-email" rotulo="E-mail" erro={erros.email}>
                        <input
                            type="email"
                            inputMode="email"
                            autoComplete="email"
                            placeholder="voce@exemplo.com"
                            value={email}
                            onChange={(e) => setEmail(e.target.value)}
                        />
                    </Campo>

                    <Campo id="login-senha" rotulo="Senha" erro={erros.senha}>
                        <CampoSenha
                            value={senha}
                            onChange={setSenha}
                            autoComplete={criando ? "new-password" : "current-password"}
                            placeholder={criando ? "Mínimo de 6 caracteres" : "Sua senha"}
                        />
                    </Campo>

                    {criando && (
                        <Campo id="login-confirmar" rotulo="Confirmar senha" erro={erros.confirmar}>
                            <CampoSenha value={confirmar} onChange={setConfirmar} autoComplete="new-password" placeholder="Repita a senha" />
                        </Campo>
                    )}

                    {mensagem && <p className="campo__erro" role="alert">{mensagem}</p>}

                    <button type="submit" className="btn btn--primario btn--bloco btn--grande" disabled={ocupado}>
                        {enviando === "entrar" || enviando === "criar" ? <span className="spinner" aria-label="Aguarde" /> : criando ? "Criar conta" : "Entrar"}
                    </button>
                </form>

                <div className="divisor"><span>ou</span></div>

                <button type="button" className="btn btn--google btn--bloco btn--grande" onClick={entrarComGoogle} disabled={ocupado}>
                    {enviando === "google" ? (
                        <span className="spinner" aria-label="Aguarde" />
                    ) : (
                        <>
                            <svg width="20" height="20" viewBox="0 0 48 48" aria-hidden="true" focusable="false">
                                <path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.8 2.4 30.3 0 24 0 14.6 0 6.5 5.4 2.6 13.2l7.9 6.1C12.4 13.6 17.7 9.5 24 9.5z" />
                                <path fill="#4285F4" d="M46.5 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.7c-.6 3-2.3 5.5-4.8 7.2l7.6 5.9c4.4-4.1 7-10.1 7-17.6z" />
                                <path fill="#FBBC05" d="M10.5 28.7c-.5-1.5-.8-3-.8-4.7s.3-3.2.8-4.7l-7.9-6.1C.9 16.4 0 20.1 0 24s.9 7.6 2.6 10.8l7.9-6.1z" />
                                <path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.6-5.9c-2.1 1.4-4.9 2.3-8.3 2.3-6.3 0-11.6-4.1-13.5-9.8l-7.9 6.1C6.5 42.6 14.6 48 24 48z" />
                            </svg>
                            Continuar com Google
                        </>
                    )}
                </button>

                <p className="entrada__troca">
                    {criando ? "Já tem conta?" : "Ainda não tem conta?"}{" "}
                    <button
                        type="button"
                        className="link-botao"
                        disabled={ocupado}
                        onClick={() => {
                            setCriando((c) => !c);
                            setErros({});
                            setMensagem("");
                        }}
                    >
                        {criando ? "Entrar" : "Criar conta"}
                    </button>
                </p>
            </main>
        </div>
    );
}
