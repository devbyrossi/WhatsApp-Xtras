# Contribuindo

Obrigado por querer ajudar o WhatsApp Xtra!

## Ambiente

```bash
git clone https://github.com/devbyrossi/WhatsApp-Xtras.git
cd WhatsApp-Xtras
npm install
npm run dev
```

## Antes de abrir um pull request

- `npm test` e `npm run i18n:check` precisam passar. Textos novos da interface vão para `src/locales/`.
- Teste com `npm run dev` e descreva no PR o que mudou e como validar.
- Um assunto por PR. Commits pequenos e com mensagem clara.

## Privacidade (obrigatório)

Este projeto lida com conversas reais. **Nunca** inclua em commits, issues ou PRs:

- prints de conversas, nomes, telefones ou IDs de contatos/grupos (`...@c.us`, `...@lid`, `...@g.us`);
- arquivos de dados do app (`msgdb/`, `*.ndjson`, `whatsapp-xtra.json`);
- tokens, chaves ou sessões.

Use números fictícios como `5511999998888` em exemplos e borre qualquer dado em capturas de tela.

## Reportando bugs

Abra uma [issue](https://github.com/devbyrossi/WhatsApp-Xtras/issues) com versão do app, sistema operacional, passos para reproduzir e o que era esperado.
