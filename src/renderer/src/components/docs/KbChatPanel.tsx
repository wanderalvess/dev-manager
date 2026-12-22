import React, { useEffect, useRef, useState } from 'react';
import { BookOpen, Loader2, Search, Send, Trash2 } from 'lucide-react';
import type { KbStatus } from '../../../../main/services/kb/KnowledgeBaseService';
import { saveChatScope, type ChatScope, type useKbChat } from '../../hooks/docs/useKbChat';
import { KbChatMessageView } from './KbChatMessageView';
import { KbChatScopePicker } from './KbChatScopePicker';

interface KbChatPanelProps {
  /** Conversa mantida pela página, para sobreviver à troca de área do menu. */
  chat: ReturnType<typeof useKbChat>;
  /** Pedido para preencher a pergunta (ex.: "Perguntar sobre este doc"); o `id` muda a cada pedido. */
  prefill?: { id: number; text: string; scope: ChatScope } | null;
  /** Fontes dos documentos do usuário; vazio = ainda não há documentos. */
  mineSources: string[];
  onOpenDocuments: () => void;
  onOpenLocal: (filePath: string, title: string) => void;
  onNavigateToSettings?: () => void;
}

const EXAMPLES: Record<'mine' | 'shared', string[]> = {
  mine: ['Resuma o que os meus documentos dizem sobre preço fixo.', 'Em qual documento está o passo a passo da instalação?'],
  shared: [
    'Que validações o endpoint PUT /embalagem/salvar faz?',
    'Qual página do TDN descreve a rota de preço fixo?',
    'O que o código faz e o TDN não diz sobre limite de crédito?'
  ]
};

/** Chat único com a documentação: meus documentos locais ou a Base de Conhecimento compartilhada (APIs Java + TDN). */
export const KbChatPanel: React.FC<KbChatPanelProps> = ({ chat, prefill, mineSources, onOpenDocuments, onOpenLocal, onNavigateToSettings }) => {
  const [status, setStatus] = useState<KbStatus | null>(null);
  const [text, setText] = useState('');
  const endRef = useRef<HTMLDivElement>(null);
  const [elapsed, setElapsed] = useState(0);
  const { setScope } = chat;

  const sharedReady = !status || (status.enabled && status.configured);
  const scope: ChatScope = sharedReady || chat.scope === 'mine' ? chat.scope : 'mine';
  const examples = EXAMPLES[scope === 'mine' ? 'mine' : 'shared'];

  useEffect(() => {
    if (!chat.isAsking) {
      setElapsed(0);
      return undefined;
    }
    const startedAt = Date.now();
    const timer = setInterval(() => setElapsed(Math.floor((Date.now() - startedAt) / 1000)), 1000);
    return () => clearInterval(timer);
  }, [chat.isAsking]);

  useEffect(() => {
    window.electronAPI.kbStatus().then(setStatus).catch(() => setStatus(null));
  }, []);

  useEffect(() => {
    if (!prefill) return;
    setText(prefill.text);
    setScope(prefill.scope);
  }, [prefill, setScope]);

  useEffect(() => {
    endRef.current?.scrollIntoView?.({ behavior: 'smooth' });
  }, [chat.messages.length, chat.isAsking]);

  // Fonte removida nas configurações: sem isto o chat procuraria nela, sem mostrar o filtro.
  const { mineSource, setMineSource } = chat;
  useEffect(() => {
    if (mineSource && !mineSources.includes(mineSource)) setMineSource(undefined);
  }, [mineSource, mineSources, setMineSource]);

  const canSend = !chat.isAsking && !!text.trim();

  // A base compartilhada pode estar desligada: o escopo efetivo vira "Meus docs" e o hook precisa saber disso antes de enviar.
  useEffect(() => {
    if (scope !== chat.scope) setScope(scope);
  }, [scope, chat.scope, setScope]);

  const noDocs = scope === 'mine' && mineSources.length === 0;
  const lastQuestion = [...chat.messages].reverse().find((m) => m.role === 'user')?.content;

  const chooseScope = (next: ChatScope) => {
    setScope(next);
    saveChatScope(next);
  };

  const submit = () => {
    const question = text;
    setText('');
    void chat.send(question);
  };

  const searchOnly = () => {
    const query = text;
    setText('');
    void chat.search(query);
  };

  return (
    <div className="flex-1 min-h-0 flex flex-col gap-3">
      <div className="shrink-0 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-lg leading-tight font-bold tracking-tight text-foreground">Perguntar</h1>
          <p className="text-xs text-muted-foreground">Escreva a pergunta. A IA responde com base nos documentos e mostra de onde tirou.</p>
        </div>
        <KbChatScopePicker
          scope={scope}
          onScopeChange={chooseScope}
          sharedReady={sharedReady}
          mineSources={mineSources}
          mineSource={chat.mineSource}
          onMineSourceChange={chat.setMineSource}
          onNavigateToSettings={onNavigateToSettings}
        />
      </div>

      <div className="flex-1 min-h-0 overflow-y-auto" aria-live="polite">
        <div className={`w-full space-y-4 px-1 py-2 ${chat.messages.length === 0 ? 'h-full flex flex-col justify-center' : ''}`}>
          {chat.messages.length === 0 && (
            <div className="text-center space-y-4">
              <div className="mx-auto w-11 h-11 rounded-2xl bg-primary/10 border border-primary/30 flex items-center justify-center">
                <BookOpen className="w-5 h-5 text-primary" />
              </div>
              <div className="space-y-1">
                <h2 className="text-sm font-bold text-foreground">
                  {scope === 'mine' ? 'Pergunte sobre os seus documentos' : 'Pergunte sobre as APIs Java e o TDN'}
                </h2>
                <p className="text-xs text-muted-foreground max-w-xl mx-auto">
                  {scope === 'mine' ? (
                    noDocs ? (
                      <>Você ainda não tem documentos no Hub. Adicione uma pasta em Documentos para poder perguntar sobre ela.</>
                    ) : (
                      <>Procura nos arquivos que aparecem em Documentos. Dica: use o nome da rota ou da rotina na pergunta.</>
                    )
                  ) : (
                    <>
                      Procura na documentação do time, guardada no servidor. A resposta cita as fontes <span className="font-mono text-primary">[n]</span> e avisa quando
                      código e TDN dizem coisas diferentes. Dica: com o nome da rota na pergunta a busca acerta mais.
                    </>
                  )}
                </p>
                {noDocs && (
                  <button type="button" onClick={onOpenDocuments} className="mt-2 h-9 px-4 rounded-lg bg-primary text-primary-foreground text-xs font-semibold cursor-pointer">
                    Ir para Documentos
                  </button>
                )}
              </div>
              <div className="flex flex-col items-stretch gap-2 max-w-xl mx-auto">
                {!noDocs && examples.map((example) => (
                  <button
                    key={example}
                    type="button"
                    onClick={() => void chat.send(example)}
                    className="text-xs text-left px-3.5 py-2.5 rounded-xl border border-border bg-card text-foreground hover:border-primary/50 hover:bg-muted/40 cursor-pointer"
                  >
                    {example}
                  </button>
                ))}
              </div>
            </div>
          )}
          {chat.messages.map((m, i) => (
            <KbChatMessageView
              key={m.id}
              message={m}
              onOpenLocal={onOpenLocal}
              onAskAgain={i === chat.messages.length - 1 && !chat.isAsking && lastQuestion ? () => void chat.send(lastQuestion) : undefined}
            />
          ))}
          {chat.isAsking && (
            <div className="flex items-start gap-2.5" role="status">
              <div className="w-7 h-7 shrink-0 rounded-full bg-primary/10 border border-primary/30 flex items-center justify-center">
                <Loader2 className="w-3.5 h-3.5 text-primary animate-spin" />
              </div>
              <div className="rounded-2xl rounded-tl-sm border border-border bg-card px-3.5 py-2 text-xs text-muted-foreground">
                Consultando {scope === 'mine' ? 'os seus documentos' : 'a base'} e escrevendo a resposta... {elapsed}s
                {elapsed >= 20 && <span> · modelos locais podem levar alguns minutos; Só buscar mostra os trechos na hora.</span>}
              </div>
            </div>
          )}
          <div ref={endRef} />
        </div>
      </div>

      <div className="shrink-0 w-full rounded-2xl border border-border bg-card focus-within:border-primary/50 transition-colors">
        <textarea
          value={text}
          rows={2}
          placeholder="Pergunte sobre uma API, uma rota, um documento ou uma divergência..."
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault();
              if (canSend) submit();
            }
          }}
          className="w-full resize-none bg-transparent px-4 pt-3 pb-1 text-xs text-foreground outline-none placeholder:text-muted-foreground"
        />
        <div className="flex items-center gap-2 px-2.5 pb-2.5">
          <span className="hidden sm:inline text-2xs text-muted-foreground">Enter envia · Shift+Enter quebra linha</span>
          <div className="ml-auto flex items-center gap-2">
            {chat.messages.length > 0 && (
              <button
                type="button"
                onClick={chat.clear}
                className="rounded-lg p-2 text-muted-foreground hover:text-foreground hover:bg-muted/60 cursor-pointer"
                aria-label="Limpar a conversa"
                title="Limpar a conversa"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            )}
            <button
              type="button"
              onClick={searchOnly}
              disabled={!canSend}
              title="Mostra os trechos encontrados, sem usar IA"
              className="inline-flex items-center gap-1.5 rounded-lg p-2 text-xs text-muted-foreground hover:text-foreground hover:bg-muted/60 disabled:opacity-50 cursor-pointer"
            >
              <Search className="w-3.5 h-3.5" /> Só buscar
            </button>
            <button
              type="button"
              onClick={submit}
              disabled={!canSend}
              className="rounded-full bg-primary text-primary-foreground p-2 disabled:opacity-50 cursor-pointer"
              aria-label="Enviar pergunta"
            >
              <Send className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
