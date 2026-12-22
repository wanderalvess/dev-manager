/** Resultado de salvar uma gravação de tela numa pasta. */
export interface RecordingSaveResult {
  file: string;
  /** Motivo de não ter usado a pasta escolhida (o vídeo foi para a pasta padrão, para não se perder). */
  folderError?: string;
}
