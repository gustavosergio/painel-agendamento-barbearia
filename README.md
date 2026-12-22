# TF Barber Truck · Agendamento

Demonstração do agendamento para clientes. A página lista os horários livres, confirma reservas de 30 minutos e guarda os agendamentos em SQLite.

## Experimentar

Com Node.js 24 ou mais recente, execute npm start na raiz e abra <http://localhost:3000>. Use dados fictícios durante a demonstração.

O expediente de exemplo é de segunda a sexta das 10h às 20h e sábado das 9h às 20h, no fuso de Recife. Corte, barba e corte + barba ocupam um horário de 30 minutos cada. O expediente e os serviços ficam definidos em `agenda.mjs`.

## Hospedar

Na Vercel, conecte o Supabase do Marketplace ao projeto em Production. A função usa `POSTGRES_URL` fornecida pela integração ou `DATABASE_URL` se você configurar manualmente a URI do pooler de transações. A tabela de reservas é criada em um esquema privado no primeiro acesso à disponibilidade. Publique com `npx vercel --prod`.

Para hospedar como serviço Node.js independente, use HTTPS, `NODE_ENV=production` e armazenamento persistente para `data/`. A variável `PORT` define a porta, com 3000 como padrão.
