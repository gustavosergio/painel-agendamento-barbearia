# TF Barber Truck · Agendamento

Demonstração do agendamento para clientes. A página lista os horários livres, confirma reservas de 30 minutos e guarda os agendamentos em SQLite.

## Experimentar

Com Node.js 24 ou mais recente, execute `npm ci` e `npm start` na raiz. O comando compila o frontend em React, TypeScript e Tailwind com Vite e inicia o servidor local em <http://localhost:3000>. A agenda fica em <http://localhost:3000/agendar>. Use dados fictícios durante a demonstração.

O expediente é de segunda a sexta das 10h às 19h e sábado das 9h às 16h, no fuso de Recife. Cada serviço ocupa 30 minutos. O expediente, os serviços e os preços ficam definidos em `agenda.mjs`.

## Commits

Use Conventional Commits no formato `tipo(escopo): resumo`. Em cada clone, execute `git config --local core.hooksPath .githooks` para ativar a validação da mensagem. Consulte [AGENTS.md](AGENTS.md) para os tipos e exemplos.

## Hospedar

Na Vercel, conecte o Supabase do Marketplace ao projeto em Production. A função usa `POSTGRES_URL` fornecida pela integração ou `DATABASE_URL` se você configurar manualmente a URI do pooler de transações. A tabela de reservas é criada em um esquema privado no primeiro acesso à disponibilidade. Publique com `npx vercel --prod`.

O arquivo `supabase-ca.crt` contém o [certificado público do Supabase](https://supabase-downloads.s3-ap-southeast-1.amazonaws.com/prod/ssl/prod-ca-2021.crt) para verificar a conexão com o banco.

Para hospedar como serviço Node.js independente, use HTTPS, `NODE_ENV=production` e armazenamento persistente para `data/`. A variável `PORT` define a porta, com 3000 como padrão.
