# Sobrinha — o que mudou e por quê

Rode como sempre: `npm install` e `npm start`. As dependências (`package.json`) não mudaram.

## 1. Estrutura nova

```
src/
  lib/          lógica pura, sem React nem Firebase (e testada: npm test)
    datas.js      datas em "AAAA-MM-DD" no horário local (nunca toISOString)
    dinheiro.js   interpretar / formatar valores, centavos
    modelo.js     formato dos dados, normalização, validação
    calculos.js   saldo, resumo, histórico, filtros
    competencia.js em que mês cada coisa cai
    porBanco.js   total por banco / cartão, "Sem banco" e acumulado do ano
  hooks/        useConfig, useWallet (estado + gravação), useAcoesMovimento
  context/      Auth, Theme, Feedback (toasts e confirmações no lugar de alert/confirm/prompt)
  components/   ui/ (campos, modal, segmentado…) + formulários, lista, histórico, layout
  pages/        Login, ConfigAccount, Wallet (layout) + pages/wallet/ (Painel, Histórico, Saídas, Entradas, Configurações)
  styles/       tokens → base → layout → components → pages (substitui os 7 CSS antigos)
```

Rotas: `/` login · `/config` primeira configuração · `/wallet` painel · `/wallet/historico` · `/wallet/saidas?aba=gastos|fixos|bancos` · `/wallet/entradas` · `/wallet/configuracoes` · `/wallet/configuracoes/dias`.

## 2. Dados no Firestore

Os caminhos **não mudaram**: `users/{uid}/config/data` e `wallets/{uid}/meses/{AAAA-MM}` (campos `gastos`, `gastosFixos`, `extras`, `bancos`, `diasRemovidos`).
Só foram acrescentados campos **opcionais**, então o que você já tem continua funcionando sem migração:

| Campo | Onde | Para quê |
|---|---|---|
| `id` | todo item | ações por id, não por posição na lista |
| `data` ("AAAA-MM-DD") | todo item | quando aconteceu; pode ser retroativa |
| `descricao` | todo item | detalhe livre |
| `criadoEm` | todo item | desempate de ordem no histórico |
| `ajustes[]` | gastos | valores somados depois ("Somar valor"), com data e descrição |
| `tipo: "valor" \| "hora"` | extras | "dinheiro a mais" (nome, origem, valor, recebido, data) ou horas extras (horas, minutos, valorHora). Extra antigo sem `tipo` é tratado como hora |
| `recebido` | extras | `false` = a receber |
| `caiEm` ("AAAA-MM") | bancos, gastos com cartão e horas extras | mês em que a conta/horas **caem** (veja a seção 3) |
| `cartaoId`, `cartaoNome` | gastos, gastosFixos e bancos | qual banco / cartão. `null` ou ausente = **"Sem banco"** (veja a seção 6b) |
| `cartoes[]` | `users/{uid}/config/data` | cartões cadastrados: `{ id, nome, diaFechamento, vence }` |

Itens antigos aparecem como "Sem data" até você editar e escolher uma data.
**O documento do mês X guarda tudo o que CAI em X.** Gasto e dinheiro a mais vão para o mês da `data`; compra no cartão e horas extras vão para o mês `caiEm` (lançar um gasto de `15/01/2027` estando em dezembro grava em `2027-01`). Itens antigos, sem `caiEm`, ficam onde já estavam e **não mudam de mês sozinhos** nem quando editados.

## 3. Regra financeira (mês de trabalho × mês em que o dinheiro cai)

A visão do **mês X** mostra o que **cai em X**:

| Item | Cai em X quando… |
|---|---|
| Salário (PJ) | foi trabalhado em **X-1**. Dias e folgas do trabalho ficam no documento de X-1. |
| Horas extras | foram trabalhadas em X-1 (igual ao salário). A `data` é o dia trabalhado. |
| Dinheiro a mais | a `data` (recebimento) é em X. |
| Gastos e fixos | a `data` é em X. |
| Cartão / banco | a fatura é paga em X. Compra **antes** do dia de fechamento entra na fatura do mês; **no dia ou depois**, na seguinte. A fatura vence no mês seguinte ao fechamento (padrão) ou no mesmo mês, conforme o cartão. Sem cartão cadastrado, a compra de um mês cai no seguinte. O mês pode ser trocado à mão ("Cai em"). |

**Sobra de X = entra em X − sai em X.** O `pago` continua sem alterar o saldo.

A tela também mostra **"Cai em {mês seguinte}"**: o trabalho de X (o mês inteiro, menos as folgas marcadas) + horas extras e dinheiro já lançados para lá − saídas já lançadas para lá. É a "Projeção para Janeiro" do site antigo.

Em Janeiro, o salário vem de Dezembro do ano anterior, e assim por diante. O app carrega, só para leitura, o mês anterior (folgas) e o seguinte (projeção); se algum deles falhar, o mês todo mostra erro em vez de um número calculado sem as folgas.

**Não existe mais "Livre por dia"**: ele dividia dinheiro que ainda não entrou pelos dias do mês.

**Seus números por mês mudam** em relação ao site antigo e à versão anterior desta refatoração: o antigo somava o trabalho de Dezembro com os gastos de Dezembro; agora a sobra de Dezembro usa o trabalho de Novembro. Os dados salvos não foram alterados.

## 4. Funcionalidades pedidas

- **Dinheiro a mais**: Novo lançamento → "Dinheiro a mais" (ou aba Entradas). Soma no saldo, tem origem, descrição, data e "a receber/recebido". Aparece separado do salário no painel.
- **Cartões**: Configurações → "Cartões e bancos" (lista de bancos pronta, dia de fechamento e vencimento). No lançamento de compra você escolhe o cartão e vê em qual mês ela cai; dá para cadastrar um cartão novo ali mesmo.
- **Descrição** em gastos, fixos, bancos e extras. Aparece ao tocar no item.
- **Histórico**: um dia por bloco, mais recente primeiro (desempate por criação), com total do dia. Filtros por tipo (Tudo/Entradas/Saídas), situação, ordem e busca por nome/descrição/pessoa, com totais do filtro.
- **Data retroativa**: o campo de data vem preenchido com hoje (ou dia 1 se você está vendo outro mês) e tem botão "Hoje". Dá para escolher qualquer data.

## 4b. Histórico e total por banco / cartão

Veja a seção 6b (estrutura dos dados e como o total é calculado).

## 5. Bugs do código original corrigidos

1. Salvar em Configurações apagava o `salarioMensal` (o documento era sobrescrito sem ele). Agora usa `merge` e salva todos os campos.
2. Se a leitura da config falhasse, o app tratava como "usuário novo" e mandava para `/config` — risco de sobrescrever a config real. Agora mostra erro com "Tentar de novo".
3. `ConfigAccount` lia `auth.currentUser` na montagem e podia ficar em "Carregando…" para sempre. Agora usa o `AuthContext`.
4. O botão "+" dos gastos fixos chamava `onAddValor`, que não existia.
5. (Correção de uma leitura errada minha: o "Projeção para {mês seguinte}" do site antigo era proposital e agora é explícito na tela. Não era bug.)
6. O filtro `ehMeu` estava diferente na lista e no cálculo.
7. `toISOString()` mudava o dia depois das 21h no Brasil. Agora as datas são locais.
8. A fonte Poppins era usada mas nunca carregada. Agora é Inter (com fallback do sistema).
9. Gravações com estado "velho" podiam sobrescrever mudanças (closure). Agora há fila de gravação por mês, atualização otimista e **desfazer automático + aviso** se a gravação falhar.
10. Ações por posição na lista (`index`) trocadas por `id`.
11. `alert`/`confirm`/`prompt` trocados por toasts e janelas próprias.
12. `firebase.js` engolia erros; agora eles chegam à tela.
13. Removido o teste padrão "learn react" (falhava) e os CSS/arquivos sem uso.

## 6. Decisões que você pode querer mudar

- **Campo de valor estilo app de banco**: você digita só números e o valor sobe da direita (`4590` → `45,90`; `500` → `5,00`). Evita valor inválido e abre teclado numérico no celular. Se preferir digitar com vírgula, é só trocar `CampoMoeda.jsx`.
- **Pago/recebido automático**: gasto variável com data até hoje já nasce "pago"; fixos e bancos nascem pendentes; extra com data até hoje nasce "recebido". Dá para mudar no formulário.
- **Gasto fixo** continua replicando do mês escolhido até dezembro do mesmo ano. Ao remover, você escolhe "só este mês" ou "deste mês em diante". Há o botão **Copiar fixos do mês anterior** para virar o ano. Editar um fixo altera só aquele mês.
- **CLT**: "dias trabalhados" não se aplica (antes aparecia 30). O salário fixo aparece em todo mês.
- **Dia do fechamento**: compra feita **no dia** do fechamento já vai para a fatura seguinte (é o comportamento da maioria dos bancos). Se o seu banco funciona diferente, ajuste o "Cai em" na compra.
- **Horas extras** nascem como "a receber" até o mês em que caem passar; você pode marcar como recebidas.
- O histórico não mostra uma linha artificial para o salário-base.

## 6b. Total e histórico por banco / cartão

**Como os dados ficam.** Não existe lista separada por banco: o banco é um "rótulo" no próprio lançamento.

```
gastos[]       { …, cartaoId: "c-nu" | null, cartaoNome: "Nubank" | null, caiEm: "AAAA-MM" | null }
gastosFixos[]  { …, cartaoId: "c-nu" | null, cartaoNome: "Nubank" | null }      // só agrupa
bancos[]       { …, cartaoId: "c-nu" | null, cartaoNome, caiEm }                 // como antes
config.cartoes[] { id, nome, diaFechamento, vence }                              // dia de fechamento salvo
```

- **Sem banco** = `cartaoId` `null` ou ausente. Também conta como "Sem banco" um item cujo cartão foi removido da configuração (nada é apagado).
- Compras antigas da lista de bancos (feitas antes desta versão, sem `cartaoId`) são ligadas ao cartão **pelo nome**, se o nome bater com um cartão cadastrado (ignora maiúsculas e acentos). Se não bater, ficam em "Sem banco". Nada é regravado.
- **Gasto avulso com cartão** segue a mesma regra de uma compra de banco: `data` = dia da compra, `caiEm` = mês da fatura (pelo dia de fechamento, ajustável em "Cai em"), e o item vai para o documento daquele mês. Gasto avulso **sem banco** continua caindo no mês da `data`.
- **Gasto mensal (fixo) com cartão** só é agrupado por banco: continua repetindo mês a mês como antes e não tem "Cai em".
- Gasto com cartão nasce **pendente** (só é pago quando a fatura for paga); sem banco, continua nascendo pago se a data é até hoje.

**Como o total não duplica.** Cada lançamento pertence a **um** grupo só (Sem banco ou um cartão). `totaisPorBanco()` percorre `gastos`, `gastosFixos` e `bancos` uma vez, soma em centavos no grupo do item e garante:

```
total geral = Sem banco + soma dos cartões     (testado)
total geral = "Sai em {mês}" do painel          (testado)
```

Contas de outras pessoas (`ehMeu: false`) não entram no total, aparecem como "Fora do total". Entradas e "dinheiro a mais" nunca entram nesses totais.

**Onde ver.** Histórico → bloco **"Por banco / cartão"**: atalhos *Todos · Sem banco · cada cartão*, cada um com o seu total; ao escolher um, o resumo (total, quantidade, pago, falta pagar, dia de fechamento) e a lista abaixo mostram só aquele grupo, com data, descrição e valor. A escolha continua ao trocar de mês.
**Acumulado:** o botão **"Ano"** soma os 12 meses do ano (cada mês pela regra "o que cai nele"), mostrando mês a mês e o total do ano por grupo. Os 12 meses só são lidos do Firestore quando você abre "Ano" (e no botão "Atualizar"); tocar num mês abre aquele mês.

## 7. Segurança (recomendado)

O código não tem regras do Firestore. Sugestão para o Console do Firebase, para cada pessoa acessar só os próprios dados:

```
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    match /users/{uid}/{document=**}   { allow read, write: if request.auth != null && request.auth.uid == uid; }
    match /wallets/{uid}/{document=**} { allow read, write: if request.auth != null && request.auth.uid == uid; }
  }
}
```

## 8. Como foi verificado

Não foi possível rodar `npm install` / `react-scripts` no ambiente de desenvolvimento (sem rede). Por isso:

- 49 testes automáticos da lógica (`src/lib/lib.test.js` e `src/lib/porBanco.test.js`) — `npm test`.
- Comparação com o cálculo original em 200 cenários.
- App empacotado com esbuild, com Firebase e react-router simulados, e testado no Chrome em 390 px e 1280 px, claro e escuro: criar gasto retroativo, gasto em outro mês, dinheiro a mais, histórico (ordem, filtros, busca), marcar pago, remover, somar valor, trocar de mês (inclusive mês no formato antigo), falha de gravação (desfaz), falha de leitura, primeiro acesso, login com senha errada. Sem erros no console.
- Contraste de texto da paleta (claro e escuro) ≥ 4,5:1.

**Não foi testado** com o Firebase real nem com `react-router-dom`/CRA reais — rode `npm start` e me diga se algo aparecer.

## Ideias para depois

Categorias de gasto, editar a série inteira de um fixo, histórico do ano todo, exportar CSV.
