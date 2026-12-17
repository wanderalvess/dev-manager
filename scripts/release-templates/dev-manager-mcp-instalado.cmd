@echo off
rem Launcher do servidor MCP embutido no instalador do Hub Manager (stdio).
rem Fica em <pasta do app>\resources\mcp\ e roda o bundle de dentro do app.asar com o proprio Hub Manager.exe (Electron como Node).
rem Nada pode ir para stdout aqui fora o proprio servidor: stdout e o canal do protocolo MCP.
setlocal
for %%I in ("%~dp0..\..") do set "APP_DIR=%%~fI"
for %%I in ("%~dp0..\app.asar\dist-mcp\dev-manager-mcp.mjs") do set "MCP_SCRIPT=%%~fI"
set "TARGET_EXE=%APP_DIR%\Hub Manager.exe"

if not exist "%TARGET_EXE%" (
  echo [hub-manager-mcp] Hub Manager.exe nao encontrado em %APP_DIR%. Reinstale o Hub Manager pelo Setup. 1>&2
  exit /b 1
)

set "ELECTRON_RUN_AS_NODE=1"
"%TARGET_EXE%" "%MCP_SCRIPT%" %*
exit /b %errorlevel%
