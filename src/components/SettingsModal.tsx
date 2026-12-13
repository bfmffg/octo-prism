import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Check, ExternalLink, Eye, EyeOff, KeyRound, Moon, Sun } from 'lucide-react';
import { cn } from 'cn';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Separator } from '@/components/ui/separator';
import { formatResetCountdown } from '@/lib/date';
import { useWorkbenchStore } from '@/store/useWorkbenchStore';

export function SettingsModal() {
  const { t } = useTranslation();
  const settingsOpen = useWorkbenchStore((s) => s.settingsOpen);
  const setSettingsOpen = useWorkbenchStore((s) => s.setSettingsOpen);
  const githubToken = useWorkbenchStore((s) => s.githubToken);
  const setGithubToken = useWorkbenchStore((s) => s.setGithubToken);
  const theme = useWorkbenchStore((s) => s.theme);
  const setTheme = useWorkbenchStore((s) => s.setTheme);
  const language = useWorkbenchStore((s) => s.language);
  const setLanguage = useWorkbenchStore((s) => s.setLanguage);
  const rateLimit = useWorkbenchStore((s) => s.rateLimit);

  const [tokenInput, setTokenInput] = useState(githubToken);
  const [showToken, setShowToken] = useState(false);
  const [feedback, setFeedback] = useState<'saved' | 'cleared' | null>(null);

  useEffect(() => {
    if (settingsOpen) {
      setTokenInput(githubToken);
      setShowToken(false);
      setFeedback(null);
    }
  }, [settingsOpen, githubToken]);

  const handleSaveToken = (e: React.FormEvent) => {
    e.preventDefault();
    setGithubToken(tokenInput);
    setFeedback('saved');
    setTimeout(() => setFeedback(null), 2000);
  };

  const handleClearToken = () => {
    setTokenInput('');
    setGithubToken('');
    setFeedback('cleared');
    setTimeout(() => setFeedback(null), 2000);
  };

  const isAuthed = Boolean(githubToken.trim());

  return (
    <Dialog open={settingsOpen} onOpenChange={setSettingsOpen}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{t('settings.title')}</DialogTitle>
          <DialogDescription>{t('settings.desc')}</DialogDescription>
        </DialogHeader>

        <div className="space-y-5 pt-1">
          {/* GitHub Token Section */}
          <form onSubmit={handleSaveToken} className="space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <label className="flex items-center gap-1.5 text-xs font-medium text-foreground">
                <KeyRound className="size-3.5 text-muted-foreground" />
                {t('settings.tokenLabel')}
              </label>
              <a
                href="https://github.com/settings/personal-access-tokens/new"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-[11px] text-muted-foreground hover:text-foreground hover:underline underline-offset-4"
              >
                {t('settings.tokenCreateLink')}
                <ExternalLink className="size-2.5" />
              </a>
            </div>

            <div className="flex items-center gap-2">
              <div className="relative flex-1">
                <Input
                  type={showToken ? 'text' : 'password'}
                  value={tokenInput}
                  onChange={(e) => setTokenInput(e.target.value)}
                  placeholder={t('settings.tokenPlaceholder')}
                  className="pr-9 font-mono text-xs"
                  autoComplete="off"
                />
                <button
                  type="button"
                  onClick={() => setShowToken((v) => !v)}
                  className="absolute top-1/2 right-2.5 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                  aria-label={showToken ? 'Hide token' : 'Show token'}
                >
                  {showToken ? (
                    <EyeOff className="size-3.5" />
                  ) : (
                    <Eye className="size-3.5" />
                  )}
                </button>
              </div>
              <Button type="submit" size="sm" className="h-8 px-3 text-xs">
                {t('settings.saveToken')}
              </Button>
              {githubToken && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={handleClearToken}
                  className="h-8 px-2.5 text-xs"
                >
                  {t('settings.clearToken')}
                </Button>
              )}
            </div>

            {feedback && (
              <p className="flex items-center gap-1 text-xs text-emerald-500">
                <Check className="size-3.5" />
                {feedback === 'saved'
                  ? t('settings.tokenSaved')
                  : t('settings.tokenCleared')}
              </p>
            )}

            <p className="text-[11.5px] leading-relaxed text-muted-foreground">
              {t('settings.tokenHint')}
            </p>
          </form>

          {/* Current Rate Limit Summary */}
          <div className="flex items-center justify-between rounded-lg border border-border/60 bg-muted/30 px-3 py-2.5">
            <div className="space-y-0.5">
              <div className="text-xs font-medium text-foreground">
                {t('settings.rateLimitSection')}
              </div>
              <div className="text-[11px] text-muted-foreground">
                {isAuthed ? t('sidebar.rateLimitAuthed') : t('sidebar.rateLimitAnon')}
              </div>
            </div>
            <div className="text-right">
              <div className="font-mono text-xs font-medium text-foreground">
                {rateLimit
                  ? t('settings.rateLimitRemaining', {
                      remaining: rateLimit.remaining,
                      limit: rateLimit.limit,
                    })
                  : t('sidebar.rateLimitIdle')}
              </div>
              {rateLimit && (
                <div className="text-[11px] text-muted-foreground">
                  {formatResetCountdown(rateLimit.reset, language)}
                </div>
              )}
            </div>
          </div>

          <Separator />

          {/* Appearance & Language */}
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <label className="text-xs font-medium text-muted-foreground">
                {t('settings.appearance')}
              </label>
              <div className="grid grid-cols-2 gap-1 rounded-lg border border-border/60 bg-muted/30 p-0.5">
                <button
                  type="button"
                  onClick={() => setTheme('dark')}
                  className={cn(
                    'flex items-center justify-center gap-1.5 rounded-md py-1.5 text-xs transition-colors',
                    theme === 'dark'
                      ? 'bg-background font-medium text-foreground shadow-xs'
                      : 'text-muted-foreground hover:text-foreground',
                  )}
                >
                  <Moon className="size-3.5" />
                  {t('settings.dark')}
                </button>
                <button
                  type="button"
                  onClick={() => setTheme('light')}
                  className={cn(
                    'flex items-center justify-center gap-1.5 rounded-md py-1.5 text-xs transition-colors',
                    theme === 'light'
                      ? 'bg-background font-medium text-foreground shadow-xs'
                      : 'text-muted-foreground hover:text-foreground',
                  )}
                >
                  <Sun className="size-3.5" />
                  {t('settings.light')}
                </button>
              </div>
            </div>

            <div className="space-y-2">
              <label className="text-xs font-medium text-muted-foreground">
                {t('settings.language')}
              </label>
              <div className="grid grid-cols-2 gap-1 rounded-lg border border-border/60 bg-muted/30 p-0.5">
                <button
                  type="button"
                  onClick={() => setLanguage('zh-CN')}
                  className={cn(
                    'rounded-md py-1.5 text-xs transition-colors',
                    language === 'zh-CN'
                      ? 'bg-background font-medium text-foreground shadow-xs'
                      : 'text-muted-foreground hover:text-foreground',
                  )}
                >
                  简体中文
                </button>
                <button
                  type="button"
                  onClick={() => setLanguage('en-US')}
                  className={cn(
                    'rounded-md py-1.5 text-xs transition-colors',
                    language === 'en-US'
                      ? 'bg-background font-medium text-foreground shadow-xs'
                      : 'text-muted-foreground hover:text-foreground',
                  )}
                >
                  English
                </button>
              </div>
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
