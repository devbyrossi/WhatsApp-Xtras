<div align="center">
  <p><a href="./README.md">English</a> · <strong>Português</strong></p>

  <img src="./assets/icon.png" width="132" alt="Logo do WhatsApp Xtra">

  <h1>WhatsApp Xtra</h1>

  <p><strong>Seu WhatsApp, com recursos extras de verdade.</strong></p>
  <p>Um cliente desktop para WhatsApp Web com múltiplas contas, produtividade, privacidade, personalização e muito mais.</p>

  <p>
    <img src="https://img.shields.io/badge/Electron-45-47848F?style=for-the-badge&logo=electron&logoColor=white" alt="Electron 45">
    <img src="https://img.shields.io/badge/Windows-10%20%7C%2011-0078D4?style=for-the-badge&logo=windows11&logoColor=white" alt="Windows 10 e 11">
    <img src="https://img.shields.io/badge/Linux-AppImage%20%7C%20DEB%20%7C%20RPM-FCC624?style=for-the-badge&logo=linux&logoColor=black" alt="Linux">
    <img src="https://img.shields.io/badge/macOS-Apple%20Silicon%20%7C%20Intel-000000?style=for-the-badge&logo=apple&logoColor=white" alt="macOS">
    <img src="https://img.shields.io/badge/Licen%C3%A7a-MIT-25D366?style=for-the-badge" alt="Licença MIT">
  </p>

  <p>
    <a href="#-destaques">Destaques</a> •
    <a href="#-instalação">Instalação</a> •
    <a href="#-idiomas">Idiomas</a> •
    <a href="#-segurança">Segurança</a> •
    <a href="#-atalhos">Atalhos</a> •
    <a href="#-contribuindo">Contribuindo</a>
  </p>
</div>

---

## Sobre o projeto

O **WhatsApp Xtra** é um cliente desktop não oficial construído com Electron sobre o WhatsApp Web. Ele preserva a experiência original e adiciona ferramentas para quem usa o WhatsApp todos os dias: múltiplas contas, respostas rápidas, agendamentos, envio em massa, recuperação de mensagens apagadas, notificações personalizadas e controles de privacidade.

As configurações, sessões e dados extras do Xtra ficam armazenados localmente no computador. O projeto não utiliza um servidor intermediário próprio para suas conversas.

> [!IMPORTANT]
> O WhatsApp Xtra não é afiliado, autorizado ou mantido pelo WhatsApp LLC ou pela Meta. Use automações e envios em massa com responsabilidade e respeite os termos do WhatsApp.

## ✨ Destaques

| | Recurso | O que ele oferece |
|:--:|---|---|
| 👥 | **Múltiplas contas** | Sessões isoladas, foto do perfil, troca rápida e avisos identificados por conta. |
| 📊 | **Dashboard** | Painel inicial com widgets configuráveis: não lidas, atividade, ligações, pendências e mais. |
| 📈 | **Relatórios** | Tempo de resposta por contato e grupo, picos por hora, ligações e exportação em HTML ou CSV. |
| 🏷️ | **Etiquetas** | Organize conversas e filtre a lista por etiqueta. |
| ⚡ | **Produtividade** | Respostas rápidas, agendamentos, envio em massa por CSV e abertura por número. |
| 🗑️ | **Mensagens apagadas** | Histórico local de textos e mídias capturados antes da exclusão. |
| 🔒 | **Privacidade** | Espiada, modo fantasma, bloqueio por senha e desfoque de informações sensíveis. |
| 🔔 | **Notificações inteligentes** | Popup com resposta rápida e sons diferentes para contatos, grupos e avisos. |
| 🎨 | **Personalização** | Temas, papel de parede, tamanho da fonte, zoom e CSS personalizado. |
| 🌍 | **Multilíngue** | Detecção do sistema, seleção manual e catálogos JSON fáceis de traduzir. |
| 🪟 | **Integração desktop** | Bandeja do sistema, atalhos globais, atualização e instaladores para **Windows, Linux e macOS**. |
| 🔐 | **Segurança** | Views do WhatsApp em sandbox, IPC validado e dados criptografados em repouso. Veja [Segurança](#-segurança). |

## 🧰 Recursos

<details open>
<summary><strong>Conversas e produtividade</strong></summary>

- Respostas rápidas com atalhos como `/oi`, `/obrigado` e modelos personalizados.
- Agendamento de mensagens para uma data e horário específicos.
- Envio em massa por arquivo CSV, com variáveis como `{nome}`, `{data}` e `{hora}`.
- Abertura de conversa por número, sem precisar salvar o contato.
- Exportação de qualquer conversa (contato ou grupo) por período, em CSV ou HTML com imagens e figurinhas.
- Exportação de contatos, membros de grupo e mensagens apagadas.
- Etiquetas coloridas com filtro direto na lista de conversas.
- Menu de ferramentas e painel completo integrados à interface do WhatsApp.

</details>

<details>
<summary><strong>Histórico e mensagens apagadas</strong></summary>

- Cache local pesquisável de mensagens.
- Registro de mensagens apagadas por contatos **e por você**, em conversas e grupos, com indicação visual dentro da conversa.
- Recuperação de texto, imagens, vídeos, áudios, documentos e figurinhas quando o conteúdo foi capturado antes da exclusão.
- Associação pelo identificador da mensagem para evitar misturar exclusões consecutivas.
- Retenção configurável: `0` mantém os registros até a limpeza manual.
- Limite de armazenamento configurável e limpeza automática do histórico.

> A recuperação depende de o aplicativo estar aberto e de a mensagem ou mídia ter sido sincronizada antes de ser apagada.

</details>

<details>
<summary><strong>Privacidade e segurança</strong></summary>

- **Espiada:** lê mensagens sem confirmar a leitura naquele momento.
- **Modo fantasma:** controla confirmações de leitura, presença online e indicador de digitação.
- Desfoque de mensagens, lista de conversas, fotos e nomes.
- Limpeza automática de informações quando a janela perde o foco.
- Bloqueio do aplicativo por senha.
- Dados locais (histórico, mídias, agendamentos, notas, etiquetas e PIN) são criptografados em repouso com AES-256-GCM; a chave fica protegida pelo cofre do sistema (DPAPI no Windows, Keychain no macOS, libsecret no Linux). Sem cofre, o app avisa e grava em texto puro.
- Pausa geral de notificações e silenciamento por conta.

</details>

<details>
<summary><strong>Sons e notificações</strong></summary>

| Situação | Som padrão |
|---|---|
| Notificação comum | `notification.wav` |
| Mensagem de grupo | `pop.wav` |
| Popup de resposta rápida | `popup.wav` |

- Som personalizado por contato.
- Arquivos locais em WAV, MP3, OGG, M4A e outros formatos suportados pelo sistema.
- Popup de resposta rápida, com selo da conta de origem quando há várias contas.
- O som nativo do WhatsApp é substituído pelas regras acima.
- Agrupamento de várias mensagens da mesma conversa e empilhamento de conversas diferentes.

</details>

<details>
<summary><strong>Aparência e integração</strong></summary>

- Temas claro, escuro e automático.
- Cor de destaque, tamanho de fonte, zoom e papel de parede personalizados.
- CSS personalizado para ajustes avançados.
- Ícone na bandeja com contador de mensagens não lidas.
- Inicialização com o sistema e opção de iniciar minimizado.
- Corretor ortográfico configurável.
- Links externos abertos no navegador padrão com confirmação opcional.

</details>

## 🚀 Instalação

### Download

Baixe o instalador mais recente em [Releases](https://github.com/devbyrossi/WhatsApp-Xtras/releases/latest):

| Sistema | Arquivo | Atualiza sozinho |
|---|---|---|
| Windows | `WhatsApp-Xtra-Setup-x.y.z.exe` | ✅ |
| Windows (portátil) | `WhatsApp-Xtra-Portable-x.y.z.exe` | — |
| Linux | `.AppImage` | ✅ |
| Linux | `.deb` / `.rpm` / `.tar.gz` | — |
| macOS (Apple Silicon / Intel) | `WhatsApp-Xtra-x.y.z-arm64.dmg` / `-x64.dmg` | — |

As versões instaladas consultam o GitHub, baixam a atualização em segundo plano e pedem para reiniciar — sem reinstalar. Também dá para usar **Ajuda → Verificar atualizações**.

> Os instaladores ainda não têm assinatura digital. O SmartScreen do Windows pode avisar na primeira instalação (**Mais informações → Executar assim mesmo**). No macOS, clique com o botão direito no app → **Abrir** (ou rode `xattr -cr "/Applications/WhatsApp Xtra.app"`). Sem certificado de assinatura, o macOS não se atualiza sozinho: baixe as novas versões em Releases.


### Pré-requisitos

- [Node.js](https://nodejs.org/) e npm
- Git

### Executar o código-fonte

```bash
git clone https://github.com/devbyrossi/WhatsApp-Xtras.git
cd WhatsApp-Xtras
npm install
npm start
```

Para iniciar em modo de desenvolvimento com as ferramentas do Chromium:

```bash
npm run dev
```

## 📦 Gerar instaladores

| Plataforma | Comando | Formatos |
|---|---|---|
| Windows | `npm run dist:win` | Instalador NSIS `.exe` |
| Windows portátil | `npm run dist:win:portable` | Executável portátil `.exe` |
| Linux | `npm run dist:linux` | AppImage, DEB, RPM e TAR.GZ |
| macOS | `npm run dist:mac` (em um Mac) | DMG e ZIP, Intel e Apple Silicon |
| Todos | `npm run dist:all` | Todos os formatos configurados |

Os artefatos são salvos em `dist/`.

O instalador do Windows serve tanto para uma primeira instalação quanto para atualizar uma versão existente. Mantendo o mesmo `appId` e instalando uma versão mais nova no mesmo destino, contas, sessões, histórico e preferências são preservados. A desinstalação também não remove esses dados automaticamente.

Para gerar uma nova versão de correção e o instalador do Windows:

```bash
npm run release:win
```

## 🌍 Idiomas

O idioma é detectado a partir do sistema operacional. Atualmente o projeto inclui:

- Português do Brasil (`pt-BR`)
- Inglês (`en`, idioma de fallback)

Também é possível selecionar o idioma manualmente em **Preferências → Idioma**. A escolha é aplicada ao WhatsApp Xtra e solicita ao WhatsApp Web que carregue a interface correspondente.

### Adicionar uma tradução

Os idiomas são descobertos automaticamente em `src/locales/*.json`; nenhum locale precisa ser cadastrado manualmente no JavaScript.

```bash
# Cria um catálogo a partir do idioma de fallback
npm run i18n:new -- es

# Confere estrutura, metadados e chaves ausentes
npm run i18n:check

# Testa sem alterar a preferência salva
npm start -- --locale=es
```

Edite o novo catálogo, preencha `$meta` e traduza todos os valores sem alterar as chaves. O guia completo está em [`src/locales/README.md`](./src/locales/README.md).

## ⌨️ Atalhos

| Atalho | Ação |
|---|---|
| `Ctrl + Shift + P` | Abrir o painel do WhatsApp Xtra |
| `Ctrl + Shift + B` | Abrir o envio em massa |
| `Ctrl + Shift + S` | Agendar uma mensagem |
| `Ctrl + Shift + O` | Abrir conversa por número |
| `Ctrl + Shift + E` | Alternar o modo espiada |
| `Ctrl + Shift + F` | Alternar o modo fantasma |
| `Ctrl + Shift + H` | Ocultar ou mostrar a janela |
| `Ctrl + Shift + R` | Recarregar a conta atual |
| `Ctrl + Shift + Tab` | Alternar entre contas |
| `Ctrl + L` | Bloquear o aplicativo |
| `Ctrl + ,` | Abrir as preferências |

## 🔐 Segurança

O WhatsApp Xtra roda a página do WhatsApp Web dentro do Electron, então trata essa página como não confiável:

- **Renderizador em sandbox** em todas as views do WhatsApp e nas janelas de chamada; o preload recebe o que precisa do processo principal.
- **IPC validado**: todo canal que toca o sistema é conferido no processo principal. A página não consegue abrir caminhos arbitrários, abrir links que não sejam web, alterar configurações privilegiadas nem apagar o histórico sem confirmação.
- **Navegação por host exato**, permissões (câmera, microfone, tela e área de transferência) só para o WhatsApp e janelas locais que não navegam para fora.
- **Criptografia em repouso** (AES-256-GCM, chave protegida pelo cofre do sistema) e PIN de bloqueio conferido no processo principal, com limite de tentativas.
- **Exportações seguras para abrir**: células de CSV que parecem fórmula são neutralizadas e o HTML exportado leva uma CSP restrita.
- **Electron 45** atual (Chromium 156); dependências de produção sem vulnerabilidades conhecidas (`npm audit --omit=dev`).

Os instaladores ainda não têm assinatura digital, então o SmartScreen do Windows e o Gatekeeper do macOS avisam na primeira execução. Encontrou uma vulnerabilidade? Leia o [`SECURITY.md`](./SECURITY.md) e reporte de forma privada.

## 🗂️ Dados do aplicativo

O WhatsApp Xtra mantém sessões, preferências e histórico fora da pasta de instalação. Isso permite atualizar ou reinstalar o aplicativo sem perder as configurações.

| Sistema | Diretório padrão |
|---|---|
| Windows | `%APPDATA%\WhatsApp Xtra` |
| Linux | `~/.config/WhatsApp Xtra` |
| macOS | `~/Library/Application Support/WhatsApp Xtra` |

Antes de apagar esses diretórios, feche completamente o aplicativo. Se os dados forem importantes, faça uma cópia de segurança primeiro.

<details>
<summary><strong>Arquitetura do projeto</strong></summary>

```text
whatsapp-xtra/
├── assets/              # Ícones, imagens e sons
├── scripts/             # Geração de assets e ferramentas de i18n
├── src/
│   ├── inject/          # Interface e recursos injetados no WhatsApp Web
│   ├── locales/         # Catálogos de tradução
│   ├── main/            # Processo principal do Electron
│   ├── preload/         # Pontes seguras entre processos
│   ├── quickreply/      # Popup de resposta rápida
│   ├── settings/        # Painel e preferências
│   ├── shared/          # Código compartilhado e i18n
│   └── shell/           # Estrutura principal da interface
├── package.json
└── README.md
```

</details>

## 🤝 Contribuindo

Contribuições são bem-vindas — correções, novas traduções, melhorias de interface e documentação ajudam o projeto a evoluir.

1. Faça um fork do repositório.
2. Crie uma branch: `git checkout -b feat/minha-melhoria`.
3. Implemente e teste sua alteração.
4. Para traduções, execute `npm run i18n:check`.
5. Abra um Pull Request explicando a mudança.

Encontrou um problema ou tem uma ideia? [Abra uma issue](https://github.com/devbyrossi/WhatsApp-Xtras/issues).

## ⚖️ Aviso legal

Este software é um projeto independente e não oficial. **WhatsApp** é uma marca registrada de seus respectivos proprietários. O uso deste projeto é de responsabilidade do usuário; o autor não se responsabiliza por bloqueios de conta, perda de dados ou uso indevido.

## 📄 Licença

Distribuído sob a licença MIT. Consulte o arquivo [`LICENSE`](./LICENSE) para mais informações.

<div align="center">
  <p>Desenvolvido com ❤️ por <a href="https://github.com/devbyrossi">Vinicius Rossi</a>.</p>
  <p>
    <a href="#whatsapp-xtra">Voltar ao topo ↑</a>
  </p>
</div>
