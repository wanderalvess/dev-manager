/** O Hub está aberto no navegador? O apiBridge marca a janela; no aplicativo instalado o preload é o de verdade. */
export const isWebBridge = (): boolean => !!(window as unknown as { __HUB_WEB_BRIDGE__?: boolean }).__HUB_WEB_BRIDGE__;
