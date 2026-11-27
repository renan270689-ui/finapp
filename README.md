# A Dois — Finanças do Casal

App web instalável (PWA) para o casal lançar receitas e despesas **ao mesmo tempo**, cada um no seu celular, com **sincronização em tempo real**, **notificação quando o outro lança algo** e **painel do mês**.

## O que o app faz

- **Painel**: saldo em conta hoje, resultado do mês, saldo previsto no fim do mês, receitas × despesas, a pagar × a receber, % das contas pagas, próximas contas, gráfico por categoria, últimos 6 meses e despesas por responsável.
- **Lançamentos**: lista por dia com busca e filtros (tipo/status), marcar como pago com um toque, editar e excluir.
- **Contas**: abas *A pagar*, *Atrasadas* (de todos os meses), *Pagas* e *A receber*. Alerta vermelho no painel quando há conta vencida.
- **Repetição**: despesa/receita mensal (cria 12 meses) ou parcelada (informa o total e o nº de parcelas). Edição e exclusão "só esta / esta e as próximas / toda a série".
- **Tempo real + notificações**: quando um lança, edita, paga ou exclui, o outro recebe o aviso na hora (no app, e no sistema do celular se as notificações estiverem ativas). Sininho com histórico de atividades.
- **Convite por código**: um cria o espaço, o outro entra com um código de 6 letras.
- **Funciona offline**: lança sem internet e sincroniza quando voltar.
- Categorias personalizadas, saldo inicial, tema claro/escuro, exportação CSV (abre direto no Excel).
- **Multi-casal desde o início**: cada casal tem seu espaço isolado pelas regras de segurança — base pronta para vender.

## Arquivos

| Arquivo | Para que serve |
|---|---|
| `index.html`, `styles.css`, `app.js` | O app |
| `config.js` | **Único arquivo que você precisa editar** (chaves do Firebase) |
| `sw.js`, `manifest.webmanifest`, `icons/` | Instalação no celular, offline e push |
| `firestore.rules` | Regras de segurança do banco |
| `functions/` | (Opcional) envio de push com o app fechado |
| `firebase.json` | Configuração de deploy do Firebase |

---

## 1. Testar agora (modo demonstração)

Com `config.js` vazio, o app roda em **modo demonstração**: os dados ficam só no navegador.

1. Suba os arquivos para o seu repositório do GitHub Pages (ex.: substitua o conteúdo de `finapp/`).
2. Abra o link, entre como "Renan", crie o espaço (com dados de exemplo).
3. Abra **outra aba** no mesmo navegador, entre com outro nome e use o código de convite (em *Ajustes*). Lance algo em uma aba e veja a notificação chegar na outra.

> No modo demo a sincronização é só entre abas do mesmo navegador. Para usar em dois celulares, faça o passo 2.

## 2. Ativar a sincronização real (Firebase — gratuito)

> ✅ **Já feito** no projeto `adois-financas` (conta renan270689@gmail.com): login por e-mail e Google, banco em São Paulo, regras publicadas, domínio `renan270689-ui.github.io` autorizado e chaves no `config.js`. Os passos abaixo ficam como referência.


1. Acesse <https://console.firebase.google.com> → **Adicionar projeto** (ex.: `adois-financas`). Pode desativar o Google Analytics.
2. **Authentication** → *Vamos começar* → em *Método de login*, ative **E-mail/senha** e **Google**.
3. **Authentication → Configurações → Domínios autorizados** → adicione `renan270689-ui.github.io` (ou o seu domínio).
4. **Firestore Database** → *Criar banco de dados* → modo **produção** → local **southamerica-east1 (São Paulo)**.
5. **Firestore → Regras** → apague o conteúdo, cole o arquivo `firestore.rules` inteiro → **Publicar**.
6. **Configurações do projeto (⚙️) → Seus apps → `</>` Web** → registre o app → copie o objeto `firebaseConfig` e cole em `config.js`.
7. Publique de novo no GitHub Pages. Pronto: cada um cria sua conta, um cria o espaço e o outro entra pelo código.

> As chaves do `firebaseConfig` podem ficar públicas: quem protege os dados são as regras do passo 5.

## 3. Instalar no celular

- **Android (Chrome)**: abra o link → *Ajustes* no app → **Instalar app** (ou menu ⋮ → *Instalar app*).
- **iPhone (Safari)**: botão **Compartilhar** → **Adicionar à Tela de Início**. Abra sempre pelo ícone.

Depois, em *Ajustes* → **Ativar notificações neste aparelho** (nos dois celulares).

## 4. (Opcional) Notificação com o app FECHADO

Sem este passo, o aviso chega com o app aberto ou em segundo plano. Para receber mesmo com o app fechado:

1. Mude o projeto para o plano **Blaze** (pago por uso; o volume de um casal fica dentro da cota gratuita — configure um alerta de orçamento de R$ 5 por segurança).
2. **Configurações do projeto → Cloud Messaging → Certificados push da Web → Gerar par de chaves**. Cole a chave em `vapidKey` no `config.js`.
3. No computador, com Node.js instalado, na pasta do projeto:
   ```bash
   npm install -g firebase-tools
   firebase login
   firebase use --add            # escolha o seu projeto
   cd functions && npm install && cd ..
   firebase deploy --only functions,firestore:rules
   ```
   Se o Firestore não estiver em São Paulo, ajuste `REGION` em `functions/index.js`.
4. Republique o site e toque em **Ativar notificações** de novo nos dois celulares.

> iPhone: push só funciona com o app instalado na Tela de Início (iOS 16.4+).

## Hospedagem alternativa
Em vez do GitHub Pages, dá para usar o Firebase Hosting: `firebase deploy --only hosting` (já configurado no `firebase.json`).

## Ao publicar uma nova versão
Altere `CACHE` no `sw.js` (ex.: `adois-v1.0.1`) para que os celulares baixem a versão nova.

---

## Caminho para vender

O app já é **multi-casal** (cada espaço isolado) e tem marca configurável em `config.js`. Próximos passos sugeridos:

1. **Domínio e marca próprios** (ex.: adois.app) + página de vendas.
2. **Assinatura**: Stripe ou Mercado Pago (Pix/cartão) com um campo `plano` no espaço e bloqueio de recursos premium (ex.: mais de 6 meses de histórico, metas, relatórios PDF).
3. **LGPD**: política de privacidade, termos de uso e botão "excluir minha conta e dados".
4. **Lojas de apps**: empacotar este mesmo PWA com PWABuilder (Google Play) ou Capacitor (App Store).
5. **Recursos premium**: metas/orçamento por categoria, cartões de crédito com fatura, anexos de comprovantes, divisão automática de contas entre o casal, relatório mensal por e-mail.
