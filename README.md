# TF Barber Truck · Agenda

Agendamento online, painel do barbeiro e avisos no Telegram. Cada serviço ocupa 30 minutos no fuso de Recife.

## Rodar localmente

Com Node.js 24 ou mais recente, execute `npm start` na raiz e abra <http://localhost:3000>. O painel fica em <http://localhost:3000/painel>. Se `ADMIN_PASSWORD` estiver vazio, uma senha temporária aparece no terminal.

O expediente inicial é de segunda a sexta das 10h às 20h, sábado das 9h às 20h e domingo fechado. Corte, barba e corte + barba são exemplos. O painel permite editar expediente e serviços e bloquear horários pontuais, inclusive em feriados. O cliente pode cancelar até o início do horário pelo link exibido na confirmação.

## Configurar Telegram

1. Copie `.env.example` para `.env` e defina `ADMIN_PASSWORD`.
2. Crie um bot no [BotFather](https://t.me/BotFather) e configure `TELEGRAM_BOT_TOKEN`.
3. No Telegram do barbeiro, abra o bot e toque em **Iniciar**.
4. Consulte [getUpdates](https://core.telegram.org/bots/api#getupdates) com o token em um terminal local. Use o valor de `message.chat.id` da conversa privada como `TELEGRAM_CHAT_ID`.
5. Reinicie o servidor. Faça um agendamento e um cancelamento de teste e confira os avisos no chat.

Os avisos são gravados junto com as alterações da agenda. Se o Telegram falhar, o servidor tenta enviar novamente. O painel mostra quantos avisos estão pendentes.

## Publicar para clientes

Hospede como serviço Node.js com HTTPS, instância única e armazenamento persistente para `data/`. Configure `NODE_ENV=production`, `ADMIN_PASSWORD` e as variáveis do Telegram. Inclua `data/` nos backups do servidor. Depois de verificar a URL pública, coloque-a na resposta automática do WhatsApp.
