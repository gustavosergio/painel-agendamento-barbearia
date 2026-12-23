# Commits

Todos os commits deste projeto devem seguir Conventional Commits no formato `tipo(escopo): resumo`. Escreva um resumo curto em português e use um escopo em minúsculas que identifique a área alterada. Use `!` depois do escopo quando a mudança quebrar a compatibilidade.

- `feat` adiciona ou altera funcionalidade.
- `fix` corrige comportamento incorreto.
- `style` altera apenas apresentação visual ou formatação.
- `docs` atualiza documentação.
- `refactor`, `perf`, `test`, `build`, `ci`, `chore` e `revert` cobrem as demais mudanças.

Exemplos

- `feat(agenda): adicionar seleção de data`
- `fix(landing): corrigir reprodução do vídeo`
- `style(agenda): alinhar os horários de atendimento`
- `docs(readme): registrar o padrão de commits`

Ative a validação em cada clone com `git config --local core.hooksPath .githooks`.
