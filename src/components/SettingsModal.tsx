import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import {
  AlertCircle,
  Check,
  ChevronDown,
  ChevronUp,
  Cloud,
  CloudDownload,
  CloudUpload,
  Download,
  ExternalLink,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  LogOut,
  Moon,
  RefreshCw,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Sun,
  Trash2,
  Upload,
} from 'lucide-react';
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
import { Switch } from '@/components/ui/switch';
import {
  AI_PROVIDER_PRESETS,
  AiClientError,
  fetchAvailableModels,
  testAiConnection,
  validateAiBaseUrl,
} from '@/lib/ai-client';
import { formatResetCountdown } from '@/lib/date';
import {
  fetchAuthenticatedUser,
  fetchSearchRateLimit,
  GitHubApiError,
} from '@/lib/github-api';
import {
  shouldRemindBackup,
  useWorkbenchStore,
  validateBackupPayload,
} from '@/store/useWorkbenchStore';

const GITHUB_TOKEN_CREATE_URL =
  'https://github.com/settings/personal-access-tokens/new?name=OctoPrism&description=Read-only+token+for+OctoPrism';
const GITHUB_TOKEN_MANAGE_URL = 'https://github.com/settings/personal-access-tokens';

type SettingsTab = 'general' | 'github' | 'ai';

function formatDateTime(timestamp: number): string {
  const d = new Date(timestamp);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function SettingsModal() {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const settingsOpen = useWorkbenchStore((s) => s.settingsOpen);
  const settingsFocusSection = useWorkbenchStore((s) => s.settingsFocusSection);
  const setSettingsOpen = useWorkbenchStore((s) => s.setSettingsOpen);

  // AI settings
  const aiBaseUrl = useWorkbenchStore((s) => s.aiBaseUrl);
  const aiModel = useWorkbenchStore((s) => s.aiModel);
  const aiRememberKey = useWorkbenchStore((s) => s.aiRememberKey);
  const aiApiKey = useWorkbenchStore((s) => s.aiApiKey);
  const setAiSettings = useWorkbenchStore((s) => s.setAiSettings);
  const clearAiApiKey = useWorkbenchStore((s) => s.clearAiApiKey);

  // GitHub auth & rate limit
  const githubToken = useWorkbenchStore((s) => s.githubToken);
  const githubUser = useWorkbenchStore((s) => s.githubUser);
  const tokenInvalid = useWorkbenchStore((s) => s.tokenInvalid);
  const setGithubAuth = useWorkbenchStore((s) => s.setGithubAuth);
  const clearGithubAuth = useWorkbenchStore((s) => s.clearGithubAuth);
  const setRateLimit = useWorkbenchStore((s) => s.setRateLimit);
  const rateLimit = useWorkbenchStore((s) => s.rateLimit);

  // Appearance, language & backups
  const theme = useWorkbenchStore((s) => s.theme);
  const setTheme = useWorkbenchStore((s) => s.setTheme);
  const language = useWorkbenchStore((s) => s.language);
  const setLanguage = useWorkbenchStore((s) => s.setLanguage);
  const exportBackupData = useWorkbenchStore((s) => s.exportBackupData);
  const importBackupData = useWorkbenchStore((s) => s.importBackupData);
  const markBackupExported = useWorkbenchStore((s) => s.markBackupExported);
  const lastBackupAt = useWorkbenchStore((s) => s.lastBackupAt);
  const savedCommandsCount = useWorkbenchStore((s) => s.savedCommands.length);
  const bookmarksCount = useWorkbenchStore((s) => s.bookmarks.length);
  const hiddenPresetsCount = useWorkbenchStore((s) => s.hiddenPresetIds.length);
  const presetOverridesCount = useWorkbenchStore(
    (s) => Object.keys(s.presetOverrides).length,
  );

  // Cloud Sync state
  const syncGistId = useWorkbenchStore((s) => s.syncGistId);
  const autoSyncEnabled = useWorkbenchStore((s) => s.autoSyncEnabled);
  const lastSyncedAt = useWorkbenchStore((s) => s.lastSyncedAt);
  const syncStatus = useWorkbenchStore((s) => s.syncStatus);
  const syncError = useWorkbenchStore((s) => s.syncError);
  const cloudBackupDetected = useWorkbenchStore((s) => s.cloudBackupDetected);
  const setAutoSyncEnabled = useWorkbenchStore((s) => s.setAutoSyncEnabled);
  const discoverCloudSyncGist = useWorkbenchStore((s) => s.discoverCloudSyncGist);
  const pushToCloudSync = useWorkbenchStore((s) => s.pushToCloudSync);
  const pullFromCloudSync = useWorkbenchStore((s) => s.pullFromCloudSync);
  const clearSyncFeedback = useWorkbenchStore((s) => s.clearSyncFeedback);

  const remindBackup = shouldRemindBackup(
    savedCommandsCount,
    bookmarksCount,
    lastBackupAt,
  );
  const lastBackupDateStr = lastBackupAt
    ? new Date(lastBackupAt).toISOString().slice(0, 10)
    : null;
  const hasLocalData =
    savedCommandsCount > 0 ||
    bookmarksCount > 0 ||
    hiddenPresetsCount > 0 ||
    presetOverridesCount > 0;

  const [activeTab, setActiveTab] = useState<SettingsTab>('general');

  // GitHub form state
  const [tokenInput, setTokenInput] = useState(githubToken);
  const [showToken, setShowToken] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [guideOpen, setGuideOpen] = useState(false);
  const [confirmRestore, setConfirmRestore] = useState(false);
  const [syncSuccessMsg, setSyncSuccessMsg] = useState<string | null>(null);
  const [tokenFeedback, setTokenFeedback] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);
  const [dataFeedback, setDataFeedback] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);

  // BYOK AI form state
  const [aiBaseUrlInput, setAiBaseUrlInput] = useState(aiBaseUrl);
  const [aiModelInput, setAiModelInput] = useState(aiModel);
  const [aiKeyInput, setAiKeyInput] = useState(aiApiKey);
  const [aiRememberInput, setAiRememberInput] = useState(aiRememberKey);
  const [showAiKey, setShowAiKey] = useState(false);
  const [aiTesting, setAiTesting] = useState(false);
  const [aiFeedback, setAiFeedback] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);

  // Dynamic model combobox state
  const [fetchedModels, setFetchedModels] = useState<string[]>([]);
  const [fetchingModels, setFetchingModels] = useState(false);
  const [modelsHint, setModelsHint] = useState<{
    type: 'info' | 'warning';
    message: string;
  } | null>(null);
  const [modelDropdownOpen, setModelDropdownOpen] = useState(false);
  const [dropdownStyle, setDropdownStyle] = useState<{
    left: number;
    width: number;
    top?: number;
    bottom?: number;
  } | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const comboboxRef = useRef<HTMLDivElement>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const scrollAreaRef = useRef<HTMLDivElement>(null);

  const updateDropdownPosition = useCallback(() => {
    const anchor = comboboxRef.current;
    if (!anchor) return;
    const rect = anchor.getBoundingClientRect();
    const spaceBelow = window.innerHeight - rect.bottom;
    const spaceAbove = rect.top;
    const openUpward = spaceBelow < 220 && spaceAbove > spaceBelow;

    setDropdownStyle({
      left: rect.left,
      width: rect.width,
      ...(openUpward
        ? { bottom: window.innerHeight - rect.top + 4 }
        : { top: rect.bottom + 4 }),
    });
  }, []);

  // Sync form state & active tab whenever modal opens
  useEffect(() => {
    if (settingsOpen) {
      const state = useWorkbenchStore.getState();
      setActiveTab(state.settingsFocusSection);

      setTokenInput(state.tokenInvalid ? '' : state.githubToken);
      setShowToken(false);
      setVerifying(false);
      setGuideOpen(false);
      setConfirmRestore(false);
      setSyncSuccessMsg(null);
      setTokenFeedback(null);
      setDataFeedback(null);

      setAiBaseUrlInput(state.aiBaseUrl);
      setAiModelInput(state.aiModel);
      setAiKeyInput(state.aiApiKey);
      setAiRememberInput(state.aiRememberKey);
      setShowAiKey(false);
      setAiTesting(false);
      setAiFeedback(null);

      setFetchedModels([]);
      setFetchingModels(false);
      setModelsHint(null);
      setModelDropdownOpen(false);
    }
  }, [settingsOpen, settingsFocusSection]);

  // Position & close Portal model combobox dropdown on scroll/resize/outside click
  useEffect(() => {
    if (!modelDropdownOpen) return;
    updateDropdownPosition();

    const handleClickOutside = (e: MouseEvent) => {
      const target = e.target as Node;
      if (
        comboboxRef.current &&
        !comboboxRef.current.contains(target) &&
        (!dropdownRef.current || !dropdownRef.current.contains(target))
      ) {
        setModelDropdownOpen(false);
      }
    };

    const scrollEl = scrollAreaRef.current;
    document.addEventListener('mousedown', handleClickOutside);
    window.addEventListener('resize', updateDropdownPosition);
    scrollEl?.addEventListener('scroll', updateDropdownPosition, { passive: true });

    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      window.removeEventListener('resize', updateDropdownPosition);
      scrollEl?.removeEventListener('scroll', updateDropdownPosition);
    };
  }, [modelDropdownOpen, updateDropdownPosition]);

  const filteredModels = useMemo(() => {
    const keyword = aiModelInput.trim().toLowerCase();
    if (!keyword) return fetchedModels;
    return fetchedModels.filter((id) => id.toLowerCase().includes(keyword));
  }, [fetchedModels, aiModelInput]);

  const visibleModels = filteredModels.slice(0, 80);

  const refreshQuotaAndQueries = async (nextToken: string) => {
    try {
      const info = await fetchSearchRateLimit(nextToken);
      if (info) {
        setRateLimit(info);
      }
    } catch {
      // ignore secondary rate-limit fetch errors
    }
    void queryClient.invalidateQueries({ queryKey: ['github-search'] });
  };

  const handleSaveToken = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = tokenInput.trim();
    if (!cleaned || verifying) return;

    setTokenInput(cleaned);
    setVerifying(true);
    setTokenFeedback(null);

    try {
      const user = await fetchAuthenticatedUser(cleaned);
      setGithubAuth(cleaned, user);
      setTokenFeedback({ type: 'success', message: t('settings.tokenSaved') });
      await refreshQuotaAndQueries(cleaned);
      void discoverCloudSyncGist();
    } catch (err) {
      const isAuthErr = err instanceof GitHubApiError && err.status === 401;
      setTokenFeedback({
        type: 'error',
        message: isAuthErr
          ? t('settings.tokenVerifyInvalid')
          : t('settings.tokenVerifyError'),
      });
    } finally {
      setVerifying(false);
    }
  };

  const handleDisconnect = async () => {
    setTokenInput('');
    setConfirmRestore(false);
    setSyncSuccessMsg(null);
    clearGithubAuth();
    setTokenFeedback({ type: 'success', message: t('settings.tokenCleared') });
    await refreshQuotaAndQueries('');
  };

  const handleCloudUpload = async () => {
    setConfirmRestore(false);
    setSyncSuccessMsg(null);
    const ok = await pushToCloudSync();
    if (ok) {
      setSyncSuccessMsg(t('settings.cloudSyncPushSuccess'));
    }
  };

  const handleCloudRestoreClick = () => {
    setSyncSuccessMsg(null);
    clearSyncFeedback();
    if (hasLocalData) {
      setConfirmRestore(true);
    } else {
      void executeCloudRestore();
    }
  };

  const executeCloudRestore = async () => {
    setConfirmRestore(false);
    setSyncSuccessMsg(null);
    const ok = await pullFromCloudSync();
    if (ok) {
      setSyncSuccessMsg(t('settings.cloudSyncPullSuccess'));
    }
  };

  const handleExport = () => {
    const payload = exportBackupData();
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    const dateStamp = new Date().toISOString().slice(0, 10);
    a.href = url;
    a.download = `octoprism-backup-${dateStamp}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    markBackupExported();
    setDataFeedback({ type: 'success', message: t('settings.exportSuccess') });
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    try {
      const text = await file.text();
      const parsed: unknown = JSON.parse(text);
      const validated = validateBackupPayload(parsed);
      if (!validated) {
        setDataFeedback({
          type: 'error',
          message: t('settings.importErrorInvalid'),
        });
        return;
      }
      const summary = importBackupData(validated);
      const totalAdded =
        summary.commandsAdded + summary.bookmarksAdded + summary.foldersAdded;
      setDataFeedback({
        type: 'success',
        message:
          totalAdded > 0
            ? t('settings.importSuccess', {
                commands: summary.commandsAdded,
                bookmarks: summary.bookmarksAdded,
                folders: summary.foldersAdded,
              })
            : t('settings.importNoNew'),
      });
    } catch {
      setDataFeedback({
        type: 'error',
        message: t('settings.importErrorInvalid'),
      });
    }
  };

  const handleFetchModels = async () => {
    setModelsHint(null);
    setAiFeedback(null);
    const trimmedUrl = aiBaseUrlInput.trim();
    if (!trimmedUrl) {
      setModelsHint({ type: 'warning', message: t('settings.aiErrInvalidUrl') });
      return;
    }

    try {
      validateAiBaseUrl(trimmedUrl);
    } catch {
      setModelsHint({ type: 'warning', message: t('settings.aiErrInvalidUrl') });
      return;
    }

    setFetchingModels(true);
    try {
      const models = await fetchAvailableModels({
        baseUrl: trimmedUrl,
        apiKey: aiKeyInput.trim(),
      });
      setFetchedModels(models);
      setModelDropdownOpen(true);
      setModelsHint({
        type: 'info',
        message: t('settings.aiModelsFetchedCount', { count: models.length }),
      });
    } catch (err) {
      setFetchedModels([]);
      setModelDropdownOpen(false);
      if (err instanceof AiClientError && err.code === 'INVALID_URL') {
        setModelsHint({ type: 'warning', message: t('settings.aiErrInvalidUrl') });
      } else {
        setModelsHint({ type: 'warning', message: t('settings.aiModelsFetchFallback') });
      }
    } finally {
      setFetchingModels(false);
    }
  };

  const handleSaveAiConfig = (e: React.FormEvent) => {
    e.preventDefault();
    setAiFeedback(null);
    setModelDropdownOpen(false);
    const trimmedUrl = aiBaseUrlInput.trim();
    if (trimmedUrl) {
      try {
        validateAiBaseUrl(trimmedUrl);
      } catch {
        setAiFeedback({ type: 'error', message: t('settings.aiErrInvalidUrl') });
        return;
      }
    }
    setAiSettings({
      baseUrl: trimmedUrl,
      model: aiModelInput.trim(),
      apiKey: aiKeyInput.trim(),
      rememberKey: aiRememberInput,
    });
    setAiFeedback({ type: 'success', message: t('settings.aiSavedSuccess') });
  };

  const handleTestAiConnection = async () => {
    setAiFeedback(null);
    setModelDropdownOpen(false);
    const trimmedUrl = aiBaseUrlInput.trim();
    const trimmedModel = aiModelInput.trim();
    const trimmedKey = aiKeyInput.trim();

    if (!trimmedUrl || !trimmedModel || !trimmedKey) {
      setAiFeedback({ type: 'error', message: t('settings.aiErrInvalidConfig') });
      return;
    }

    try {
      validateAiBaseUrl(trimmedUrl);
    } catch {
      setAiFeedback({ type: 'error', message: t('settings.aiErrInvalidUrl') });
      return;
    }

    setAiTesting(true);
    try {
      await testAiConnection({
        baseUrl: trimmedUrl,
        model: trimmedModel,
        apiKey: trimmedKey,
      });
      setAiSettings({
        baseUrl: trimmedUrl,
        model: trimmedModel,
        apiKey: trimmedKey,
        rememberKey: aiRememberInput,
      });
      setAiFeedback({ type: 'success', message: t('settings.aiTestSuccess') });
    } catch (err) {
      if (err instanceof AiClientError) {
        const msg =
          err.code === 'INVALID_URL'
            ? t('settings.aiErrInvalidUrl')
            : err.code === 'CORS_OR_NETWORK'
              ? t('settings.aiErrCors')
              : err.code === 'AUTH_FAILED'
                ? t('settings.aiErrAuth')
                : err.code === 'RATE_LIMIT'
                  ? t('settings.aiErrRateLimit')
                  : t('settings.aiErrGeneric');
        setAiFeedback({ type: 'error', message: msg });
      } else {
        setAiFeedback({ type: 'error', message: t('settings.aiErrGeneric') });
      }
    } finally {
      setAiTesting(false);
    }
  };

  const handleClearAiKey = () => {
    clearAiApiKey();
    setAiKeyInput('');
    setAiRememberInput(false);
    setAiFeedback({ type: 'success', message: t('settings.aiKeyCleared') });
  };

  const isAiConfigured = Boolean(
    aiBaseUrl.trim() && aiModel.trim() && aiApiKey.trim(),
  );
  const isAuthed = Boolean(githubToken.trim());
  const isConnectedProfile = isAuthed && Boolean(githubUser);
  const isSyncing = syncStatus === 'syncing';

  const syncErrorMessage =
    syncError === 'GIST_PERMISSION_DENIED'
      ? t('settings.cloudSyncErrPermission')
      : syncError === 'GIST_AUTH_FAILED'
        ? t('settings.cloudSyncErrAuth')
        : syncError === 'GIST_NOT_FOUND'
          ? t('settings.cloudSyncErrNotFound')
          : syncError === 'GIST_INVALID_DATA'
            ? t('settings.cloudSyncErrInvalid')
            : syncError
              ? t('settings.cloudSyncErrGeneric')
              : null;

  return (
    <Dialog open={settingsOpen} onOpenChange={setSettingsOpen}>
      <DialogContent className="flex h-[600px] max-h-[85vh] flex-col gap-4 overflow-hidden sm:max-w-lg">
        <DialogHeader className="shrink-0">
          <DialogTitle>{t('settings.title')}</DialogTitle>
          <DialogDescription>{t('settings.desc')}</DialogDescription>
        </DialogHeader>

        {/* Top Segmented Tab Navigation */}
        <div
          role="tablist"
          aria-label={t('settings.title')}
          className="grid shrink-0 grid-cols-3 gap-1 rounded-lg border border-border/60 bg-muted/35 p-1"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'general'}
            onClick={() => setActiveTab('general')}
            className={cn(
              'inline-flex items-center justify-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs transition-colors',
              activeTab === 'general'
                ? 'bg-background font-medium text-foreground shadow-xs'
                : 'text-muted-foreground hover:text-foreground',
            )}
          >
            <SlidersHorizontal className="size-3.5 opacity-80" />
            <span className="truncate">{t('settings.tabGeneral')}</span>
            {remindBackup && (
              <span className="size-1.5 shrink-0 rounded-full bg-amber-500" />
            )}
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'github'}
            onClick={() => setActiveTab('github')}
            className={cn(
              'inline-flex items-center justify-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs transition-colors',
              activeTab === 'github'
                ? 'bg-background font-medium text-foreground shadow-xs'
                : 'text-muted-foreground hover:text-foreground',
            )}
          >
            <Cloud className="size-3.5 opacity-80" />
            <span className="truncate">{t('settings.tabGitHub')}</span>
            {tokenInvalid ? (
              <span className="size-1.5 shrink-0 rounded-full bg-rose-500" />
            ) : (
              isConnectedProfile && (
                <span className="size-1.5 shrink-0 rounded-full bg-emerald-500" />
              )
            )}
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'ai'}
            onClick={() => setActiveTab('ai')}
            className={cn(
              'inline-flex items-center justify-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs transition-colors',
              activeTab === 'ai'
                ? 'bg-background font-medium text-foreground shadow-xs'
                : 'text-muted-foreground hover:text-foreground',
            )}
          >
            <Sparkles className="size-3.5 opacity-80" />
            <span className="truncate">{t('settings.tabAi')}</span>
            {isAiConfigured && (
              <span className="size-1.5 shrink-0 rounded-full bg-emerald-500" />
            )}
          </button>
        </div>

        {/* Scrollable Tab Content Area */}
        <div
          ref={scrollAreaRef}
          className="settings-scroll min-h-0 flex-1 overflow-y-auto pr-1"
        >
          {/* TAB 1: GENERAL (Appearance, Language, Local Backup) */}
          {activeTab === 'general' && (
            <div className="space-y-5">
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
                      中文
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

              <Separator />

              {/* Local Data Backup & Migration */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-medium text-foreground">
                    {t('settings.dataSection')}
                  </span>
                  <div className="flex items-center gap-1.5">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={handleExport}
                      className="h-7 gap-1.5 rounded-lg border-border/60 px-2.5 text-xs"
                    >
                      <Download className="size-3" />
                      {t('settings.exportJson')}
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => fileInputRef.current?.click()}
                      className="h-7 gap-1.5 rounded-lg border-border/60 px-2.5 text-xs"
                    >
                      <Upload className="size-3" />
                      {t('settings.importJson')}
                    </Button>
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept=".json,application/json"
                      onChange={handleImportFile}
                      className="hidden"
                    />
                  </div>
                </div>

                <p className="text-[11.5px] leading-relaxed text-muted-foreground">
                  {t('settings.dataHint')}
                </p>

                {(remindBackup || lastBackupDateStr) && (
                  <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-[11px]">
                    {remindBackup ? (
                      <span className="inline-flex items-center gap-1.5 text-amber-600 dark:text-amber-400">
                        <span className="size-1.5 shrink-0 rounded-full bg-amber-500" />
                        {t('settings.backupReminderHint')}
                      </span>
                    ) : (
                      <span />
                    )}
                    {lastBackupDateStr && (
                      <span className="font-mono text-muted-foreground/80">
                        {t('settings.lastBackupDate', { date: lastBackupDateStr })}
                      </span>
                    )}
                  </div>
                )}

                {dataFeedback && (
                  <p
                    className={cn(
                      'flex items-center gap-1.5 text-xs',
                      dataFeedback.type === 'success'
                        ? 'text-emerald-500'
                        : 'text-destructive',
                    )}
                  >
                    {dataFeedback.type === 'success' ? (
                      <Check className="size-3.5 shrink-0" />
                    ) : (
                      <AlertCircle className="size-3.5 shrink-0" />
                    )}
                    <span>{dataFeedback.message}</span>
                  </p>
                )}
              </div>
            </div>
          )}

          {/* TAB 2: GITHUB & SYNC (Token, Rate Limit, Private Gist Cloud Sync) */}
          {activeTab === 'github' && (
            <div className="space-y-5">
              {/* GitHub Token / Connected Account Section */}
              <div className="space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="flex items-center gap-1.5 text-xs font-medium text-foreground">
                    <KeyRound className="size-3.5 text-muted-foreground" />
                    {t('settings.tokenLabel')}
                  </label>
                  {(!isConnectedProfile || tokenInvalid) && (
                    <div className="flex items-center gap-2.5 text-[11px]">
                      <a
                        href={GITHUB_TOKEN_CREATE_URL}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-muted-foreground hover:text-foreground hover:underline underline-offset-4"
                      >
                        {t('settings.tokenCreateLink')}
                        <ExternalLink className="size-2.5" />
                      </a>
                      <span className="text-border">·</span>
                      <a
                        href={GITHUB_TOKEN_MANAGE_URL}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-muted-foreground hover:text-foreground hover:underline underline-offset-4"
                      >
                        {t('settings.tokenManageLink')}
                        <ExternalLink className="size-2.5" />
                      </a>
                    </div>
                  )}
                </div>

                {isConnectedProfile && githubUser && (
                  <div
                    className={cn(
                      'space-y-2 rounded-lg border px-3 py-2.5',
                      tokenInvalid
                        ? 'border-destructive/40 bg-destructive/5'
                        : 'border-border/70 bg-muted/30',
                    )}
                  >
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex min-w-0 items-center gap-2.5">
                        <div className="relative shrink-0">
                          <img
                            src={githubUser.avatar_url}
                            alt={githubUser.login}
                            className={cn(
                              'size-8 rounded-full border border-border/60',
                              tokenInvalid && 'opacity-70 grayscale',
                            )}
                          />
                          <span
                            className={cn(
                              'absolute -right-0.5 -bottom-0.5 size-2.5 rounded-full border-2 border-popover',
                              tokenInvalid ? 'bg-rose-500' : 'bg-emerald-500',
                            )}
                          />
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <a
                              href={githubUser.html_url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="truncate text-xs font-medium text-foreground hover:underline underline-offset-4"
                            >
                              {githubUser.name || `@${githubUser.login}`}
                            </a>
                            {tokenInvalid ? (
                              <span className="inline-flex items-center gap-1 rounded-full border border-destructive/30 bg-destructive/10 px-1.5 py-0.5 text-[10px] font-medium text-destructive">
                                <AlertCircle className="size-2.5" />
                                {t('settings.tokenExpiredBadge')}
                              </span>
                            ) : (
                              <span className="rounded-full border border-emerald-500/25 bg-emerald-500/10 px-1.5 py-0.5 text-[10px] font-medium text-emerald-600 dark:text-emerald-400">
                                {t('settings.connectedBadge')}
                              </span>
                            )}
                          </div>
                          <p className="truncate font-mono text-[11px] text-muted-foreground">
                            @{githubUser.login}
                          </p>
                        </div>
                      </div>

                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={handleDisconnect}
                        className="h-7 shrink-0 gap-1.5 rounded-lg border-border/60 px-2.5 text-xs text-muted-foreground hover:text-destructive"
                      >
                        <LogOut className="size-3" />
                        {t('settings.disconnectToken')}
                      </Button>
                    </div>

                    {tokenInvalid && (
                      <p className="flex items-start gap-1.5 text-[11px] leading-relaxed text-destructive">
                        <AlertCircle className="mt-0.5 size-3.5 shrink-0" />
                        <span>{t('settings.tokenExpiredHint')}</span>
                      </p>
                    )}
                  </div>
                )}

                {(!isConnectedProfile || tokenInvalid) && (
                  <form onSubmit={handleSaveToken} className="space-y-2.5">
                    <div className="flex items-center gap-2">
                      <div className="relative flex-1">
                        <Input
                          type={showToken ? 'text' : 'password'}
                          value={tokenInput}
                          onChange={(e) => setTokenInput(e.target.value)}
                          placeholder={t('settings.tokenPlaceholder')}
                          className="pr-9 font-mono text-xs"
                          autoComplete="off"
                          disabled={verifying}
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
                      <Button
                        type="submit"
                        size="sm"
                        disabled={!tokenInput.trim() || verifying}
                        className="h-8 gap-1.5 px-3 text-xs"
                      >
                        {verifying && <Loader2 className="size-3 animate-spin" />}
                        {verifying ? t('settings.tokenVerifying') : t('settings.saveToken')}
                      </Button>
                      {isAuthed && !isConnectedProfile && (
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={handleDisconnect}
                          disabled={verifying}
                          className="h-8 px-2.5 text-xs"
                        >
                          {t('settings.clearToken')}
                        </Button>
                      )}
                    </div>

                    {/* Lightweight collapsible 3-step guide */}
                    <div className="rounded-lg border border-border/60 bg-muted/25 px-3 py-2">
                      <button
                        type="button"
                        onClick={() => setGuideOpen((v) => !v)}
                        className="flex w-full items-center justify-between text-[11.5px] font-medium text-muted-foreground hover:text-foreground"
                      >
                        <span>{t('settings.tokenGuideTitle')}</span>
                        {guideOpen ? (
                          <ChevronUp className="size-3 opacity-70" />
                        ) : (
                          <ChevronDown className="size-3 opacity-70" />
                        )}
                      </button>
                      {guideOpen && (
                        <div className="mt-1.5 space-y-1.5 text-[11px] leading-relaxed text-muted-foreground">
                          <ol className="space-y-1">
                            <li>1. {t('settings.tokenGuideStep1')}</li>
                            <li>2. {t('settings.tokenGuideStep2')}</li>
                            <li>3. {t('settings.tokenGuideStep3')}</li>
                          </ol>
                          <p className="border-t border-border/50 pt-1.5 text-[10.5px] text-muted-foreground/85">
                            {t('settings.tokenRegenerateNote')}
                          </p>
                        </div>
                      )}
                    </div>
                  </form>
                )}

                {tokenFeedback && (
                  <p
                    className={cn(
                      'flex items-center gap-1.5 text-xs',
                      tokenFeedback.type === 'error'
                        ? 'text-destructive'
                        : 'text-emerald-500',
                    )}
                  >
                    {tokenFeedback.type === 'error' ? (
                      <AlertCircle className="size-3.5 shrink-0" />
                    ) : (
                      <Check className="size-3.5 shrink-0" />
                    )}
                    <span>{tokenFeedback.message}</span>
                  </p>
                )}

                <p className="text-[11.5px] leading-relaxed text-muted-foreground">
                  {t('settings.tokenHint')}
                </p>
              </div>

              {/* Current Rate Limit Summary */}
              <div className="flex items-center justify-between rounded-lg border border-border/60 bg-muted/30 px-3 py-2.5">
                <div className="space-y-0.5">
                  <div className="text-xs font-medium text-foreground">
                    {t('settings.rateLimitSection')}
                  </div>
                  <div
                    className={cn(
                      'text-[11px]',
                      tokenInvalid ? 'text-destructive' : 'text-muted-foreground',
                    )}
                  >
                    {tokenInvalid
                      ? t('sidebar.rateLimitExpired')
                      : isAuthed
                        ? t('sidebar.rateLimitAuthed')
                        : t('sidebar.rateLimitAnon')}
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

              {/* Cloud Sync Section (Private GitHub Gist) */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="flex items-center gap-1.5 text-xs font-medium text-foreground">
                    <Cloud className="size-3.5 text-muted-foreground" />
                    {t('settings.cloudSyncSection')}
                  </span>

                  {isAuthed && (
                    <div className="flex items-center gap-2.5">
                      {syncGistId && (
                        <a
                          href={`https://gist.github.com/${syncGistId}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          title={t('settings.cloudSyncViewGist')}
                          className="inline-flex items-center gap-1 text-[11px] text-muted-foreground hover:text-foreground hover:underline underline-offset-4"
                        >
                          <ExternalLink className="size-3" />
                        </a>
                      )}
                      <label className="flex cursor-pointer items-center gap-1.5 text-[11.5px] text-muted-foreground">
                        <span>{t('settings.cloudSyncAutoLabel')}</span>
                        <Switch
                          checked={autoSyncEnabled}
                          onCheckedChange={setAutoSyncEnabled}
                          disabled={isSyncing}
                        />
                      </label>
                    </div>
                  )}
                </div>

                {!isAuthed ? (
                  <p className="text-[11.5px] leading-relaxed text-muted-foreground">
                    {t('settings.cloudSyncDisconnectedHint')}
                  </p>
                ) : (
                  <div className="space-y-2.5">
                    <p className="text-[11.5px] leading-relaxed text-muted-foreground">
                      {t('settings.cloudSyncAutoHint')}
                    </p>

                    {cloudBackupDetected && !lastSyncedAt && (
                      <div className="flex items-center gap-1.5 rounded-lg border border-amber-500/30 bg-amber-500/10 px-2.5 py-2 text-[11.5px] text-amber-600 dark:text-amber-400">
                        <CloudDownload className="size-3.5 shrink-0" />
                        <span>{t('settings.cloudSyncDetected')}</span>
                      </div>
                    )}

                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5">
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={handleCloudUpload}
                          disabled={isSyncing}
                          className="h-7 gap-1.5 rounded-lg border-border/60 px-2.5 text-xs"
                        >
                          {isSyncing ? (
                            <Loader2 className="size-3 animate-spin" />
                          ) : (
                            <CloudUpload className="size-3" />
                          )}
                          {isSyncing
                            ? t('settings.cloudSyncSyncing')
                            : t('settings.cloudSyncUpload')}
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={handleCloudRestoreClick}
                          disabled={isSyncing}
                          className="h-7 gap-1.5 rounded-lg border-border/60 px-2.5 text-xs"
                        >
                          <CloudDownload className="size-3" />
                          {t('settings.cloudSyncRestore')}
                        </Button>
                      </div>

                      {lastSyncedAt && (
                        <span className="font-mono text-[11px] text-muted-foreground/80">
                          {t('settings.cloudSyncLastSynced', {
                            time: formatDateTime(lastSyncedAt),
                          })}
                        </span>
                      )}
                    </div>

                    {confirmRestore && (
                      <div className="space-y-2 rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2.5 text-xs">
                        <p className="leading-relaxed text-foreground">
                          {t('settings.cloudSyncConfirmRestore')}
                        </p>
                        <div className="flex items-center justify-end gap-1.5">
                          <Button
                            type="button"
                            variant="ghost"
                            size="xs"
                            onClick={() => setConfirmRestore(false)}
                          >
                            {t('commandBar.cancel')}
                          </Button>
                          <Button
                            type="button"
                            size="xs"
                            onClick={executeCloudRestore}
                          >
                            {t('settings.cloudSyncConfirmRestoreBtn')}
                          </Button>
                        </div>
                      </div>
                    )}

                    {syncSuccessMsg && !syncErrorMessage && (
                      <p className="flex items-center gap-1.5 text-xs text-emerald-500">
                        <Check className="size-3.5 shrink-0" />
                        <span>{syncSuccessMsg}</span>
                      </p>
                    )}

                    {syncErrorMessage && (
                      <div
                        className={cn(
                          'space-y-1.5 rounded-lg border px-2.5 py-2 text-[11.5px] leading-relaxed',
                          syncError === 'GIST_PERMISSION_DENIED'
                            ? 'border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300'
                            : 'border-destructive/30 bg-destructive/10 text-destructive',
                        )}
                      >
                        <div className="flex items-start gap-1.5">
                          <AlertCircle className="mt-0.5 size-3.5 shrink-0" />
                          <span>{syncErrorMessage}</span>
                        </div>
                        {syncError === 'GIST_PERMISSION_DENIED' && (
                          <a
                            href={GITHUB_TOKEN_MANAGE_URL}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 font-medium underline underline-offset-4 hover:opacity-80"
                          >
                            {t('settings.cloudSyncErrPermissionLink')}
                            <ExternalLink className="size-2.5" />
                          </a>
                        )}
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB 3: AI ASSISTANT (BYOK — strictly isolated from Gist sync & backups) */}
          {activeTab === 'ai' && (
            <div className="space-y-3.5">
              <div className="flex items-center justify-between gap-2">
                <span className="flex items-center gap-1.5 text-xs font-medium text-foreground">
                  <Sparkles className="size-3.5 text-muted-foreground" />
                  {t('settings.aiSection')}
                </span>
                {isAiConfigured && (
                  <span className="rounded-full border border-emerald-500/25 bg-emerald-500/10 px-1.5 py-0.5 text-[10px] font-medium text-emerald-600 dark:text-emerald-400">
                    {t('settings.aiConfiguredBadge')}
                  </span>
                )}
              </div>

              {/* Streamlined Quick Provider Presets (1 Domestic + 1 International) */}
              <div className="space-y-1.5">
                <div className="text-[11px] text-muted-foreground">
                  {t('settings.aiPresetsLabel')}
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {AI_PROVIDER_PRESETS.map((preset) => {
                    const isSelected = aiBaseUrlInput.trim() === preset.baseUrl;
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => {
                          setAiBaseUrlInput(preset.baseUrl);
                          setAiModelInput(preset.defaultModel);
                          setFetchedModels([]);
                          setModelsHint(null);
                          setModelDropdownOpen(false);
                          setAiFeedback(null);
                        }}
                        className={cn(
                          'inline-flex h-7 items-center rounded-md border px-2.5 text-xs transition-colors',
                          isSelected
                            ? 'border-foreground/40 bg-foreground/10 font-medium text-foreground'
                            : 'border-border/70 bg-background/70 text-muted-foreground hover:border-foreground/30 hover:text-foreground',
                        )}
                      >
                        {t(preset.labelKey)}
                      </button>
                    );
                  })}
                </div>
              </div>

              <form onSubmit={handleSaveAiConfig} className="space-y-3">
                {/* Base URL */}
                <div className="space-y-1">
                  <label className="text-[11px] font-medium text-muted-foreground">
                    {t('settings.aiBaseUrlLabel')}
                  </label>
                  <Input
                    type="url"
                    value={aiBaseUrlInput}
                    onChange={(e) => {
                      setAiBaseUrlInput(e.target.value);
                      setFetchedModels([]);
                      setModelsHint(null);
                    }}
                    placeholder={t('settings.aiBaseUrlPlaceholder')}
                    className="h-8 font-mono text-xs"
                    autoComplete="off"
                    disabled={aiTesting}
                  />
                </div>

                {/* API Key */}
                <div className="space-y-1">
                  <label className="text-[11px] font-medium text-muted-foreground">
                    {t('settings.aiApiKeyLabel')}
                  </label>
                  <div className="relative">
                    <Input
                      type={showAiKey ? 'text' : 'password'}
                      value={aiKeyInput}
                      onChange={(e) => setAiKeyInput(e.target.value)}
                      placeholder={t('settings.aiApiKeyPlaceholder')}
                      className="h-8 pr-9 font-mono text-xs"
                      autoComplete="off"
                      disabled={aiTesting}
                    />
                    <button
                      type="button"
                      onClick={() => setShowAiKey((v) => !v)}
                      className="absolute top-1/2 right-2.5 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                      aria-label={showAiKey ? 'Hide API key' : 'Show API key'}
                    >
                      {showAiKey ? (
                        <EyeOff className="size-3.5" />
                      ) : (
                        <Eye className="size-3.5" />
                      )}
                    </button>
                  </div>
                </div>

                {/* Model Name Searchable Combobox + Fetch Models Button */}
                <div className="space-y-1.5">
                  <label className="text-[11px] font-medium text-muted-foreground">
                    {t('settings.aiModelLabel')}
                  </label>
                  <div ref={comboboxRef} className="relative">
                    <div className="flex items-center gap-1.5">
                      <div className="relative flex-1">
                        <Input
                          type="text"
                          value={aiModelInput}
                          onFocus={() => {
                            if (fetchedModels.length > 0) {
                              setModelDropdownOpen(true);
                            }
                          }}
                          onChange={(e) => {
                            setAiModelInput(e.target.value);
                            if (fetchedModels.length > 0) {
                              setModelDropdownOpen(true);
                            }
                          }}
                          onKeyDown={(e) => {
                            if (e.key === 'Escape') {
                              setModelDropdownOpen(false);
                            }
                          }}
                          placeholder={t('settings.aiModelPlaceholder')}
                          className={cn(
                            'h-8 font-mono text-xs',
                            fetchedModels.length > 0 && 'pr-8',
                          )}
                          autoComplete="off"
                          disabled={aiTesting}
                        />
                        {fetchedModels.length > 0 && (
                          <button
                            type="button"
                            onClick={() => setModelDropdownOpen((v) => !v)}
                            aria-label="Toggle model list"
                            className="absolute top-1/2 right-2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                          >
                            {modelDropdownOpen ? (
                              <ChevronUp className="size-3.5" />
                            ) : (
                              <ChevronDown className="size-3.5" />
                            )}
                          </button>
                        )}
                      </div>

                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={handleFetchModels}
                        disabled={fetchingModels || aiTesting || !aiBaseUrlInput.trim()}
                        className="h-8 shrink-0 gap-1.5 rounded-lg border-border/60 px-2.5 text-xs"
                      >
                        {fetchingModels ? (
                          <Loader2 className="size-3 animate-spin" />
                        ) : (
                          <RefreshCw className="size-3" />
                        )}
                        <span>
                          {fetchingModels
                            ? t('settings.aiFetchingModels')
                            : t('settings.aiFetchModelsBtn')}
                        </span>
                      </Button>
                    </div>

                    {/* Portal-positioned Searchable Dropdown List (never clipped by scroll container) */}
                    {modelDropdownOpen &&
                      fetchedModels.length > 0 &&
                      dropdownStyle &&
                      createPortal(
                        <div
                          ref={dropdownRef}
                          style={{
                            position: 'fixed',
                            left: dropdownStyle.left,
                            width: dropdownStyle.width,
                            top: dropdownStyle.top,
                            bottom: dropdownStyle.bottom,
                          }}
                          className="z-[60] overflow-hidden rounded-lg border border-border/80 bg-popover shadow-lg ring-1 ring-foreground/10"
                        >
                          <div className="flex items-center justify-between border-b border-border/60 bg-muted/30 px-2.5 py-1 text-[10.5px] text-muted-foreground">
                            <span>
                              {filteredModels.length > 0
                                ? t('settings.aiModelsFilterCount', {
                                    shown: filteredModels.length,
                                    total: fetchedModels.length,
                                  })
                                : t('settings.aiModelsNoMatch')}
                            </span>
                          </div>
                          {visibleModels.length > 0 && (
                            <div className="settings-scroll max-h-48 overflow-y-auto p-1">
                              {visibleModels.map((modelId) => {
                                const selected = aiModelInput.trim() === modelId;
                                return (
                                  <button
                                    key={modelId}
                                    type="button"
                                    onMouseDown={(e) => e.preventDefault()}
                                    onClick={() => {
                                      setAiModelInput(modelId);
                                      setModelDropdownOpen(false);
                                    }}
                                    className={cn(
                                      'flex w-full items-center justify-between gap-2 rounded-md px-2 py-1.5 text-left font-mono text-[11.5px] transition-colors',
                                      selected
                                        ? 'bg-foreground/10 font-medium text-foreground'
                                        : 'text-foreground/85 hover:bg-muted',
                                    )}
                                  >
                                    <span className="truncate">{modelId}</span>
                                    {selected && (
                                      <Check className="size-3 shrink-0 text-emerald-500" />
                                    )}
                                  </button>
                                );
                              })}
                            </div>
                          )}
                        </div>,
                        document.body,
                      )}
                  </div>

                  {modelsHint && (
                    <p
                      className={cn(
                        'text-[11px] leading-relaxed',
                        modelsHint.type === 'warning'
                          ? 'text-amber-600 dark:text-amber-400'
                          : 'text-muted-foreground',
                      )}
                    >
                      {modelsHint.message}
                    </p>
                  )}
                </div>

                {/* Remember Key opt-in checkbox (unchecked by default -> sessionStorage only) */}
                <div className="space-y-1 pt-0.5">
                  <label className="flex cursor-pointer items-center gap-2 text-[11.5px] text-foreground">
                    <input
                      type="checkbox"
                      checked={aiRememberInput}
                      onChange={(e) => setAiRememberInput(e.target.checked)}
                      disabled={aiTesting}
                      className="size-3.5 rounded border-border accent-foreground"
                    />
                    <span>{t('settings.aiRememberKey')}</span>
                  </label>
                  {!aiRememberInput && (
                    <p className="pl-5.5 text-[10.5px] text-muted-foreground/85">
                      {t('settings.aiSessionOnlyHint')}
                    </p>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2 pt-0.5">
                  <Button
                    type="submit"
                    size="sm"
                    disabled={aiTesting}
                    className="h-7 px-3 text-xs"
                  >
                    {t('settings.aiSaveBtn')}
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={handleTestAiConnection}
                    disabled={aiTesting}
                    className="h-7 gap-1.5 rounded-lg border-border/60 px-2.5 text-xs"
                  >
                    {aiTesting && <Loader2 className="size-3 animate-spin" />}
                    {aiTesting ? t('settings.aiTesting') : t('settings.aiTestBtn')}
                  </Button>
                  {(aiApiKey.trim() || aiKeyInput.trim()) && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={handleClearAiKey}
                      disabled={aiTesting}
                      className="h-7 gap-1 px-2 text-xs text-muted-foreground hover:text-destructive"
                    >
                      <Trash2 className="size-3" />
                      {t('settings.aiClearKeyBtn')}
                    </Button>
                  )}
                </div>
              </form>

              {aiFeedback && (
                <p
                  className={cn(
                    'flex items-start gap-1.5 text-xs leading-relaxed',
                    aiFeedback.type === 'error'
                      ? 'text-destructive'
                      : 'text-emerald-500',
                  )}
                >
                  {aiFeedback.type === 'error' ? (
                    <AlertCircle className="mt-0.5 size-3.5 shrink-0" />
                  ) : (
                    <Check className="mt-0.5 size-3.5 shrink-0" />
                  )}
                  <span>{aiFeedback.message}</span>
                </p>
              )}

              <p className="flex items-start gap-1.5 rounded-lg border border-border/50 bg-muted/25 px-2.5 py-2 text-[11px] leading-relaxed text-muted-foreground">
                <ShieldCheck className="mt-0.5 size-3.5 shrink-0 opacity-80" />
                <span>{t('settings.aiPrivacyNote')}</span>
              </p>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
