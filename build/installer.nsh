; Telas do instalador (pt-BR), ligadas pelo electron-builder (nsis.include):
; - boas-vindas e conclusão com texto próprio (as imagens laterais vêm de scripts/generate-icons.cjs);
; - telas opcionais depois da escolha da pasta. Nada nelas é obrigatório: "Avançar" pula a tela.
; Boas-vindas e telas opcionais são ignoradas em atualizações.

!include "nsDialogs.nsh"
!include "LogicLib.nsh"

; Tema escuro do app (Cockpit Âmbar) nas telas de boas-vindas/conclusão e no cabeçalho das telas internas:
; o fundo é o mesmo das imagens geradas por scripts/generate-icons.cjs (INSTALLER_BG), para não aparecer emenda.
!define MUI_BGCOLOR "020817"
!define MUI_TEXTCOLOR "F1F5F9"
; As variáveis de fonte ficam dentro das macros das páginas: o electron-builder compila este arquivo também
; para o desinstalador, sem essas páginas, e trata o aviso de variável sem uso como erro.

!define URL_ORACLE_IC "https://www.oracle.com/database/technologies/instant-client/winx64-64-downloads.html"
!define URL_VCREDIST "https://aka.ms/vs/17/release/vc_redist.x64.exe"
!define URL_OLLAMA "https://ollama.com/download"
!define ORACLE_DIR_PADRAO "C:\oracle"

; Título em negrito (Segoe UI) no alto da tela opcional. Todas as telas abaixo usam a mesma grade:
; título 12u, blocos de texto com altura para o pior caso de quebra de linha em pt-BR (cerca de 55 caracteres
; por linha, 8u por linha) e nada passa de 128u (a área útil da página do assistente tem ~140u). Texto novo:
; some as linhas, não confie no que cabe "mais ou menos" - o NSIS corta o que passa da altura do rótulo.
!macro extrasTitulo _texto
  ${NSD_CreateLabel} 0 0 100% 12u "${_texto}"
  Pop $0
  SendMessage $0 ${WM_SETFONT} $extrasFontTitulo 0
  SetCtlColors $0 0x0F172A transparent
!macroend

!macro extrasTexto _y _h _texto
  ${NSD_CreateLabel} 0 ${_y} 100% ${_h} "${_texto}"
  Pop $0
  SetCtlColors $0 0x334155 transparent
!macroend

!macro extrasNota _y _h _texto
  ${NSD_CreateLabel} 0 ${_y} 100% ${_h} "${_texto}"
  Pop $0
  SetCtlColors $0 0x64748B transparent
!macroend

!macro customPageAfterChangeDir
  Var extrasDialog
  Var extrasMakeDir
  Var extrasFontTitulo

; ---------------------------------------------------------------- Oracle Instant Client
Function OraclePageCreate
  ${If} ${isUpdated}
    Abort
  ${EndIf}
  !insertmacro MUI_HEADER_TEXT "Oracle Instant Client (opcional)" "Só para Oracle 11g ou anterior e para backup com expdp/impdp."
  CreateFont $extrasFontTitulo "Segoe UI" 10 700
  nsDialogs::Create 1018
  Pop $extrasDialog
  ${If} $extrasDialog == error
    Abort
  ${EndIf}

  !insertmacro extrasTitulo "Você provavelmente pode pular esta tela"
  !insertmacro extrasTexto 15u 18u "Oracle 12c ou mais novo conecta direto (modo Thin). Nesse caso, clique em Avançar."
  !insertmacro extrasTexto 36u 34u "Para Oracle 11g (modo Thick) ou backup com expdp/impdp, baixe os pacotes x64 Basic e Tools do Instant Client e extraia os dois na mesma pasta, por exemplo C:\oracle."

  ${NSD_CreateButton} 0 74u 48% 14u "Baixar Instant Client"
  Pop $0
  ${NSD_OnClick} $0 OraclePageOpenDownload

  ${NSD_CreateButton} 51% 74u 48% 14u "Visual C++ Redistributable"
  Pop $0
  ${NSD_OnClick} $0 OraclePageOpenVcRedist

  ${NSD_CreateCheckbox} 0 94u 100% 11u "Criar a pasta ${ORACLE_DIR_PADRAO} agora"
  Pop $extrasMakeDir

  !insertmacro extrasNota 109u 18u "Depois, no app: Banco de Dados > editar a conexão Oracle > Modo Thick > informe a pasta."

  nsDialogs::Show
FunctionEnd

Function OraclePageOpenDownload
  ExecShell "open" "${URL_ORACLE_IC}"
FunctionEnd

Function OraclePageOpenVcRedist
  ExecShell "open" "${URL_VCREDIST}"
FunctionEnd

Function OraclePageLeave
  ${NSD_GetState} $extrasMakeDir $0
  ${If} $0 == ${BST_CHECKED}
    CreateDirectory "${ORACLE_DIR_PADRAO}"
  ${EndIf}
FunctionEnd

; ---------------------------------------------------------------- IA (LLM)
Function LlmPageCreate
  ${If} ${isUpdated}
    Abort
  ${EndIf}
  !insertmacro MUI_HEADER_TEXT "Assistente de IA (opcional)" "O Hub Manager funciona sem IA. Configure só se quiser o chat."
  CreateFont $extrasFontTitulo "Segoe UI" 10 700
  nsDialogs::Create 1018
  Pop $extrasDialog
  ${If} $extrasDialog == error
    Abort
  ${EndIf}

  !insertmacro extrasTitulo "Escolha uma opção, ou nenhuma"
  !insertmacro extrasTexto 15u 18u "A) Chave de API (OpenAI, Gemini, Anthropic, OpenRouter, Groq ou DeepSeek). Não instala nada."
  !insertmacro extrasTexto 36u 18u "B) Ollama: modelo local e gratuito, sem enviar dados para fora."
  !insertmacro extrasTexto 56u 26u "No app: Configurações > IA && LLM. Para o Ollama, instale, rode  ollama pull llama3.2  e escolha Ollama."

  ${NSD_CreateButton} 0 86u 48% 14u "Abrir página do Ollama"
  Pop $0
  ${NSD_OnClick} $0 LlmPageOpenOllama

  !insertmacro extrasNota 106u 22u "A busca semântica baixa o modelo de embeddings no primeiro uso, com internet. Avançar pula esta tela."

  nsDialogs::Show
FunctionEnd

Function LlmPageOpenOllama
  ExecShell "open" "${URL_OLLAMA}"
FunctionEnd

  Page custom OraclePageCreate OraclePageLeave
  Page custom LlmPageCreate
!macroend

; ---------------------------------------------------------------- Boas-vindas
; O instalador assistido do electron-builder não tem boas-vindas própria: só aparece a que for definida aqui.
!macro customWelcomePage
  !insertmacro skipPageIfUpdated
  !define MUI_WELCOMEPAGE_TITLE "Hub Manager"
  !define MUI_WELCOMEPAGE_TEXT "Seu dia a dia com WinThor num lugar só: ambiente, Karaf, banco de dados, deploy OSGi e qualidade.$\r$\n$\r$\n•  Atalhos na Área de Trabalho e no Iniciar$\r$\n•  Atualização automática pelo app$\r$\n•  Seus dados são mantidos ao atualizar$\r$\n$\r$\nFeche o Hub Manager antes de continuar."
  Var hubWelcomeFontTitulo
  Var hubWelcomeFontTexto
  !define MUI_PAGE_CUSTOMFUNCTION_SHOW HubWelcomeShow
  !insertmacro MUI_PAGE_WELCOME
  ; Título grande e texto em Segoe UI (o padrão do MUI é 12pt/8pt na fonte de diálogo).
  Function HubWelcomeShow
    CreateFont $hubWelcomeFontTitulo "Segoe UI" 20 700
    SendMessage $mui.WelcomePage.Title ${WM_SETFONT} $hubWelcomeFontTitulo 0
    CreateFont $hubWelcomeFontTexto "Segoe UI" 10 400
    SendMessage $mui.WelcomePage.Text ${WM_SETFONT} $hubWelcomeFontTexto 0
  FunctionEnd
!macroend

; ---------------------------------------------------------------- Conclusão
; Mesmo comportamento da conclusão padrão do electron-builder (assistedInstaller.nsh: StartApp com
; --updated em atualizações), só com título e textos próprios.
!macro customFinishPage
  !ifndef HIDE_RUN_AFTER_FINISH
    Function StartApp
      ${if} ${isUpdated}
        StrCpy $1 "--updated"
      ${else}
        StrCpy $1 ""
      ${endif}
      ${StdUtils.ExecShellAsUser} $0 "$launchLink" "open" "$1"
    FunctionEnd

    !define MUI_FINISHPAGE_RUN
    !define MUI_FINISHPAGE_RUN_FUNCTION "StartApp"
    !define MUI_FINISHPAGE_RUN_TEXT "Abrir o Hub Manager agora"
  !endif
  !define MUI_FINISHPAGE_TITLE "Tudo pronto"
  !define MUI_FINISHPAGE_TEXT "A primeira abertura detecta seus caminhos e módulos. O MCP para Copilot e Claude Code já vem instalado."
  Var hubFinishFontTitulo
  Var hubFinishFontTexto
  !define MUI_PAGE_CUSTOMFUNCTION_SHOW HubFinishShow
  !insertmacro MUI_PAGE_FINISH
  Function HubFinishShow
    CreateFont $hubFinishFontTitulo "Segoe UI" 20 700
    SendMessage $mui.FinishPage.Title ${WM_SETFONT} $hubFinishFontTitulo 0
    CreateFont $hubFinishFontTexto "Segoe UI" 10 400
    SendMessage $mui.FinishPage.Text ${WM_SETFONT} $hubFinishFontTexto 0
    !ifndef HIDE_RUN_AFTER_FINISH
      ; Caixa de seleção com tema visual ignora a cor do texto (ficaria preto no fundo escuro): tira o tema dela.
      System::Call 'uxtheme::SetWindowTheme(p $mui.FinishPage.Run, w " ", w " ")'
      SendMessage $mui.FinishPage.Run ${WM_SETFONT} $hubFinishFontTexto 0
    !endif
  FunctionEnd
!macroend
