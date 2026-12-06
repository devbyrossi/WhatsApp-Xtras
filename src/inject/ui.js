/**
 * WhatsApp Xtra
 * Copyright (c) 2026 Vinicius Rossi (https://github.com/devbyrossi)
 * Licensed under the MIT License. See LICENSE file for details.
 */
/* eslint-disable */
// ---------------------------------------------------------------------------
// WX UI: estilos, painel lateral, modais, toasts e botao flutuante.
// ---------------------------------------------------------------------------
const UI = WXtra.ui = {};

const CSS = `
:root{
  --wx-accent:#25D366; --wx-bg:#111b21; --wx-bg2:#202c33; --wx-bg3:#2a3942;
  --wx-fg:#e9edef; --wx-fg2:#8696a0; --wx-border:rgba(134,150,160,.2);
  --wx-danger:#f15c6d; --wx-warn:#ffab00; --wx-radius:12px;
}
.wx-light{--wx-bg:#fff;--wx-bg2:#f0f2f5;--wx-bg3:#e9edef;--wx-fg:#111b21;--wx-fg2:#667781;}

#wxtra-root{position:fixed;inset:0;pointer-events:none;z-index:2147483000;
  font:400 14px/1.5 "Segoe UI",Roboto,Ubuntu,Helvetica,Arial,sans-serif}
#wxtra-root>*{pointer-events:auto}
/* Isolamento: o WhatsApp define regras globais que vazam para dentro do painel */
#wxtra-root *{box-sizing:border-box;font-family:inherit;letter-spacing:normal;text-transform:none}
#wxtra-root button,#wxtra-root input,#wxtra-root select,#wxtra-root textarea{
  font-family:inherit;line-height:normal;margin:0}
#wxtra-root p,#wxtra-root h3,#wxtra-root h4,#wxtra-root h5{margin:0}

/* ---- itens na barra de navegacao do WhatsApp ---- */
.wx-banner-hidden{display:none!important}
.wx-brand-welcome{text-align:center!important;color:var(--wx-fg)!important}
.wx-brand-welcome-title{font-size:22px!important;line-height:28px!important;font-weight:500!important;
  color:#e9edef!important;margin-top:14px!important}
.wx-brand-welcome-copy{display:block!important;max-width:540px!important;margin:8px auto 0!important;
  color:#8696a0!important;font-size:14px!important;line-height:20px!important;text-align:center!important}
/* O botao nativo "Baixar" e reaproveitado para abrir o GitHub.
   Os filhos herdados do WhatsApp carregam fundo proprio, que cobria a nossa
   cor em repouso e sumia no hover — era isso que fazia o botao "mudar" ao
   passar o mouse. Zeramos o fundo dos filhos e fixamos todos os estados. */
.wx-brand-download-action,.wx-brand-github-action{display:flex!important;align-items:center!important;justify-content:center!important;
  background:#005c4b!important;color:#e9edef!important;border:0!important;border-radius:20px!important;
  width:116px!important;min-width:116px!important;max-width:116px!important;
  height:33px!important;min-height:33px!important;max-height:33px!important;
  padding:0!important;font-size:13px!important;line-height:1!important;font-weight:600!important;cursor:pointer!important;
  text-decoration:none!important;margin:16px auto 0!important;box-shadow:none!important;
  transition:none!important;transform:none!important}
.wx-brand-download-action *{background:transparent!important;color:inherit!important;box-shadow:none!important;
  transition:none!important;transform:none!important}
.wx-brand-download-action:hover,.wx-brand-download-action:focus,
.wx-brand-download-action:active,.wx-brand-download-action:focus-visible,
.wx-brand-github-action:hover,.wx-brand-github-action:focus,
.wx-brand-github-action:active,.wx-brand-github-action:focus-visible{
  background:#005c4b!important;color:#e9edef!important;filter:none!important;
  box-shadow:none!important;outline:none!important;transform:none!important}
.wx-brand-native-action-hidden,.wx-brand-native-action-host-hidden{display:none!important}

/* ---- logo da marca no lugar da ilustracao ---- */
.wx-brand-hero-hide{display:none!important}
.wx-brand-hero{display:block!important;width:104px!important;height:104px!important;
  object-fit:contain!important;margin:0 auto 10px!important;
  animation:wxHeroIn .5s cubic-bezier(.22,1,.36,1) both,wxHeroFloat 4.5s ease-in-out .5s infinite}
@keyframes wxHeroIn{from{opacity:0;transform:translateY(12px) scale(.88)}}
@keyframes wxHeroFloat{
  0%,100%{transform:translateY(0);filter:drop-shadow(0 0 12px rgba(37,211,102,.28))}
  50%{transform:translateY(-7px);filter:drop-shadow(0 0 24px rgba(37,211,102,.55))}}
.wx-brand-credit{display:block!important;width:100%!important;flex-basis:100%!important;
  margin-top:14px!important;font-size:12px!important;color:var(--wx-fg2)!important;text-align:center!important}
.wx-brand-shortcuts{width:100%!important;max-width:306px!important;margin:14px auto 0!important;
  padding:0!important;border:0!important;background:transparent!important;text-align:center!important}
.wx-brand-shortcuts-title{display:block!important;margin-bottom:8px!important;color:var(--wx-fg2)!important;
  font-size:12px!important;font-weight:600!important;text-transform:none!important;letter-spacing:0!important}
.wx-brand-shortcuts-list{display:grid!important;grid-template-columns:repeat(2,minmax(0,1fr))!important;gap:7px!important}
.wx-brand-shortcut{display:flex!important;flex-direction:column!important;align-items:flex-start!important;gap:4px!important;
  min-width:0!important;padding:8px 9px!important;border:1px solid rgba(134,150,160,.18)!important;border-radius:8px!important;
  background:rgba(42,57,66,.34)!important;color:#c7d1d6!important;font-size:10px!important;line-height:13px!important;text-align:left!important}
.wx-brand-shortcut kbd{max-width:100%!important;padding:2px 4px!important;border:1px solid rgba(134,150,160,.35)!important;border-bottom-width:2px!important;
  border-radius:4px!important;background:rgba(17,27,33,.8)!important;color:#e9edef!important;font:600 9px/1.2 Consolas,"Courier New",monospace!important;white-space:nowrap!important}
/* Tutorial inicial: o recorte deixa o controle real visivel e o cartao guia
   a pessoa pelos recursos sem simular nem interceptar a interface do WA. */
.wx-onboarding{position:fixed!important;inset:0!important;z-index:2147483646!important;pointer-events:none!important}
.wx-onboarding-focus{position:fixed!important;border:2px solid var(--wx-accent)!important;border-radius:12px!important;
  box-shadow:0 0 0 9999px rgba(0,0,0,.64),0 0 0 5px rgba(37,211,102,.18),0 0 24px rgba(37,211,102,.5)!important;
  pointer-events:none!important;transition:all .2s ease!important}
.wx-onboarding-card{position:fixed!important;right:auto!important;bottom:auto!important;left:22px!important;top:22px!important;
  width:336px!important;padding:18px!important;border:1px solid rgba(134,150,160,.3)!important;
  border-radius:14px!important;background:#202c33!important;color:var(--wx-fg)!important;box-shadow:0 12px 42px rgba(0,0,0,.45)!important;
  pointer-events:auto!important}
.wx-onboarding-progress{height:3px!important;margin:-18px -18px 15px!important;border-radius:14px 14px 0 0!important;
  overflow:hidden!important;background:rgba(134,150,160,.18)!important}
.wx-onboarding-progress i{display:block!important;height:100%!important;background:var(--wx-accent)!important;transition:width .2s ease!important}
.wx-onboarding-step{margin:0 0 6px!important;color:var(--wx-accent)!important;font-size:11px!important;font-weight:700!important;
  letter-spacing:.45px!important;text-transform:uppercase!important}
.wx-onboarding-card h3{margin:0 0 7px!important;font-size:18px!important;line-height:24px!important}
.wx-onboarding-card p{margin:0!important;color:#c7d1d6!important;font-size:13px!important;line-height:19px!important}
.wx-onboarding-list{margin:10px 0 0!important;padding:0 0 0 18px!important;color:#aebac1!important;font-size:12px!important;line-height:18px!important}
.wx-onboarding-actions{display:flex!important;justify-content:space-between!important;align-items:center!important;margin-top:17px!important}
.wx-onboarding-actions .wx-row{display:flex!important;gap:7px!important}
/* Previa reversivel usada apenas pelo tour: os mesmos elementos encontrados
   pelo modo real recebem classes temporarias, sem alterar preferencias. */
.wx-tutorial-privacy-row{filter:blur(6px)!important;transition:filter .2s!important}
.wx-tutorial-privacy-avatar{filter:blur(9px)!important;transition:filter .2s!important}
.wx-tutorial-privacy-button{outline:2px solid var(--wx-accent)!important;outline-offset:3px!important;border-radius:12px!important}
/* Wordmark do titulo dos drawers nativos (configuracoes, perfil etc.). */
.wx-drawer-wordmark{display:inline-flex!important;align-items:center!important;height:28px!important;
  color:currentColor!important;font:600 22px/28px "Segoe UI",Roboto,Arial,sans-serif!important;
  letter-spacing:-.2px!important;white-space:nowrap!important}
/* ---- tela de carregamento do WhatsApp Web ----
   O SVG original fica escondido (nao removido: o no e do React) e o nosso
   logo entra ao lado, no mesmo espaco. */
/* Destaque temporario ao pular para uma mensagem (ex.: vinda das apagadas) */
.wx-jump{animation:wxJump 2.6s ease-out;border-radius:10px}
@keyframes wxJump{
  0%,55%{background:rgba(37,211,102,.22);box-shadow:0 0 0 3px rgba(37,211,102,.35)}
  100%{background:transparent;box-shadow:none}
}

.wx-splash-hide{display:none!important}
/* Cabecalho da tela de login: o tamanho vem do SVG original, via style inline */
.wx-login-hide{display:none!important}
.wx-login-logo{display:block!important;object-fit:contain!important;flex:none!important}
.wx-login-word{margin-left:6px!important;font-weight:700!important;letter-spacing:-.2px!important;
  line-height:1!important;align-self:center!important;white-space:nowrap!important;
  display:inline-block!important;vertical-align:middle!important}
.wx-login-brand{display:inline-flex!important;align-items:center!important;
  flex-wrap:nowrap!important;white-space:nowrap!important;width:auto!important;max-width:none!important}
.wx-login-wordmark{display:inline-block!important;vertical-align:middle!important;flex:none!important}
.wx-splash-logo{display:block!important;width:96px!important;height:96px!important;
  object-fit:contain!important;margin:0 auto!important}
.wx-nav-group{display:flex;flex-direction:column;align-items:center}
.wx-nav-item.wx-on svg{color:var(--wx-accent)}
/* Os clones perdem wrappers vazios usados pelo React para reservar altura.
   Recriamos a geometria da barra nativa: uma linha de 44px e alvo de 40px. */
.wx-nav-item{width:100%!important;height:44px!important;min-height:44px!important;max-height:44px!important;
  flex:0 0 44px!important;align-self:stretch!important;display:flex!important;align-items:center!important;
  justify-content:center!important;margin:0!important;padding:0!important;position:relative!important}
.wx-nav-item>button,.wx-nav-item>[role="button"]{
  width:40px!important;height:40px!important;min-width:40px!important;min-height:40px!important;
  display:flex!important;align-items:center!important;justify-content:center!important;margin:0 auto!important;
  padding:0!important;border-radius:50%!important}
.wx-nav-item svg{display:block!important;width:24px!important;height:24px!important;flex:none!important}
/* Alguns builds do WhatsApp guardam o estado selecionado e o ponto de
   notificacao em wrappers/pseudo-elementos, nao em aria-selected. Como os
   nossos tres atalhos sao clones, anulamos esses enfeites somente neles para
   que conservem a aparencia neutra dos icones padrao da barra. */
.wx-nav-item,.wx-nav-item button,.wx-nav-item [role="button"],
.wx-nav-item span,.wx-nav-item div{background:transparent!important;box-shadow:none!important}
.wx-nav-item::before,.wx-nav-item::after,.wx-nav-item *::before,.wx-nav-item *::after{
  content:none!important;display:none!important}
/* Os tres atalhos do Xtra ficam neutros em repouso, mas devem responder ao
   mouse exatamente como os atalhos nativos (por exemplo, Comunidades). */
.wx-nav-item:hover>button,.wx-nav-item:hover>[role="button"],
.wx-nav-item:hover button,.wx-nav-item:hover [role="button"]{
  background:rgba(255,255,255,.12)!important;color:var(--wx-fg)!important}
/* #aebac1 e a cor em repouso usada pelos atalhos nativos da barra. */
.wx-nav-item svg{color:#aebac1!important}
.wx-nav-item.wx-on svg{color:var(--wx-accent)!important}
.wx-nav-item:hover svg{color:var(--wx-fg)!important}
/* Logo da marca no lugar do icone. Mantemos a proporcao nativa 400×431 e a
   opacidade integral do PNG; forcar 24×24 deixava o X menor e deformado. */
  .wx-nav-item .wx-nav-logo,.wx-nav-fallback .wx-nav-logo{
    display:block!important;width:22px!important;height:24px!important;flex:none!important;
    color:#aebac1!important;background:currentColor!important;border:0!important;
    -webkit-mask:var(--wx-nav-logo-image) center/contain no-repeat!important;
    mask:var(--wx-nav-logo-image) center/contain no-repeat!important;
    box-shadow:none!important;filter:none!important;mix-blend-mode:normal!important}
  /* Camada propria para o PNG: impede que os restos visuais do clone nativo
     fiquem por cima da arte original. */
  .wx-nav-item .wx-nav-logo-shell{display:flex!important;align-items:center!important;justify-content:center!important;
    width:24px!important;height:26px!important;overflow:hidden!important;background:transparent!important;
    border:0!important;box-shadow:none!important;filter:none!important;isolation:isolate!important}
.wx-nav-item:hover .wx-nav-logo{color:var(--wx-fg)!important;filter:none!important}
.wx-nav-separator{width:40px!important;max-width:40px!important;align-self:center!important;flex:none!important}
.wx-nav-fallback{width:40px;height:40px;border-radius:50%;border:0;background:transparent;
  color:var(--wx-fg2);cursor:pointer;display:grid;place-items:center;margin:2px auto}
.wx-nav-fallback:hover{background:var(--wx-bg3);color:var(--wx-fg)}
.wx-nav-badge{position:absolute;top:2px;right:2px;min-width:16px;height:16px;padding:0 4px;
  border-radius:8px;background:#f15c6d;color:#fff;font-size:10px;font-weight:700;
  display:grid;place-items:center;pointer-events:none}

/* ---- acoes extras no cabecalho da conversa ----
   O clone pode herdar wrappers diferentes do botao usado como modelo. Todos
   os niveis relevantes compartilham o mesmo centro sem mudar largura ou gap. */
.wx-hdr-action{display:flex!important;align-items:center!important;justify-content:center!important}
.wx-hdr-button{display:flex!important;align-items:center!important;justify-content:center!important}
.wx-hdr-icon-wrap{display:flex!important;align-items:center!important;justify-content:center!important;
  line-height:0!important}
.wx-hdr-icon{display:block!important;width:20px!important;height:20px!important;min-width:20px!important;
  min-height:20px!important;margin:0!important;position:static!important;transform:none!important;flex:none!important}

/* ---- menu suspenso do WX ---- */
.wx-menu{position:fixed;background:var(--wx-bg2);border:1px solid var(--wx-border);border-radius:12px;
  padding:6px;min-width:262px;z-index:7;box-shadow:0 14px 40px rgba(0,0,0,.5);animation:wxIn .16s ease-out}
.wx-menu-item{display:flex;align-items:center;gap:10px;width:100%;background:transparent;border:0;
  color:var(--wx-fg);padding:8px 10px;border-radius:8px;cursor:pointer;font-size:13px;text-align:left;font-family:inherit}
.wx-menu-item:hover{background:var(--wx-bg3)}
.wx-menu-ico{display:grid;place-items:center;color:var(--wx-fg2);flex:0 0 18px}
.wx-menu-item:hover .wx-menu-ico{color:var(--wx-accent)}
.wx-menu-label{flex:1}
.wx-menu kbd{font:11px ui-monospace,Consolas,monospace;color:var(--wx-fg2);background:var(--wx-bg3);
  padding:2px 6px;border-radius:5px}
.wx-menu-sep{height:1px;background:var(--wx-border);margin:5px 8px}

/* ---- painel (modal central) ---- */
.wx-panel{position:fixed;inset:0;background:rgba(0,0,0,.55);backdrop-filter:blur(3px);
  display:flex;align-items:center;justify-content:center;opacity:0;visibility:hidden;
  transition:opacity .18s ease,visibility 0s linear .18s;z-index:3}
.wx-panel.wx-open{opacity:1;visibility:visible;transition:opacity .18s ease}
.wx-panel-box{background:var(--wx-bg);color:var(--wx-fg);width:640px;max-width:94vw;height:640px;max-height:88vh;
  border-radius:16px;border:1px solid var(--wx-border);box-shadow:0 20px 60px rgba(0,0,0,.5);
  display:flex;flex-direction:column;overflow:hidden;
  transform:translateY(14px) scale(.97);transition:transform .22s cubic-bezier(.22,1,.36,1)}
.wx-panel.wx-open .wx-panel-box{transform:none}
.wx-panel header{display:flex;align-items:center;gap:8px;padding:14px 16px;border-bottom:1px solid var(--wx-border);background:var(--wx-bg2)}
.wx-panel header h3{margin:0;font-size:15px;font-weight:600;flex:1}
.wx-tabs{display:flex;gap:2px;padding:8px 10px;overflow-x:auto;border-bottom:1px solid var(--wx-border);background:var(--wx-bg2)}
.wx-tabs button{flex:0 0 auto;background:transparent;border:0;color:var(--wx-fg2);padding:7px 11px;border-radius:8px;
  cursor:pointer;font-size:12.5px;white-space:nowrap;transition:.15s}
.wx-tabs button:hover{background:var(--wx-bg3);color:var(--wx-fg)}
.wx-tabs button.on{background:var(--wx-accent);color:#04140b;font-weight:600}
.wx-body{flex:1;overflow-y:auto;padding:14px 16px;font-size:13.5px;line-height:1.5}
.wx-body::-webkit-scrollbar{width:8px}
.wx-body::-webkit-scrollbar-thumb{background:var(--wx-bg3);border-radius:8px}

/* ---- controles ---- */
.wx-field{margin-bottom:13px}
.wx-field label{display:block;font-size:12px;color:var(--wx-fg2);margin-bottom:5px;font-weight:500}
.wx-input,.wx-select,.wx-ta{width:100%;background:var(--wx-bg2);border:1px solid var(--wx-border);color:var(--wx-fg);
  border-radius:9px;padding:9px 11px;font-size:13px;font-family:inherit;outline:0;transition:border-color .15s}
.wx-input:focus,.wx-ta:focus,.wx-select:focus{border-color:var(--wx-accent)}
.wx-ta{min-height:90px;resize:vertical}
.wx-btn{background:var(--wx-accent);color:#04140b;border:0;border-radius:9px;padding:9px 14px;font-size:13px;
  font-weight:600;cursor:pointer;transition:filter .15s}
.wx-btn:hover{filter:brightness(1.1)}
.wx-btn:disabled{opacity:.45;cursor:not-allowed}
.wx-btn.ghost{background:var(--wx-bg3);color:var(--wx-fg)}
.wx-btn.danger{background:var(--wx-danger);color:#fff}
.wx-btn.sm{padding:5px 10px;font-size:12px}
.wx-row{display:flex;gap:8px;align-items:center}
.wx-row.wrap{flex-wrap:wrap}
.wx-toggle{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:9px 0;border-bottom:1px solid var(--wx-border)}
.wx-toggle span{font-size:13px}
.wx-toggle small{display:block;color:var(--wx-fg2);font-size:11px;margin-top:2px}
.wx-sw{position:relative;width:38px;height:21px;flex:0 0 38px;background:var(--wx-bg3);border-radius:20px;cursor:pointer;transition:.2s}
.wx-sw::after{content:'';position:absolute;top:2.5px;left:2.5px;width:16px;height:16px;background:#fff;border-radius:50%;transition:.2s}
.wx-sw.on{background:var(--wx-accent)}
.wx-sw.on::after{transform:translateX(17px)}
.wx-card{background:var(--wx-bg2);border:1px solid var(--wx-border);border-radius:var(--wx-radius);padding:11px 12px;margin-bottom:9px}
.wx-card h4{margin:0 0 4px;font-size:13px;font-weight:600}
.wx-card p{margin:0;color:var(--wx-fg2);font-size:12px;white-space:pre-wrap;word-break:break-word}
.wx-muted{color:var(--wx-fg2);font-size:12px}
.wx-chip{display:inline-flex;align-items:center;gap:5px;background:var(--wx-bg3);border-radius:20px;
  padding:3px 9px;font-size:11.5px;margin:2px 3px 2px 0}
.wx-sep{height:1px;background:var(--wx-border);margin:14px 0}
.wx-progress{height:6px;background:var(--wx-bg3);border-radius:6px;overflow:hidden;margin:8px 0}
.wx-progress i{display:block;height:100%;background:var(--wx-accent);transition:width .3s}
.wx-empty{text-align:center;color:var(--wx-fg2);padding:26px 10px;font-size:12.5px}

/* ---- volume de cada audio (ancorado dentro da bolha) ----
   Fica no fluxo da conversa, e nao no #wxtra-root: rola junto, e recortado pela
   lista e permanece atras do cabecalho, do compositor e dos visualizadores
   nativos de imagem/PDF. O z-index so precisa vencer o conteudo da bolha —
   qualquer camada de tela cheia do WhatsApp continua acima dele.
   Ele abre para a esquerda, por isso fica sempre ancorado a direita. */
.wx-audio-volume{position:absolute;top:3px;z-index:300;display:flex;align-items:center;
  gap:5px;width:28px;height:28px;margin:0;padding:0;pointer-events:auto;
  box-sizing:border-box;font:400 10px/1.5 "Segoe UI",Roboto,Ubuntu,Helvetica,Arial,sans-serif;
  letter-spacing:normal;text-transform:none;
  color:#fff;background:rgba(32,44,51,.98);border:1px solid rgba(255,255,255,.18);
  border-radius:50%;overflow:hidden;user-select:none;-webkit-user-select:none;box-shadow:0 2px 8px rgba(0,0,0,.36);
  transition:width .16s ease,border-radius .16s ease,background .16s ease}
.wx-audio-volume *{box-sizing:border-box;font-family:inherit;letter-spacing:normal;text-transform:none}
/* Totalmente dentro da caixa da bolha: se algum ancestral usar overflow:hidden
   (previews, cantos arredondados), o controle nao e recortado. Fica sempre do
   lado do avatar — direita nas recebidas, esquerda nas enviadas — e abre para
   dentro da bolha. */
.wx-audio-volume-in{right:3px}
.wx-audio-volume-out{left:3px}
.wx-audio-volume-in,.wx-audio-volume-out{justify-content:center}
.wx-audio-volume-in.open{justify-content:flex-end}
.wx-audio-volume-out.open{justify-content:flex-start}
.wx-audio-volume.open{width:132px;height:28px;padding:0 6px;border-radius:14px;background:rgba(32,44,51,.98);
  box-shadow:0 4px 14px rgba(0,0,0,.28)}
.wx-audio-volume button{width:26px;height:26px;border:0;border-radius:50%;background:transparent;color:inherit;cursor:pointer;
  display:grid;place-items:center;padding:5px;flex:0 0 26px;order:3;margin:0;font:inherit;line-height:normal}
.wx-audio-volume.open button{width:18px;padding:2px;flex-basis:18px}
.wx-audio-volume button svg{width:14px;height:14px;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}
.wx-audio-volume button:hover{background:rgba(255,255,255,.09);color:var(--wx-fg)}
.wx-audio-volume input[type="range"]{display:none;-webkit-appearance:none;appearance:none;width:60px;height:3px;flex:0 0 60px;border:0;border-radius:3px;
  background:rgba(134,150,160,.38);outline:0;cursor:pointer;padding:0;margin:0}
.wx-audio-volume.open input[type="range"]{display:block;order:1}
.wx-audio-volume input[type="range"]::-webkit-slider-thumb{-webkit-appearance:none;width:10px;height:10px;border-radius:50%;
  background:var(--wx-accent);box-shadow:0 0 0 2px rgba(11,20,26,.35)}
.wx-audio-volume output{display:none;min-width:30px;flex:0 0 30px;text-align:right;font-variant-numeric:tabular-nums;line-height:1}
.wx-audio-volume.open output{display:block;order:2}
.wx-audio-volume-out button{order:1}
.wx-audio-volume-out.open input[type="range"]{order:2}
.wx-audio-volume-out.open output{order:3}

/* ---- faixa de conta pendente (tela de QR) ---- */
.wx-pending{position:fixed;top:14px;left:50%;transform:translateX(-50%);z-index:10;
  display:flex;align-items:center;gap:12px;padding:9px 12px 9px 16px;border-radius:999px;
  background:var(--wx-bg2);color:var(--wx-fg);border:1px solid var(--wx-border);
  box-shadow:0 12px 30px rgba(0,0,0,.4);font-size:12.5px;max-width:92vw}
.wx-pending-btn{background:var(--wx-accent);color:#04140b;border:0;border-radius:999px;
  padding:6px 14px;font:600 12.5px inherit;cursor:pointer;white-space:nowrap}
.wx-pending-btn:hover{filter:brightness(1.08)}

/* ---- apresentacao no lugar do cartao promocional do WhatsApp ---- */
.wx-intro-hidden{display:none!important}
/* Sem fundo/borda: o container nativo em volta ja e o cartao. */
.wx-welcome{padding:24px 20px 18px;text-align:center;color:var(--wx-fg);
  font:400 14px/1.5 "Segoe UI",Roboto,Ubuntu,Helvetica,Arial,sans-serif}
.wx-welcome *{box-sizing:border-box}
.wx-welcome-logo{width:58px;height:58px;object-fit:contain;display:block;margin:0 auto 10px}
.wx-welcome h2{margin:0;font-size:18px;font-weight:600;letter-spacing:.2px}
.wx-welcome header p{margin:6px 0 0;color:var(--wx-fg2);font-size:12.5px;line-height:1.45}

/* Miolo: rotulo a esquerda, atalho a direita — duas colunas alinhadas */
.wx-welcome nav{display:flex;flex-direction:column;gap:2px;margin:18px 0 16px;text-align:left}
.wx-welcome-row{display:flex;align-items:center;gap:10px;width:100%;padding:8px 9px;
  border:0;border-radius:10px;background:transparent;color:var(--wx-fg);
  font:inherit;font-size:12.5px;cursor:pointer;transition:background .14s}
.wx-welcome-row:hover{background:var(--wx-bg3)}
.wx-welcome-row i{display:grid;place-items:center;width:22px;height:22px;flex:0 0 22px;
  color:var(--wx-accent)}
.wx-welcome-row svg{width:15px;height:15px}
.wx-welcome-row span{flex:1 1 auto;text-align:left}
/* Cada tecla numa capsula propria: "Ctrl Shift P" fica legivel sem simbolos */
.wx-welcome-row kbd{flex:0 0 auto;display:flex;gap:3px}
.wx-welcome-row kbd b{padding:1px 5px;border-radius:5px;background:var(--wx-bg3);
  border:1px solid var(--wx-border);color:var(--wx-fg2);
  font:600 9.5px "Segoe UI",Roboto,Helvetica,Arial,sans-serif;line-height:15px}

.wx-welcome-btn{display:block;width:100%;background:var(--wx-accent);color:#04140b;border:0;
  border-radius:999px;padding:10px 16px;font:600 13px inherit;cursor:pointer}
.wx-welcome-btn:hover{filter:brightness(1.08)}
.wx-welcome footer{margin-top:14px;color:var(--wx-fg2);font-size:11.5px}
.wx-welcome footer a{color:var(--wx-accent);text-decoration:none;cursor:pointer}
.wx-welcome footer a:hover{text-decoration:underline}

/* ---- dashboard da tela inicial ---- */
/* O painel nativo vira apenas o palco: os filhos originais saem de cena e a
   dashboard ocupa a area inteira, com rolagem propria em telas baixas. */
/* Sem forcar largura: o painel ja tem o tamanho certo dentro do layout do
   WhatsApp — esticar aqui faria a dashboard invadir a lista de conversas. */
.wx-dash-host{overflow-y:auto!important}
.wx-dash-host>*:not(.wx-dash){display:none!important}
.wx-dash{width:100%;max-width:980px;margin:0 auto;padding:26px 26px 34px;color:var(--wx-fg);
  font:400 14px/1.5 "Segoe UI",Roboto,Ubuntu,Helvetica,Arial,sans-serif;text-align:left}
.wx-dash *{box-sizing:border-box}
.wx-dash-head{display:flex;align-items:center;gap:14px;margin-bottom:22px}
.wx-dash-logo{width:44px;height:44px;object-fit:contain}
.wx-dash-head h2{margin:0;font-size:19px;font-weight:600}
.wx-dash-head p{margin:2px 0 0;color:var(--wx-fg2);font-size:13px}
.wx-dash-head p{display:flex;gap:8px;align-items:center}
.wx-dash-date{text-transform:capitalize;opacity:.75}
.wx-dash-date::before{content:"·";margin-right:8px}
.wx-dash-tags{margin-left:auto;display:flex;gap:6px;align-items:center}
.wx-dash-chip{color:var(--wx-fg2);font-size:11.5px;border:1px solid var(--wx-border);
  border-radius:999px;padding:2px 9px;white-space:nowrap}

/* Foto do perfil + "+" no lugar do nome da conta */
.wx-dash-acc{position:relative;display:flex;align-items:center;gap:6px}
.wx-dash-avatar{width:32px;height:32px;border-radius:50%;border:2px solid var(--acc,var(--wx-accent));
  background:var(--wx-bg3) center/cover no-repeat;color:var(--wx-fg);cursor:pointer;padding:0;
  font:600 13px inherit;display:grid;place-items:center;transition:transform .12s}
.wx-dash-avatar:hover{transform:scale(1.06)}
.wx-dash-add{width:20px;height:20px;border-radius:50%;border:1px solid var(--wx-border);
  background:var(--wx-bg2);color:var(--wx-fg2);cursor:pointer;padding:0;line-height:1;
  font:600 13px inherit;display:grid;place-items:center}
.wx-dash-add:hover{color:var(--wx-accent);border-color:var(--wx-accent)}
.wx-dash-accmenu{position:absolute;top:38px;right:0;z-index:12;min-width:210px;padding:5px;
  background:var(--wx-bg2);border:1px solid var(--wx-border);border-radius:12px;
  box-shadow:0 14px 34px rgba(0,0,0,.45);display:flex;flex-direction:column;gap:2px}
.wx-dash-accitem{display:flex;align-items:center;gap:9px;width:100%;padding:7px 8px;border:0;
  border-radius:8px;background:transparent;color:var(--wx-fg);font:inherit;font-size:12.5px;
  cursor:pointer;text-align:left}
.wx-dash-accitem:hover{background:var(--wx-bg3)}
.wx-dash-accitem.on{color:var(--wx-accent)}
.wx-dash-accitem i{width:24px;height:24px;flex:0 0 24px;border-radius:50%;display:grid;place-items:center;
  background:var(--acc,var(--wx-bg3));color:#04140b;font:700 11px inherit;font-style:normal}
.wx-dash-accitem.add i{background:var(--wx-bg3);color:var(--wx-accent)}
.wx-dash-accitem span{flex:1 1 auto;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.wx-dash-accitem b{background:var(--wx-accent);color:#04140b;border-radius:999px;padding:0 6px;font-size:10px}
.wx-dash-accsep{height:1px;background:var(--wx-border);margin:4px 2px}

.wx-dash-stats{display:grid;grid-template-columns:repeat(auto-fit,minmax(132px,1fr));gap:10px;margin-bottom:16px}
.wx-dash-stat{background:var(--wx-bg2);border:1px solid var(--wx-border);border-radius:var(--wx-radius);
  padding:13px 14px;display:flex;flex-direction:column;gap:2px}
.wx-dash-stat strong{font-size:24px;font-weight:600;line-height:1.15;font-variant-numeric:tabular-nums}
.wx-dash-stat span{color:var(--wx-fg2);font-size:12.5px}
.wx-dash-stat small{color:var(--wx-fg2);font-size:11px;opacity:.8}

/* Seis colunas: cada widget ocupa de 1 a 6, escolhido pelo usuario */
.wx-dash-grid{display:grid;grid-template-columns:repeat(6,minmax(0,1fr));gap:12px;align-items:start}
@media (max-width:1100px){
  .wx-dash-grid{grid-template-columns:repeat(3,minmax(0,1fr))}
  .wx-dash-grid>*{grid-column:span 3!important}
}
.wx-dash-card{position:relative}
.wx-dash-ver{margin-left:8px;color:var(--wx-fg2);font-size:11.5px;font-weight:400;
  border:1px solid var(--wx-border);border-radius:999px;padding:2px 8px;vertical-align:middle}
.wx-dash-toolbar{display:flex;justify-content:flex-end;margin-bottom:10px}
.wx-dash-edit{display:inline-flex;align-items:center;gap:6px;padding:6px 12px;border-radius:999px;
  border:1px solid var(--wx-border);background:var(--wx-bg2);color:var(--wx-fg2);
  cursor:pointer;font:inherit;font-size:12px}
.wx-dash-edit svg{width:14px;height:14px}
.wx-dash-edit:hover{color:var(--wx-fg);border-color:var(--wx-accent)}
.wx-dash.editing .wx-dash-edit{color:var(--wx-accent);border-color:var(--wx-accent)}
/* width:auto explicito: os selects do painel usam largura total por padrao */
.wx-widget-span{width:auto!important;flex:0 0 auto;min-width:0;
  background:var(--wx-bg);color:var(--wx-fg);border:1px solid var(--wx-border);
  border-radius:6px;font:inherit;font-size:11px;padding:2px 4px;cursor:pointer}

/* Ferramentas do widget: uma faixa no topo do cartao, dentro do fluxo. Como
   sobreposicao elas cobriam o "ver todas" e afins do cabecalho de cada bloco. */
.wx-widget-tools{display:none;align-items:center;gap:8px;margin:0 0 10px;padding-bottom:8px;
  border-bottom:1px dashed var(--wx-border);color:var(--wx-fg2);font-size:11px}
.wx-dash.editing .wx-widget-tools{display:flex}
.wx-dash.editing .wx-dash-card{border-style:dashed;cursor:grab}
.wx-dash.editing .wx-dash-card.dragging{opacity:.45;cursor:grabbing}
.wx-widget-grip{font-size:13px;line-height:1;cursor:grab;user-select:none}
.wx-widget-off{margin-left:auto;width:22px;height:22px;border-radius:50%;
  border:1px solid var(--wx-border);background:var(--wx-bg);color:var(--wx-fg2);cursor:pointer;
  font-size:11px;line-height:1;display:grid;place-items:center;padding:0;flex:0 0 22px}
.wx-widget-off:hover{color:var(--wx-danger);border-color:var(--wx-danger)}
.wx-widgets-bar{display:none;flex-wrap:wrap;align-items:center;gap:6px;margin-bottom:12px;
  padding:10px 12px;border:1px dashed var(--wx-border);border-radius:var(--wx-radius);
  color:var(--wx-fg2);font-size:11.5px}
.wx-dash.editing .wx-widgets-bar{display:flex}
.wx-dash-note{margin:10px 0 0;color:var(--wx-fg2);font-size:11.5px;text-align:center}
.wx-dash-tagline{display:flex;flex-wrap:wrap;gap:4px;margin-top:5px}
.wx-dash-tag{font-size:10px;padding:1px 7px;border-radius:999px;color:var(--tag);
  border:1px solid var(--tag);opacity:.9;white-space:nowrap}
.wx-dash-col{display:flex;flex-direction:column;gap:12px;min-width:0}
.wx-dash-card{background:var(--wx-bg2);border:1px solid var(--wx-border);border-radius:var(--wx-radius);padding:14px}
.wx-dash-card header{display:flex;align-items:center;justify-content:space-between;margin-bottom:10px}
.wx-dash-card h3{margin:0;font-size:13.5px;font-weight:600}
.wx-dash-link{background:none;border:0;color:var(--wx-accent);font:inherit;font-size:12px;cursor:pointer;padding:0}
.wx-dash-link:hover{text-decoration:underline}
.wx-dash-list{display:flex;flex-direction:column;gap:7px}
.wx-dash-empty{margin:0;color:var(--wx-fg2);font-size:12.5px;padding:6px 0}
.wx-dash-row{border:1px solid var(--wx-border);border-radius:9px;padding:8px 10px;background:var(--wx-bg)}
.wx-dash-row.clickable{cursor:pointer}
.wx-dash-row.clickable:hover{border-color:var(--wx-accent)}
.wx-dash-row-top{display:flex;align-items:baseline;justify-content:space-between;gap:10px}
.wx-dash-row-top strong{font-size:13px;font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.wx-dash-row-top span{color:var(--wx-fg2);font-size:11px;flex:0 0 auto}
.wx-dash-row p{margin:3px 0 0;color:var(--wx-fg2);font-size:12.5px;
  overflow:hidden;text-overflow:ellipsis;white-space:nowrap}

/* Grafico de barras da semana: pilha recebidas + enviadas, escala pelo pico */
.wx-dash-legend{display:flex;align-items:center;gap:5px;color:var(--wx-fg2);font-size:11px}
.wx-dash-legend i{width:8px;height:8px;border-radius:2px;display:inline-block}
.wx-dash-legend i.in,.wx-dash-bar-stack i.in{background:var(--wx-accent)}
.wx-dash-legend i.out,.wx-dash-bar-stack i.out{background:#3d7d9c}
.wx-dash-legend i.miss,.wx-dash-bar-stack i.miss{background:var(--wx-danger)}
.wx-dash-legend i+i{margin-left:6px}
.wx-dash-chart{display:grid;grid-template-columns:repeat(7,1fr);gap:8px;align-items:end;height:132px}
.wx-dash-chart.empty{display:block;height:auto}
.wx-dash-bar{display:flex;flex-direction:column;align-items:center;gap:4px;height:100%;justify-content:flex-end}
.wx-dash-bar-stack{flex:1 1 auto;width:100%;max-width:34px;display:flex;flex-direction:column;
  justify-content:flex-end;background:var(--wx-bg3);border-radius:5px;overflow:hidden;min-height:3px}
.wx-dash-bar-stack i{display:block;width:100%}
.wx-dash-bar span{font-size:10.5px;color:var(--wx-fg2);font-variant-numeric:tabular-nums;height:12px}
.wx-dash-bar small{font-size:10.5px;color:var(--wx-fg2);text-transform:capitalize}

.wx-dash-badge{margin-left:auto;background:var(--wx-accent);color:#04140b;border-radius:999px;
  padding:1px 7px;font-size:10.5px;font-weight:700;line-height:1.5}

/* Ligacoes: icone de voz/video na frente; perdidas em vermelho */
.wx-dash-call .wx-dash-row-top{gap:7px}
.wx-call-icon{display:inline-grid;place-items:center;width:15px;height:15px;flex:0 0 15px;
  color:var(--wx-accent)}
.wx-call-icon svg{width:13px;height:13px}
.wx-dash-call.missed .wx-call-icon{color:var(--wx-danger)}
.wx-dash-call.missed p{color:var(--wx-danger);opacity:.85}
.wx-dash-call .wx-dash-row-top strong{flex:1 1 auto}

.wx-dash-status .wx-dash-list{gap:0}
.wx-dash-status-row{display:flex;justify-content:space-between;gap:10px;padding:6px 0;
  border-bottom:1px solid var(--wx-border);font-size:12.5px}
.wx-dash-status-row:last-child{border-bottom:0}
.wx-dash-status-row span{color:var(--wx-fg2)}
.wx-dash-status-row b{font-weight:600;font-variant-numeric:tabular-nums}
.wx-dash-status-row b.tone-on{color:var(--wx-accent)}
.wx-dash-status-row b.tone-off{color:var(--wx-fg2);font-weight:400}

.wx-dash-actions{display:grid;grid-template-columns:repeat(auto-fit,minmax(148px,1fr));gap:8px}
.wx-dash-action{display:flex;align-items:center;gap:9px;padding:10px 12px;cursor:pointer;
  background:var(--wx-bg);color:var(--wx-fg);border:1px solid var(--wx-border);border-radius:10px;
  font:inherit;font-size:12.5px;text-align:left;transition:border-color .15s,background .15s}
.wx-dash-action:hover{border-color:var(--wx-accent);background:var(--wx-bg3)}
.wx-dash-action i{display:grid;place-items:center;width:26px;height:26px;flex:0 0 26px;
  border-radius:8px;background:var(--wx-bg3);color:var(--wx-accent)}
.wx-dash-action svg{width:15px;height:15px}

.wx-dash-foot{margin-top:18px;display:flex;flex-direction:column;gap:10px;align-items:center}
.wx-dash-keys{display:flex;flex-wrap:wrap;gap:8px 14px;justify-content:center;color:var(--wx-fg2);font-size:11.5px}
.wx-dash-keys kbd{display:inline-block;margin-right:6px;padding:2px 6px;border-radius:6px;
  border:1px solid var(--wx-border);background:var(--wx-bg2);font:600 10.5px ui-monospace,Consolas,monospace}
.wx-dash-credit{color:var(--wx-fg2);font-size:11.5px}

/* ---- relatorios ---- */
.wx-report-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(110px,1fr));gap:8px;margin-bottom:6px}
.wx-report-box{background:var(--wx-bg2);border:1px solid var(--wx-border);border-radius:10px;padding:10px 12px}
.wx-report-box strong{display:block;font-size:20px;font-weight:600;font-variant-numeric:tabular-nums}
.wx-report-box span{color:var(--wx-fg2);font-size:11.5px}
.wx-report-title{margin:16px 0 8px;font-size:13px;font-weight:600}
.wx-report-sub{margin:12px 0 6px;font-size:11.5px;font-weight:600;color:var(--wx-fg2);
  text-transform:uppercase;letter-spacing:.4px}
.wx-report-table{width:100%;border-collapse:collapse;font-size:12px}
.wx-report-table th{text-align:left;color:var(--wx-fg2);font-weight:500;font-size:11px;
  padding:6px 8px;border-bottom:1px solid var(--wx-border);white-space:nowrap}
.wx-report-table td{padding:6px 8px;border-bottom:1px solid var(--wx-border);
  max-width:220px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.wx-report-table td.num{color:var(--wx-fg2);font-variant-numeric:tabular-nums}
.wx-report-table tr:hover td{background:var(--wx-bg2)}
.wx-chip-btn.on{color:var(--wx-accent);border-color:var(--wx-accent);background:var(--wx-bg3)}

/* ---- etiquetas: barra de filtro sobre a lista de conversas ---- */
.wx-label-bar{display:flex;gap:6px;flex-wrap:wrap;padding:0 12px 8px;background:var(--wx-bg)}
.wx-label-chip{display:inline-flex;align-items:center;gap:6px;padding:4px 11px;border-radius:999px;
  border:1px solid var(--wx-border);background:transparent;color:var(--wx-fg2);
  font:inherit;font-size:12px;cursor:pointer;white-space:nowrap}
.wx-label-chip i{width:8px;height:8px;border-radius:50%;background:var(--tag,var(--wx-accent))}
.wx-label-chip b{font-size:10.5px;font-weight:600;opacity:.75}
.wx-label-chip:hover{color:var(--wx-fg)}
.wx-label-chip.on{background:var(--wx-bg3);color:var(--wx-fg);border-color:var(--tag,var(--wx-accent))}
.wx-label-hidden{display:none!important}
.wx-label-dot{display:inline-block;width:9px;height:9px;border-radius:50%;margin-right:6px;
  background:var(--tag,var(--wx-accent))}
.wx-label-chats{display:flex;flex-direction:column;gap:4px;margin-top:8px}
.wx-label-chat{display:flex;justify-content:space-between;gap:10px;width:100%;padding:6px 8px;
  border:1px solid var(--wx-border);border-radius:8px;background:var(--wx-bg);color:var(--wx-fg);
  font:inherit;font-size:12.5px;cursor:pointer;text-align:left}
.wx-label-chat:hover{border-color:var(--wx-accent)}
.wx-label-chat span{color:var(--wx-fg2);font-size:11px;flex:0 0 auto}
.wx-color{width:38px;height:32px;padding:2px;border:1px solid var(--wx-border);
  border-radius:8px;background:var(--wx-bg);cursor:pointer}
.wx-dash-tag.clickable{cursor:pointer}
.wx-dash-tag.clickable:hover{opacity:1;filter:brightness(1.25)}

/* Intervalo: rotulo, data e hora em cada linha, sem estourar a largura */
.wx-range{display:grid;grid-template-columns:auto 1fr 110px;gap:8px 10px;align-items:center}
.wx-range label{color:var(--wx-fg2);font-size:12px}
.wx-range input{width:100%}

/* ---- seletor de conversa + chips de variaveis ---- */
.wx-picker{position:relative}
.wx-picker-list{display:none;position:absolute;left:0;right:0;top:calc(100% + 4px);z-index:9;
  max-height:232px;overflow-y:auto;padding:4px;border-radius:10px;
  background:var(--wx-bg2);border:1px solid var(--wx-border);box-shadow:0 12px 28px rgba(0,0,0,.45)}
.wx-picker-list.open{display:block}
.wx-picker-item{display:flex;align-items:center;gap:9px;width:100%;padding:6px 8px;border:0;
  border-radius:8px;background:transparent;color:var(--wx-fg);font:inherit;font-size:12.5px;
  cursor:pointer;text-align:left}
.wx-picker-item:hover{background:var(--wx-bg3)}
.wx-picker-item b{flex:1 1 auto;font-weight:500;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.wx-picker-av{width:28px;height:28px;flex:0 0 28px;border-radius:50%;overflow:hidden;
  background:var(--wx-bg3);color:var(--wx-fg2);display:grid;place-items:center;
  font:700 11px inherit}
.wx-picker-av img{width:100%;height:100%;object-fit:cover;display:block}
.wx-picker-kind{flex:0 0 auto;color:var(--wx-fg2);font-size:10.5px;
  padding:1px 7px;border-radius:999px;background:var(--wx-bg3)}
.wx-chips{display:flex;flex-wrap:wrap;gap:5px;margin-top:7px}
.wx-chip-btn{padding:3px 9px;border-radius:999px;cursor:pointer;
  background:var(--wx-bg3);color:var(--wx-fg2);border:1px solid var(--wx-border);
  font:500 11px ui-monospace,Consolas,monospace}
.wx-chip-btn:hover{color:var(--wx-accent);border-color:var(--wx-accent)}

/* ---- modal ---- */
.wx-overlay{position:fixed;inset:0;background:rgba(0,0,0,.55);backdrop-filter:blur(3px);display:grid;place-items:center;z-index:5}
.wx-modal{background:var(--wx-bg);color:var(--wx-fg);border-radius:16px;border:1px solid var(--wx-border);
  width:520px;max-width:94vw;max-height:88vh;display:flex;flex-direction:column;box-shadow:0 20px 60px rgba(0,0,0,.5);
  animation:wxIn .2s cubic-bezier(.22,1,.36,1)}
@keyframes wxIn{from{opacity:0;transform:translateY(14px) scale(.97)}}
.wx-modal header{padding:16px 18px;border-bottom:1px solid var(--wx-border);display:flex;align-items:center;gap:10px}
.wx-modal header h3{margin:0;font-size:16px;flex:1}
.wx-modal .wx-body{padding:16px 18px}
.wx-modal footer{padding:12px 18px;border-top:1px solid var(--wx-border);display:flex;gap:8px;justify-content:flex-end}
.wx-x{background:transparent;border:0;color:var(--wx-fg2);font-size:20px;cursor:pointer;line-height:1;padding:0 4px}
.wx-x:hover{color:var(--wx-fg)}

/* ---- espiada: bloqueio momentaneo da confirmacao de leitura ----
   O aviso fica sempre visivel: sem ele nao da para saber se a espiada esta
   ligada, e achar que esta protegido sem estar e o pior resultado possivel. */
.wx-peek-pill{position:fixed;top:12px;left:50%;transform:translateX(-50%);z-index:8;
  display:flex;align-items:center;gap:7px;background:var(--wx-warn);color:#2a1f00;
  border:0;border-radius:20px;padding:6px 14px;font:600 12.5px/1 inherit;font-family:inherit;
  box-shadow:0 6px 20px rgba(0,0,0,.35);animation:wxIn .18s ease-out;cursor:pointer}
.wx-peek-pill:hover{filter:brightness(1.07)}
.wx-peek-pill svg{width:15px;height:15px;flex:none;display:block}

/* ---- dica (tooltip) dos controles injetados ---- */
/* pointer-events com !important: a regra do proprio root (seletor com ID,
   pointer-events auto nos filhos) ganha por especificidade e faria a dica
   capturar o cursor — o elementFromPoint devolveria a dica, nao o botao. */
/* Replica a dica nativa do WhatsApp: superficie clara, texto escuro e sem
   sombra. Os controles clonados passam a parecer parte da mesma barra. */
.wx-tip{position:fixed;z-index:9;background:#eee;color:#141515;
  border:0;border-radius:3px;padding:4px 8px;
  font-size:11.5px;line-height:1.4;white-space:nowrap;
  pointer-events:none!important;
  box-shadow:none;animation:wxIn .1s ease-out}

/* ---- toast ---- */
.wx-toasts{position:fixed;bottom:78px;right:18px;display:flex;flex-direction:column;gap:8px;z-index:6;align-items:flex-end}
.wx-toast{background:var(--wx-bg2);color:var(--wx-fg);border:1px solid var(--wx-border);border-left:3px solid var(--wx-accent);
  border-radius:10px;padding:10px 14px;font-size:13px;max-width:340px;box-shadow:0 8px 24px rgba(0,0,0,.35);
  animation:wxSlide .22s ease-out}
.wx-toast.err{border-left-color:var(--wx-danger)}
.wx-toast.warn{border-left-color:var(--wx-warn)}
@keyframes wxSlide{from{opacity:0;transform:translateX(20px)}}

/* ---- lock screen ---- */
.wx-lock{position:fixed;inset:0;background:rgba(11,20,26,.98);backdrop-filter:blur(18px);display:grid;place-items:center;z-index:9}
.wx-lock .box{text-align:center;color:var(--wx-fg)}
.wx-lock h2{margin:0 0 6px;font-size:20px}
.wx-lock input{margin-top:18px;text-align:center;letter-spacing:8px;font-size:20px;width:190px}

/* ---- autocomplete respostas rapidas ---- */
.wx-ac{position:fixed;background:var(--wx-bg2);border:1px solid var(--wx-border);border-radius:10px;
  box-shadow:0 10px 30px rgba(0,0,0,.4);max-height:230px;overflow-y:auto;z-index:8;min-width:280px}
.wx-ac div{padding:9px 12px;cursor:pointer;font-size:13px;border-bottom:1px solid var(--wx-border)}
.wx-ac div:last-child{border-bottom:0}
.wx-ac div.sel,.wx-ac div:hover{background:var(--wx-bg3)}
.wx-ac b{color:var(--wx-accent)}
.wx-ac small{display:block;color:var(--wx-fg2);font-size:11px;margin-top:2px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}

/* ---- mensagem recuperada, dentro do mesmo balao nativo ---- */
.wx-revoked-native-line{display:flex!important;flex-wrap:wrap!important;align-items:center!important;
  column-gap:5px!important;row-gap:2px!important;min-width:0!important;max-width:100%!important}
.wx-revoked-native-line>.wx-revoked{order:1;flex:0 0 100%;box-sizing:border-box}
.wx-revoked{margin:5px 0 0;padding:7px 2px 2px;border:0;border-top:1px solid rgba(134,150,160,.28);
  background:transparent;border-radius:0;font-size:13px;line-height:1.45;min-width:0;max-width:100%;filter:none!important}
.wx-revoked-label{display:flex;align-items:center;gap:4px;color:var(--wx-accent);font-size:9px;
  line-height:1.2;font-weight:750;text-transform:uppercase;letter-spacing:.45px;margin-bottom:5px}
.wx-revoked-label>span:first-child{font-size:13px;line-height:10px}
.wx-revoked-body{color:var(--wx-fg);font-size:14px;font-style:normal;font-weight:400;
  white-space:pre-wrap;word-break:break-word}
.wx-revoked-media{margin-top:6px}
.wx-revoked-media img{max-width:260px;max-height:220px;border-radius:8px;cursor:pointer;display:block}
.wx-revoked-warning{color:var(--wx-fg2)!important;background:transparent!important;
  border-radius:0!important;padding:0!important;font-style:italic!important;font-weight:400!important}
.wx-revoked-native-line [data-icon="recalled"],.wx-revoked-native-line [data-icon="msg-recalled"]{
  color:var(--wx-fg2)!important}

/* ---- galeria de apagadas ---- */
.wx-del{display:flex;gap:10px;padding:10px 0;border-bottom:1px solid var(--wx-border)}
.wx-del-thumb{width:52px;height:52px;flex:0 0 52px;border-radius:8px;background:var(--wx-bg3);
  display:grid;place-items:center;overflow:hidden;cursor:pointer;font-size:20px}
.wx-del-thumb img{width:100%;height:100%;object-fit:cover}
.wx-del-main{flex:1;min-width:0}
.wx-del-main h5{margin:0 0 2px;font-size:12.5px;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.wx-del-main p{margin:0;font-size:12px;color:var(--wx-fg);white-space:pre-wrap;word-break:break-word}
.wx-del-meta{font-size:10.5px;color:var(--wx-fg2);margin-top:3px;display:flex;gap:8px;flex-wrap:wrap}
.wx-lightbox{position:fixed;inset:0;background:rgba(0,0,0,.86);display:grid;place-items:center;z-index:9}
.wx-lightbox img,.wx-lightbox video{max-width:92vw;max-height:86vh;border-radius:8px}

/* ---- privacidade ----
   As marcas sao aplicadas por JS (F.privacyScan) em vez de dependerem das
   classes hasheadas do WhatsApp, que mudam a cada build. */
.wx-b-msg{filter:blur(7px)!important;transition:filter .16s}
.wx-b-msg:hover{filter:none!important}
.wx-b-row{filter:blur(6px)!important;transition:filter .16s}
.wx-b-row:hover{filter:none!important}
.wx-b-av{filter:blur(9px)!important;transition:filter .16s}
.wx-b-av:hover{filter:none!important}
/* Aplicado somente no elemento do nome, nunca na previa da mensagem */
.wx-hide-name{color:transparent!important;text-shadow:0 0 9px rgba(233,237,239,.6)}

/* ---- ajustes visuais ---- */
.wx-compact #pane-side [role="listitem"]{--wx-c:1}
.wx-compact #pane-side [role="listitem"]>div{padding-top:4px!important;padding-bottom:4px!important}
.wx-rounded .message-in>div,.wx-rounded .message-out>div{border-radius:16px!important}
.wx-hide-ads [data-testid="chat-list-tooltip"],.wx-hide-ads ._aigw,
.wx-hide-ads [data-animate-banner]{display:none!important}
`;

UI.mount = function () {
  if (document.getElementById('wxtra-root')) return;

  const style = U.el('style', { id: 'wxtra-css' });
  style.textContent = CSS;
  document.head.appendChild(style);

  const root = U.el('div', { id: 'wxtra-root' });
  document.body.appendChild(root);
  UI.root = root;

  UI.toasts = U.el('div', { class: 'wx-toasts' });
  root.appendChild(UI.toasts);

  UI.buildPanel();
};

// --------------------------------------------------------------------------- toast
UI.toast = function (msg, kind, ms) {
  if (!UI.toasts) return;
  const t = U.el('div', { class: 'wx-toast' + (kind ? ' ' + kind : '') }, [String(msg)]);
  UI.toasts.appendChild(t);
  setTimeout(() => {
    t.style.transition = 'opacity .2s,transform .2s';
    t.style.opacity = '0';
    t.style.transform = 'translateX(20px)';
    setTimeout(() => t.remove(), 220);
  }, ms || 3200);
};

// --------------------------------------------------------------------------- dica
/**
 * Dica flutuante para os controles injetados.
 *
 * O WhatsApp desenha as dele com um componente React proprio, ao qual os
 * clones nao tem acesso. O `title` do navegador ate funcionaria, mas aparece
 * com atraso longo e com o estilo do sistema, destoando dos botoes vizinhos.
 * Por isso os nossos usam `data-wx-tip` e esta dica, posicionada como a nativa.
 */
UI._tip = null;
UI._tipOwner = null;

UI.showTip = function (target, text, placement) {
  UI.hideTip();
  if (!UI.root || !target || !target.isConnected || !text) return;
  UI._tipOwner = target;

  // Enquanto a nossa dica esta visivel, o title nativo sairia por cima dela
  if (target.hasAttribute('title')) {
    target.dataset.wxTitle = target.getAttribute('title');
    target.removeAttribute('title');
  }

  const tip = U.el('div', { class: 'wx-tip' }, [text]);
  UI.root.appendChild(tip);
  UI._tip = tip;

  const r = target.getBoundingClientRect();
  const t = tip.getBoundingClientRect();
  let left;
  let top;
  if (placement === 'right') {
    // A barra lateral nativa mostra a dica ao lado do icone, centralizada.
    left = r.right + 4;
    top = r.top + r.height / 2 - t.height / 2;
  } else {
    // Os controles horizontais (cabecalho da conversa) usam a dica abaixo.
    left = r.left + r.width / 2 - t.width / 2;
    top = r.bottom + 4;
    if (top + t.height > window.innerHeight - 6) top = r.top - t.height - 4;
  }
  left = Math.max(6, Math.min(left, window.innerWidth - t.width - 6));
  top = Math.max(6, Math.min(top, window.innerHeight - t.height - 6));
  tip.style.left = Math.round(left) + 'px';
  tip.style.top = Math.round(top) + 'px';
};

UI.hideTip = function () {
  const owner = UI._tipOwner;
  if (owner && owner.dataset && owner.dataset.wxTitle != null) {
    owner.setAttribute('title', owner.dataset.wxTitle);
    delete owner.dataset.wxTitle;
  }
  UI._tipOwner = null;
  if (UI._tip) { UI._tip.remove(); UI._tip = null; }
};

/**
 * Liga a dica no proprio elemento (idempotente).
 *
 * As tentativas anteriores usavam um listener global no document e resolviam
 * o alvo por delegacao ou por elementFromPoint. Isso dependia de varias
 * condicoes darem certo ao mesmo tempo — o evento chegar ao document, o no
 * ainda existir depois do atraso, a dica nao capturar o cursor. Ligando
 * mouseenter/mouseleave no proprio botao, nada disso importa: se o WhatsApp
 * recriar o botao, o clone novo ganha o seu proprio listener.
 */
UI.attachTip = function (node, text, placement) {
  if (!node || !text || node.dataset.wxTip === '1') return node;
  node.dataset.wxTip = '1';

  let timer = null;
  const enter = () => {
    clearTimeout(timer);
    timer = setTimeout(() => UI.showTip(node, text, placement), 200);
  };
  const leave = () => {
    clearTimeout(timer);
    if (UI._tipOwner === node) UI.hideTip();
  };

  node.addEventListener('mouseenter', enter);
  node.addEventListener('mouseleave', leave);
  node.addEventListener('mousedown', leave);
  return node;
};

/** Fecha a dica nas situacoes que a deixariam orfa na tela. */
UI.initTooltips = function () {
  if (UI._tipInit) return;
  UI._tipInit = true;
  window.addEventListener('scroll', () => UI.hideTip(), true);
  window.addEventListener('blur', () => UI.hideTip());
};

// --------------------------------------------------------------------------- espiada
/** Aviso fixo enquanto a confirmacao de leitura estiver bloqueada. */
UI.setPeekIndicator = function (on) {
  if (UI._peekPill) { UI._peekPill.remove(); UI._peekPill = null; }
  if (!on || !UI.root) return;
  UI._peekPill = U.el('button', {
    class: 'wx-peek-pill',
    title: 'Clique para sair e marcar as conversas espiadas como lidas',
    onclick: () => F.togglePeek(false)
  }, [
    U.el('span', { html: NAV.svg(NAV.ICONS.eyeOff, 15) }),
    U.el('span', {}, ['Espiada ativa — clique para confirmar as leituras'])
  ]);
  UI.root.appendChild(UI._peekPill);
};

// --------------------------------------------------------------------------- modal
UI.modal = function ({ title, body, actions, width, onClose }) {
  const overlay = U.el('div', { class: 'wx-overlay' });
  const close = () => { overlay.remove(); if (onClose) onClose(); };
  const modal = U.el('div', { class: 'wx-modal', style: width ? { width } : null });

  modal.appendChild(U.el('header', {}, [
    U.el('h3', {}, [title || '']),
    U.el('button', { class: 'wx-x', onclick: close }, ['×'])
  ]));

  const bodyEl = U.el('div', { class: 'wx-body' });
  if (typeof body === 'string') bodyEl.replaceChildren(U.safeHtml(WXtra.ts(body))); else if (body) bodyEl.appendChild(body);
  modal.appendChild(bodyEl);

  if (actions && actions.length) {
    const foot = U.el('footer');
    for (const a of actions) {
      foot.appendChild(U.el('button', {
        class: 'wx-btn' + (a.kind ? ' ' + a.kind : ''),
        onclick: () => a.onClick ? a.onClick({ close, body: bodyEl }) : close()
      }, [a.label]));
    }
    modal.appendChild(foot);
  }

  overlay.appendChild(modal);
  overlay.addEventListener('mousedown', (e) => { if (e.target === overlay) close(); });
  UI.root.appendChild(overlay);
  const first = bodyEl.querySelector('input,textarea,select');
  if (first) setTimeout(() => first.focus(), 60);
  return { overlay, modal, body: bodyEl, close };
};

UI.confirm = function (title, text) {
  return new Promise((resolve) => {
    let done = false;
    const m = UI.modal({
      title,
      body: U.el('p', { class: 'wx-muted' }, [text]),
      actions: [
        { label: 'Cancelar', kind: 'ghost', onClick: ({ close }) => { done = true; close(); resolve(false); } },
        { label: 'Confirmar', onClick: ({ close }) => { done = true; close(); resolve(true); } }
      ],
      onClose: () => { if (!done) resolve(false); }
    });
    return m;
  });
};

// --------------------------------------------------------------------------- painel
UI.tabs = [];
UI.registerTab = function (tab) { UI.tabs.push(tab); };

UI.buildPanel = function () {
  const panel = U.el('div', { class: 'wx-panel' });
  const box = U.el('div', { class: 'wx-panel-box' });
  box.appendChild(U.el('header', {}, [
    U.el('h3', {}, ['WhatsApp Xtra']),
    U.el('button', {
      class: 'wx-x', title: 'Preferencias',
      html: WXtra.nav.svg(WXtra.nav.ICONS.gear, 17),
      onclick: () => WXtra.invoke('win:open-settings')
    }),
    U.el('button', { class: 'wx-x', onclick: () => UI.togglePanel(false) }, ['×'])
  ]));

  UI.tabsEl = U.el('div', { class: 'wx-tabs' });
  UI.bodyEl = U.el('div', { class: 'wx-body' });
  box.appendChild(UI.tabsEl);
  box.appendChild(UI.bodyEl);
  panel.appendChild(box);
  panel.addEventListener('mousedown', (e) => { if (e.target === panel) UI.togglePanel(false); });
  UI.root.appendChild(panel);
  UI.panel = panel;
};

UI.renderTabs = function () {
  UI.tabsEl.innerHTML = '';
  for (const t of UI.tabs) {
    UI.tabsEl.appendChild(U.el('button', {
      'data-tab': t.id,
      onclick: () => UI.openTab(t.id)
    }, [t.label]));
  }
};

UI.openTab = function (id) {
  const tab = UI.tabs.find((t) => t.id === id) || UI.tabs[0];
  if (!tab) return;
  UI.activeTab = tab.id;
  U.$$('.wx-tabs button', UI.panel).forEach((b) => b.classList.toggle('on', b.dataset.tab === tab.id));
  UI.bodyEl.innerHTML = '';
  try {
    const content = tab.render();
    if (content) UI.bodyEl.appendChild(content);
  } catch (err) {
    UI.bodyEl.appendChild(U.el('div', { class: 'wx-empty' }, ['Erro: ' + err.message]));
  }
};

UI.refreshTab = function () { if (UI.activeTab) UI.openTab(UI.activeTab); };

UI.togglePanel = function (force) {
  const open = force === undefined ? !UI.panel.classList.contains('wx-open') : force;
  UI.panel.classList.toggle('wx-open', open);
  if (open) { if (!UI.tabsEl.children.length) UI.renderTabs(); UI.openTab(UI.activeTab || (UI.tabs[0] && UI.tabs[0].id)); }
};

// --------------------------------------------------------------------------- helpers de form
UI.toggle = function (label, desc, checked, onChange) {
  const sw = U.el('div', { class: 'wx-sw' + (checked ? ' on' : '') });
  sw.addEventListener('click', () => {
    const on = !sw.classList.contains('on');
    sw.classList.toggle('on', on);
    onChange(on);
  });
  return U.el('div', { class: 'wx-toggle' }, [
    U.el('span', {}, [label, desc ? U.el('small', {}, [desc]) : null]),
    sw
  ]);
};

UI.field = function (label, input) {
  return U.el('div', { class: 'wx-field' }, [U.el('label', {}, [label]), input]);
};

UI.input = function (attrs) { return U.el('input', Object.assign({ class: 'wx-input' }, attrs)); };
UI.textarea = function (attrs) { return U.el('textarea', Object.assign({ class: 'wx-ta' }, attrs)); };
UI.select = function (options, value, attrs) {
  const s = U.el('select', Object.assign({ class: 'wx-select' }, attrs));
  for (const o of options) {
    const opt = U.el('option', { value: o.value }, [o.label]);
    if (String(o.value) === String(value)) opt.selected = true;
    s.appendChild(opt);
  }
  return s;
};
UI.button = function (label, onClick, kind) {
  return U.el('button', { class: 'wx-btn' + (kind ? ' ' + kind : ''), onclick: onClick }, [label]);
};
