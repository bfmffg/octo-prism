import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  AlertCircle,
  BookmarkPlus,
  Check,
  Code2,
  Copy,
  CornerDownLeft,
  ExternalLink,
  Loader2,
  Search,
  Share2,
  Sparkles,
  X,
} from 'lucide-react';
import { cn } from 'cn';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import {
  extractKeywords,
  replaceKeywords,
  tokenizeQuery,
} from '@/features/query-builder/query-parser';
import { AiClientError, generateGitHubQueryFromNL } from '@/lib/ai-client';
import { buildGitHubWebSearchUrl } from '@/lib/github-api';
import { buildShareSearchUrl } from '@/lib/share-link';
import { useWorkbenchStore } from '@/store/useWorkbenchStore';

export function CommandBar({
  isFetching,
  onForceRefresh,
  syntaxOpen,
  onToggleSyntax,
}: {
  isFetching?: boolean;
  onForceRefresh?: () => void;
  syntaxOpen: boolean;
  onToggleSyntax: () => void;
}) {
  const { t } = useTranslation();
  const dimension = useWorkbenchStore((s) => s.dimension);
  const query = useWorkbenchStore((s) => s.query);
  const executedQuery = useWorkbenchStore((s) => s.executedQuery);
  const page = useWorkbenchStore((s) => s.page);
  const sort = useWorkbenchStore((s) => s.sort);
  const order = useWorkbenchStore((s) => s.order);
  const setQuery = useWorkbenchStore((s) => s.setQuery);
  const executeQuery = useWorkbenchStore((s) => s.executeQuery);
  const saveCommand = useWorkbenchStore((s) => s.saveCommand);
  const commandFolders = useWorkbenchStore((s) => s.commandFolders);
  const aiBaseUrl = useWorkbenchStore((s) => s.aiBaseUrl);
  const aiModel = useWorkbenchStore((s) => s.aiModel);
  const aiApiKey = useWorkbenchStore((s) => s.aiApiKey);
  const openSettingsToAi = useWorkbenchStore((s) => s.openSettingsToAi);

  const isAiConfigured = Boolean(
    aiBaseUrl.trim() && aiModel.trim() && aiApiKey.trim(),
  );

  const [aiBarOpen, setAiBarOpen] = useState(false);
  const [aiPrompt, setAiPrompt] = useState('');
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);

  const parsedKeywords = extractKeywords(query);
  const [keywordInput, setKeywordInput] = useState(parsedKeywords);

  // Sync keyword input when query changes externally (presets, saved searches, syntax mode, dimension switch)
  useEffect(() => {
    setKeywordInput((prev) => (prev.trim() === parsedKeywords ? prev : parsedKeywords));
  }, [parsedKeywords]);

  const handleKeywordChange = (nextVal: string) => {
    setKeywordInput(nextVal);
    setQuery(replaceKeywords(query, nextVal));
  };

  const handleClearKeyword = () => {
    setKeywordInput('');
    const nextQuery = replaceKeywords(query, '');
    if (nextQuery.trim()) {
      executeQuery(nextQuery);
    } else {
      setQuery('');
    }
  };

  const handleRun = () => {
    const trimmed = query.trim();
    if (!trimmed || isFetching) return;
    if (trimmed === executedQuery.trim() && page === 1) {
      onForceRefresh?.();
    } else {
      executeQuery(trimmed);
    }
  };

  const [copied, setCopied] = useState(false);
  const [sharedToast, setSharedToast] = useState(false);
  const [saveDialogOpen, setSaveDialogOpen] = useState(false);
  const [commandTitle, setCommandTitle] = useState('');
  const [selectedFolderId, setSelectedFolderId] = useState<string>('__none__');
  const [savedToast, setSavedToast] = useState(false);

  const highlightRef = useRef<HTMLDivElement>(null);
  const syntaxInputRef = useRef<HTMLInputElement>(null);

  const tokens = tokenizeQuery(query);

  const handleSyntaxScroll = () => {
    if (highlightRef.current && syntaxInputRef.current) {
      highlightRef.current.scrollLeft = syntaxInputRef.current.scrollLeft;
    }
  };

  const handleCopy = async () => {
    if (!query.trim()) return;
    try {
      await navigator.clipboard.writeText(query.trim());
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      // ignore clipboard errors
    }
  };

  const handleOpenGitHub = () => {
    if (!query.trim()) return;
    const url = buildGitHubWebSearchUrl(dimension, query, sort, order);
    window.open(url, '_blank', 'noopener,noreferrer');
  };

  const handleShareLink = async () => {
    if (!query.trim()) return;
    try {
      const shareUrl = buildShareSearchUrl({
        dimension,
        query: query.trim(),
        sort,
        order,
      });
      await navigator.clipboard.writeText(shareUrl);
      setSharedToast(true);
      setTimeout(() => setSharedToast(false), 1800);
    } catch {
      // ignore clipboard errors
    }
  };

  const handleOpenSaveDialog = () => {
    if (!query.trim()) return;
    setCommandTitle('');
    setSelectedFolderId('__none__');
    setSaveDialogOpen(true);
  };

  const handleSaveConfirm = (e: React.FormEvent) => {
    e.preventDefault();
    if (!commandTitle.trim()) return;
    saveCommand(
      commandTitle.trim(),
      selectedFolderId === '__none__' ? null : selectedFolderId,
    );
    setSaveDialogOpen(false);
    setSavedToast(true);
    setTimeout(() => setSavedToast(false), 1800);
  };

  const handleAiButtonClick = () => {
    if (!isAiConfigured) {
      openSettingsToAi();
      return;
    }
    setAiError(null);
    setAiBarOpen((v) => !v);
  };

  const handleAiGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedPrompt = aiPrompt.trim();
    if (!trimmedPrompt || aiLoading) return;
    if (!isAiConfigured) {
      openSettingsToAi();
      return;
    }

    setAiLoading(true);
    setAiError(null);
    try {
      const generatedQuery = await generateGitHubQueryFromNL({
        config: {
          baseUrl: aiBaseUrl,
          model: aiModel,
          apiKey: aiApiKey,
        },
        prompt: trimmedPrompt,
        dimension,
      });
      executeQuery(generatedQuery);
      setAiPrompt('');
      setAiBarOpen(false);
    } catch (err) {
      if (err instanceof AiClientError) {
        const msg =
          err.code === 'CORS_OR_NETWORK'
            ? t('settings.aiErrCors')
            : err.code === 'AUTH_FAILED'
              ? t('settings.aiErrAuth')
              : err.code === 'RATE_LIMIT'
                ? t('settings.aiErrRateLimit')
                : err.code === 'INVALID_URL'
                  ? t('settings.aiErrInvalidUrl')
                  : t('settings.aiErrGeneric');
        setAiError(msg);
      } else {
        setAiError(t('settings.aiErrGeneric'));
      }
    } finally {
      setAiLoading(false);
    }
  };

  const placeholder =
    dimension === 'repositories'
      ? t('commandBar.placeholderRepos')
      : dimension === 'issues'
        ? t('commandBar.placeholderIssues')
        : t('commandBar.placeholderUsers');

  const aiPlaceholder =
    dimension === 'repositories'
      ? t('commandBar.aiSearchPlaceholder')
      : dimension === 'issues'
        ? t('commandBar.aiSearchPlaceholderIssues')
        : t('commandBar.aiSearchPlaceholderUsers');

  return (
    <>
      <div className="space-y-2">
        {/* Main Natural-Keyword Search Bar */}
        <div className="group relative flex items-center gap-2 rounded-xl border border-border/70 bg-card/60 px-3 py-2 transition-colors focus-within:border-foreground/30 focus-within:bg-card">
          <Search className="size-4 shrink-0 text-muted-foreground/80" />

          <div className="relative flex h-7 flex-1 items-center">
            <input
              type="text"
              value={keywordInput}
              onChange={(e) => handleKeywordChange(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleRun();
                }
              }}
              placeholder={placeholder}
              autoComplete="off"
              aria-label={placeholder}
              className="h-full w-full bg-transparent text-[13.5px] text-foreground outline-none placeholder:text-muted-foreground/60"
            />
            {keywordInput.length > 0 && (
              <button
                type="button"
                onClick={handleClearKeyword}
                aria-label="Clear keyword"
                className="ml-1 rounded-md p-1 text-muted-foreground/70 transition-colors hover:bg-muted hover:text-foreground"
              >
                <X className="size-3.5" />
              </button>
            )}
          </div>

          {/* Right icon actions */}
          <div className="flex shrink-0 items-center gap-1 border-l border-border/60 pl-2">
            <Tooltip>
              <TooltipTrigger
                render={
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    onClick={handleAiButtonClick}
                    aria-expanded={aiBarOpen}
                    className={cn(
                      'text-muted-foreground hover:text-foreground',
                      aiBarOpen && 'bg-foreground/10 text-foreground',
                      isAiConfigured && !aiBarOpen && 'text-amber-500/85 hover:text-amber-500',
                    )}
                  >
                    <Sparkles className="size-3.5" />
                  </Button>
                }
              />
              <TooltipContent>
                {isAiConfigured
                  ? t('commandBar.aiSearchTooltip')
                  : t('commandBar.aiSearchSetupTooltip')}
              </TooltipContent>
            </Tooltip>

            <Tooltip>
              <TooltipTrigger
                render={
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    onClick={onToggleSyntax}
                    aria-expanded={syntaxOpen}
                    className={cn(
                      'text-muted-foreground hover:text-foreground',
                      syntaxOpen && 'bg-foreground/10 text-foreground',
                    )}
                  >
                    <Code2 className="size-3.5" />
                  </Button>
                }
              />
              <TooltipContent>{t('commandBar.toggleSyntax')}</TooltipContent>
            </Tooltip>

            <Tooltip>
              <TooltipTrigger
                render={
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    onClick={handleShareLink}
                    disabled={!query.trim()}
                    className="text-muted-foreground hover:text-foreground"
                  >
                    {sharedToast ? (
                      <Check className="size-3.5 text-emerald-500" />
                    ) : (
                      <Share2 className="size-3.5" />
                    )}
                  </Button>
                }
              />
              <TooltipContent>
                {sharedToast ? t('commandBar.sharedSuccess') : t('commandBar.shareLink')}
              </TooltipContent>
            </Tooltip>

            <Tooltip>
              <TooltipTrigger
                render={
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    onClick={handleOpenGitHub}
                    disabled={!query.trim()}
                    className="text-muted-foreground hover:text-foreground"
                  >
                    <ExternalLink className="size-3.5" />
                  </Button>
                }
              />
              <TooltipContent>{t('commandBar.openGitHub')}</TooltipContent>
            </Tooltip>

            <Tooltip>
              <TooltipTrigger
                render={
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    onClick={handleOpenSaveDialog}
                    disabled={!query.trim()}
                    className="text-muted-foreground hover:text-foreground"
                  >
                    {savedToast ? (
                      <Check className="size-3.5 text-emerald-500" />
                    ) : (
                      <BookmarkPlus className="size-3.5" />
                    )}
                  </Button>
                }
              />
              <TooltipContent>
                {savedToast ? t('commandBar.savedSuccess') : t('commandBar.saveCommand')}
              </TooltipContent>
            </Tooltip>

            <Button
              type="button"
              size="sm"
              onClick={handleRun}
              disabled={!query.trim() || isFetching}
              className="ml-1 h-7 gap-1.5 rounded-lg px-2.5 text-xs font-medium"
            >
              <span>{t('commandBar.run')}</span>
              {isFetching ? (
                <Loader2 className="size-3 animate-spin" />
              ) : (
                <CornerDownLeft className="size-3 opacity-75" />
              )}
            </Button>
          </div>
        </div>

        {/* Collapsible Natural-Language AI Search Bar */}
        {aiBarOpen && (
          <div className="space-y-1.5 rounded-xl border border-amber-500/25 bg-amber-500/[0.04] px-3 py-2">
            <form onSubmit={handleAiGenerate} className="flex items-center gap-2">
              <div className="flex shrink-0 items-center gap-1.5 border-r border-border/60 pr-2.5 text-[11px] font-medium text-amber-600 dark:text-amber-400">
                <Sparkles className="size-3.5" />
                <span>{t('commandBar.aiSearchLabel')}</span>
              </div>
              <input
                type="text"
                autoFocus
                value={aiPrompt}
                onChange={(e) => setAiPrompt(e.target.value)}
                placeholder={aiPlaceholder}
                disabled={aiLoading}
                className="h-6 flex-1 bg-transparent text-xs text-foreground outline-none placeholder:text-muted-foreground/65"
              />
              <Button
                type="submit"
                size="xs"
                disabled={!aiPrompt.trim() || aiLoading}
                className="h-6 gap-1 rounded-md px-2 text-[11px]"
              >
                {aiLoading && <Loader2 className="size-3 animate-spin" />}
                <span>
                  {aiLoading ? t('commandBar.aiSearchLoading') : t('commandBar.aiSearchSubmit')}
                </span>
              </Button>
              <button
                type="button"
                onClick={() => {
                  setAiBarOpen(false);
                  setAiError(null);
                }}
                aria-label="Close AI search"
                className="rounded p-0.5 text-muted-foreground hover:bg-muted hover:text-foreground"
              >
                <X className="size-3.5" />
              </button>
            </form>
            {aiError && (
              <p className="flex items-start gap-1.5 text-[11px] leading-relaxed text-destructive">
                <AlertCircle className="mt-0.5 size-3 shrink-0" />
                <span>{aiError}</span>
              </p>
            )}
          </div>
        )}

        {/* Collapsible Bidirectional Advanced Syntax Bar */}
        {syntaxOpen && (
          <div className="flex items-center gap-2 rounded-xl border border-border/60 bg-muted/30 px-3 py-1.5 transition-colors focus-within:border-foreground/30 focus-within:bg-card/80">
            <div className="flex shrink-0 items-center gap-1.5 border-r border-border/60 pr-2.5 text-[11px] text-muted-foreground">
              <Code2 className="size-3.5 opacity-80" />
              <span className="font-medium">{t('commandBar.syntaxLabel')}</span>
            </div>

            {/* Syntax-highlighted editable input container */}
            <div className="relative h-6 flex-1 overflow-hidden">
              <div
                ref={highlightRef}
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 flex items-center overflow-hidden whitespace-pre font-mono text-[12px] leading-6 tracking-normal"
              >
                {query.length === 0 ? (
                  <span className="font-sans text-[12px] text-muted-foreground/60">
                    {t('commandBar.syntaxPlaceholder')}
                  </span>
                ) : (
                  tokens.map((tok, idx) => {
                    if (tok.type === 'whitespace') {
                      return <span key={idx}>{tok.raw}</span>;
                    }
                    if (tok.type === 'qualifier') {
                      return (
                        <span key={idx}>
                          {tok.negated && (
                            <span className="text-rose-500 dark:text-rose-400">-</span>
                          )}
                          <span className="text-sky-600 dark:text-sky-400">{tok.key}</span>
                          <span className="text-muted-foreground/70">:</span>
                          <span className="text-amber-700 dark:text-amber-300">
                            {tok.value}
                          </span>
                        </span>
                      );
                    }
                    return (
                      <span key={idx} className="text-foreground">
                        {tok.raw}
                      </span>
                    );
                  })
                )}
              </div>

              <input
                ref={syntaxInputRef}
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onScroll={handleSyntaxScroll}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleRun();
                  }
                }}
                spellCheck={false}
                autoComplete="off"
                aria-label={t('commandBar.syntaxLabel')}
                className="relative z-10 h-full w-full bg-transparent font-mono text-[12px] leading-6 tracking-normal text-transparent caret-foreground outline-none selection:bg-foreground/15"
              />
            </div>

            <div className="flex shrink-0 items-center gap-1.5">
              <span className="hidden text-[10.5px] text-muted-foreground/70 sm:inline">
                {t('commandBar.syntaxHint')}
              </span>
              <Tooltip>
                <TooltipTrigger
                  render={
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-xs"
                      onClick={handleCopy}
                      disabled={!query.trim()}
                      className="text-muted-foreground hover:text-foreground"
                    >
                      {copied ? (
                        <Check className="size-3 text-emerald-500" />
                      ) : (
                        <Copy className="size-3" />
                      )}
                    </Button>
                  }
                />
                <TooltipContent>
                  {copied ? t('commandBar.copied') : t('commandBar.copy')}
                </TooltipContent>
              </Tooltip>
            </div>
          </div>
        )}
      </div>

      {/* Save search dialog */}
      <Dialog open={saveDialogOpen} onOpenChange={setSaveDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <form onSubmit={handleSaveConfirm} className="space-y-4">
            <DialogHeader>
              <DialogTitle>{t('commandBar.saveModalTitle')}</DialogTitle>
              <DialogDescription>{t('commandBar.saveModalDesc')}</DialogDescription>
            </DialogHeader>

            <div className="space-y-3">
              <Input
                autoFocus
                value={commandTitle}
                onChange={(e) => setCommandTitle(e.target.value)}
                placeholder={t('commandBar.saveModalPlaceholder')}
              />

              {commandFolders.length > 0 && (
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-muted-foreground">
                    {t('commandBar.saveModalFolder')}
                  </label>
                  <Select
                    value={selectedFolderId}
                    onValueChange={(val) => setSelectedFolderId(val ?? '__none__')}
                  >
                    <SelectTrigger className="h-8 w-full text-xs">
                      <SelectValue>
                        {selectedFolderId === '__none__'
                          ? t('savedView.uncategorized')
                          : commandFolders.find((f) => f.id === selectedFolderId)?.name ??
                            t('savedView.uncategorized')}
                      </SelectValue>
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="__none__">
                        {t('savedView.uncategorized')}
                      </SelectItem>
                      {commandFolders.map((folder) => (
                        <SelectItem key={folder.id} value={folder.id}>
                          {folder.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              )}

              <div className="rounded-lg border border-border/60 bg-muted/40 px-3 py-2 font-mono text-xs text-muted-foreground break-all">
                {query}
              </div>
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => setSaveDialogOpen(false)}
              >
                {t('commandBar.cancel')}
              </Button>
              <Button type="submit" size="sm" disabled={!commandTitle.trim()}>
                {t('commandBar.saveConfirm')}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
