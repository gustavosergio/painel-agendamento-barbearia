# TF Barber Truck · Agendamento

Site da barbearia, agenda do cliente e painel administrativo. Em produção, os agendamentos ficam no Supabase. O servidor local pode usar SQLite para demonstrações.

## Onde encontrar cada arquivo

| Pasta ou arquivo | Para que serve |
| --- | --- |
| `src/` | Código React e TypeScript, componentes, chamadas à API e estilos. |
| `public/` | Logo, fotos e vídeo publicados com os nomes originais. |
| `api/agenda.mjs` | Endpoint público da Vercel para catálogo, disponibilidade e criação de reservas. |
| `api/admin.mjs` | Endpoint protegido para login, perfil, bloqueios, agendamentos e dados do financeiro. |
| `server/agenda.mjs` | Regras de serviços, preços, expediente e disponibilidade. |
| `server/agenda-store.mjs` | Conexão com o Supabase e gravação das reservas. |
| `server/server.mjs` | Servidor iniciado por `npm start`. Serve o build e usa SQLite quando não há conexão configurada com o Supabase. |
| `database/supabase-agenda.sql` | Cria e atualiza tabelas, restrições de reserva e numeração no Supabase. |
| `database/supabase-ca.crt` | Certificado público usado para verificar a conexão com o Supabase. |
| `index.html` | Entrada da página inicial, em `/`. |
| `agendar.html` | Entrada da agenda do cliente, em `/agendar`. |
| `admin.html` | Entrada do painel da barbearia, em `/admin`. |
| `privacidade.html` | Entrada da página de privacidade, em `/privacidade`. |
| `404.html` | Página exibida quando o endereço não existe. |
| `package.json` | Dependências e comandos, como `npm start` e `npm run build`. |
| `package-lock.json` | Versões exatas das dependências instaladas com `npm ci`. |
| `vite.config.ts` | Configura o build e define as entradas HTML. |
| `tsconfig.json` | Configura a verificação do TypeScript. |
| `vercel.json` | Define rotas, redirecionamentos, cabeçalhos e cache em produção. |
| `.env.example` | Modelo das variáveis de ambiente para desenvolvimento. |
| `.env.local` | Configuração privada gerada ou usada pelas ferramentas locais. O servidor de `npm start` lê `.env`. |
| `.gitattributes` | Configura como o Git trata arquivos de texto e finais de linha. |
| `.gitignore` | Define o que fica fora do controle de versão. |
| `.vercelignore` | Define o que não é enviado à Vercel. |
| `.githooks/` | Validação do padrão das mensagens de commit. |
| `AGENTS.md` | Instruções de contribuição para agentes que trabalham no repositório. |
| `README.md` | Guia do projeto, da execução local e da publicação. |
| `.vercel/` | Vínculo com o projeto da Vercel e arquivos locais de trabalho. |
| `data/` | Banco SQLite local. Pode conter reservas de teste. |
| `dist/` | Saída gerada pelo build. |
| `node_modules/` | Dependências instaladas pelo npm. |

O Vite usa os HTML da raiz para gerar os nomes de saída que as rotas da Vercel e o servidor local esperam. Para editar as telas, comece em `src/`.

## Experimentar

Com Node.js 24 ou mais recente, execute `npm ci` e `npm start` na raiz. O comando compila o frontend em React, TypeScript e Tailwind com Vite e inicia o servidor local em <http://localhost:3000>. A agenda fica em <http://localhost:3000/agendar>. Use dados fictícios durante a demonstração.

O expediente é de segunda a sexta das 10h às 19h e sábado das 9h às 16h, no fuso de Recife. Os horários de início seguem intervalos de 30 minutos. O expediente, os serviços e os preços ficam definidos em `server/agenda.mjs`.

## Commits

Use Conventional Commits no formato `tipo(escopo): resumo`. Em cada clone, execute `git config --local core.hooksPath .githooks` para ativar a validação da mensagem. Consulte [AGENTS.md](AGENTS.md) para os tipos e exemplos.

## Hospedar

Na Vercel, conecte o Supabase do Marketplace ao projeto em Production. A função usa `POSTGRES_URL` fornecida pela integração ou `DATABASE_URL` se você configurar manualmente a URI do pooler de transações. A tabela de reservas é criada em um esquema privado no primeiro acesso à disponibilidade. Publique com `npx vercel --prod`.

O arquivo `database/supabase-ca.crt` contém o [certificado público do Supabase](https://supabase-downloads.s3-ap-southeast-1.amazonaws.com/prod/ssl/prod-ca-2021.crt) para verificar a conexão com o banco.

Para hospedar como serviço Node.js independente, use HTTPS, `NODE_ENV=production` e armazenamento persistente para `data/`. A variável `PORT` define a porta, com 3000 como padrão.

## Painel de agenda

Crie a conta do barbeiro em **Authentication → Users** no Supabase. Configure o **User UID** autorizado como `ADMIN_USER_ID`, o nome de usuário como `ADMIN_USERNAME` e o e-mail dessa conta como `ADMIN_LOGIN_EMAIL` na Vercel. Mantenha `SUPABASE_URL` e a chave pública (`SUPABASE_PUBLISHABLE_KEY` ou `SUPABASE_ANON_KEY`) disponíveis no servidor. A integração do Marketplace pode fornecer essas variáveis. Acesse `/admin` com o nome de usuário e a senha do Supabase Auth. A autenticação local do painel também usa o Supabase quando configurado. Use um banco de desenvolvimento para testes de escrita.

A migração `database/supabase-agenda.sql` roda sob bloqueio transacional na primeira conexão. Reservas legadas passadas são classificadas como concluídas e as futuras como confirmadas. Se existirem reservas futuras legadas no mesmo telefone, revise os casos com a barbearia antes da migração. O banco rejeita qualquer conflito em vez de escolher qual reserva liberar.

Solicitações do site ficam pendentes. O cliente envia a mensagem de confirmação pelo WhatsApp com o código, e o barbeiro confirma ou desmarca no painel. Encaixes manuais entram confirmados e usam a mesma restrição de ocupação. Para bloquear um dia inteiro, deixe o intervalo de 00:00 a 24:00.

Troque a versão nos caminhos do vídeo do hero sempre que substituir os arquivos, pois os endereços versionados usam cache de um ano. A disponibilidade é consultada sem cache.
