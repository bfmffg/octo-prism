import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  AlertCircle,
  Bookmark,
  BookmarkCheck,
  Flame,
  FolderSearch,
  Languages,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  Pencil,
  RefreshCw,
  RotateCcw,
  Search,
  Settings,
  Sparkles,
  Sun,
  Trash2,
  Users,
} from 'lucide-react';
import { cn } from 'cn';
import { getShortcutKLabel } from '@/lib/utils';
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
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { PRESET_SCENARIOS, type PresetScenario } from '@/features/presets/presets';
import { formatResetCountdown } from '@/lib/date';
import {
  shouldRemindBackup,
  useWorkbenchStore,
} from '@/store/useWorkbenchStore';

const PRESET_ICON_MAP: Record<PresetScenario['icon'], typeof Flame> = {
  flame: Flame,
  sparkles: Sparkles,
  users: Users,
};

export function Sidebar() {
  const { t } = useTranslation();
  const sidebarCollapsed = useWorkbenchStore((s) => s.sidebarCollapsed);
  const toggleSidebar = useWorkbenchStore((s) => s.toggleSidebar);
  const activeView = useWorkbenchStore((s) => s.activeView);
  const setActiveView = useWorkbenchStore((s) => s.setActiveView);
  const activePresetId = useWorkbenchStore((s) => s.activePresetId);
  const applyPreset = useWorkbenchStore((s) => s.applyPreset);
  const hiddenPresetIds = useWorkbenchStore((s) => s.hiddenPresetIds);
  const presetOverrides = useWorkbenchStore((s) => s.presetOverrides);
  const updateDefaultPreset = useWorkbenchStore((s) => s.updateDefaultPreset);
  const hideDefaultPreset = useWorkbenchStore((s) => s.hideDefaultPreset);
  const resetDefaultPresets = useWorkbenchStore((s) => s.resetDefaultPresets);
  const savedCommandsCount = useWorkbenchStore((s) => s.savedCommands.length);
  const bookmarksCount = useWorkbenchStore((s) => s.bookmarks.length);
  const lastBackupAt = useWorkbenchStore((s) => s.lastBackupAt);
  const remindBackup = shouldRemindBackup(
    savedCommandsCount,
    bookmarksCount,
    lastBackupAt,
  );
  const rateLimit = useWorkbenchStore((s) => s.rateLimit);
  const githubToken = useWorkbenchStore((s) => s.githubToken);
  const githubUser = useWorkbenchStore((s) => s.githubUser);
  const tokenInvalid = useWorkbenchStore((s) => s.tokenInvalid);
  const autoSyncEnabled = useWorkbenchStore((s) => s.autoSyncEnabled);
  const syncStatus = useWorkbenchStore((s) => s.syncStatus);
  const theme = useWorkbenchStore((s) => s.theme);
  const toggleTheme = useWorkbenchStore((s) => s.toggleTheme);
  const language = useWorkbenchStore((s) => s.language);
  const toggleLanguage = useWorkbenchStore((s) => s.toggleLanguage);
  const setSettingsOpen = useWorkbenchStore((s) => s.setSettingsOpen);
  const openSettingsToGitHub = useWorkbenchStore((s) => s.openSettingsToGitHub);
  const setCommandPaletteOpen = useWorkbenchStore((s) => s.setCommandPaletteOpen);

  const [editingPreset, setEditingPreset] = useState<PresetScenario | null>(null);

  const visiblePresets = PRESET_SCENARIOS.filter(
    (p) => !hiddenPresetIds.includes(p.id),
  );
  const hasPresetCustomizations =
    hiddenPresetIds.length > 0 || Object.keys(presetOverrides).length > 0;

  const isAuthed = Boolean(githubToken.trim());
  const rateStatusColor = tokenInvalid
    ? 'bg-rose-500'
    : !rateLimit
      ? 'bg-muted-foreground/50'
      : rateLimit.remaining === 0
        ? 'bg-rose-500'
        : rateLimit.remaining <= 3
          ? 'bg-amber-500'
          : 'bg-emerald-500';

  return (
    <>
      <aside
        className={cn(
          'flex h-screen shrink-0 flex-col border-r border-border/60 bg-sidebar/60 transition-[width] duration-200 select-none',
          sidebarCollapsed ? 'w-[60px]' : 'w-[240px]',
        )}
      >
        {/* Top Brand Header */}
        <div
          className={cn(
            'flex h-13 items-center border-b border-border/60 px-3',
            sidebarCollapsed ? 'justify-center' : 'justify-between',
          )}
        >
          {!sidebarCollapsed && (
            <button
              type="button"
              onClick={() => setActiveView('search')}
              className="flex items-center gap-2 text-left outline-none"
            >
              <div className="flex size-6 items-center justify-center rounded-md border border-border/80 bg-foreground text-background">
                <svg
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  className="size-3.5"
                >
                  <polygon points="12 3 3 19 21 19" />
                  <line x1="12" y1="3" x2="12" y2="19" />
                </svg>
              </div>
              <span className="text-[13.5px] font-semibold tracking-tight text-foreground">
                {t('app.name')}
              </span>
            </button>
          )}

          <Tooltip>
            <TooltipTrigger
              render={
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  onClick={toggleSidebar}
                  className="text-muted-foreground hover:text-foreground"
                >
                  {sidebarCollapsed ? (
                    <PanelLeftOpen className="size-4" />
                  ) : (
                    <PanelLeftClose className="size-4" />
                  )}
                </Button>
              }
            />
            <TooltipContent side="right">
              {sidebarCollapsed ? t('sidebar.expand') : t('sidebar.collapse')}
            </TooltipContent>
          </Tooltip>
        </div>

        {/* Main Navigation */}
        <div className="flex-1 overflow-y-auto px-2 py-3 space-y-5">
          {/* Quick Cmd+K Trigger */}
          {!sidebarCollapsed && (
            <button
              type="button"
              onClick={() => setCommandPaletteOpen(true)}
              className="flex w-full items-center justify-between rounded-lg border border-border/60 bg-background/60 px-2.5 py-1.5 text-xs text-muted-foreground transition-colors hover:border-border hover:text-foreground"
            >
              <span className="flex items-center gap-2">
                <Search className="size-3.5 opacity-75" />
                {t('sidebar.quickSearchHint')}
              </span>
              <kbd className="rounded border border-border/70 bg-muted/60 px-1.5 py-0.5 font-mono text-[10px]">
                {getShortcutKLabel()}
              </kbd>
            </button>
          )}

          {/* Curated Presets */}
          <div className="space-y-1">
            {!sidebarCollapsed && (
              <div className="flex items-center justify-between px-2 pb-1">
                <span className="text-[11px] font-medium tracking-wide text-muted-foreground/80">
                  {t('sidebar.presets')}
                </span>
                {hasPresetCustomizations && (
                  <button
                    type="button"
                    onClick={resetDefaultPresets}
                    className="inline-flex items-center gap-1 rounded px-1 py-0.5 text-[10.5px] text-muted-foreground/80 transition-colors hover:bg-muted/60 hover:text-foreground"
                    title={t('sidebar.resetPresets')}
                  >
                    <RotateCcw className="size-2.5" />
                    <span>{t('sidebar.resetPresets')}</span>
                  </button>
                )}
              </div>
            )}

            {visiblePresets.length === 0 && !sidebarCollapsed && (
              <div className="px-2 py-2 text-[11.5px] text-muted-foreground/75">
                <span>{t('sidebar.presetsEmpty')}</span>
              </div>
            )}

            {visiblePresets.map((preset) => {
              const Icon = PRESET_ICON_MAP[preset.icon];
              const isActive = activeView === 'search' && activePresetId === preset.id;
              const override = presetOverrides[preset.id];
              const displayTitle = override?.title || t(preset.titleKey);
              const displayDesc = override?.query || t(preset.descKey);

              if (sidebarCollapsed) {
                return (
                  <Tooltip key={preset.id}>
                    <TooltipTrigger
                      render={
                        <button
                          type="button"
                          onClick={() => applyPreset(preset)}
                          className={cn(
                            'flex w-full items-center justify-center rounded-lg py-1.5 text-[13px] transition-colors',
                            isActive
                              ? 'bg-foreground/10 font-medium text-foreground'
                              : 'text-muted-foreground hover:bg-muted/60 hover:text-foreground',
                          )}
                        >
                          <Icon
                            className={cn(
                              'size-3.5 shrink-0',
                              isActive ? 'text-foreground' : 'text-muted-foreground/80',
                            )}
                          />
                        </button>
                      }
                    />
                    <TooltipContent side="right">
                      <div className="space-y-0.5">
                        <div className="font-medium">{displayTitle}</div>
                        <div className="text-[11px] opacity-80">{displayDesc}</div>
                      </div>
                    </TooltipContent>
                  </Tooltip>
                );
              }

              return (
                <div
                  key={preset.id}
                  className={cn(
                    'group relative flex items-center rounded-lg transition-colors',
                    isActive
                      ? 'bg-foreground/10 font-medium text-foreground'
                      : 'text-muted-foreground hover:bg-muted/60 hover:text-foreground',
                  )}
                >
                  <button
                    type="button"
                    onClick={() => applyPreset(preset)}
                    className="flex min-w-0 flex-1 items-center gap-2.5 px-2 py-1.5 text-left text-[13px] outline-none"
                  >
                    <Icon
                      className={cn(
                        'size-3.5 shrink-0',
                        isActive ? 'text-foreground' : 'text-muted-foreground/80',
                      )}
                    />
                    <span className="truncate">{displayTitle}</span>
                  </button>

                  {/* Subtle hover-only edit / hide actions */}
                  <div className="mr-1 flex shrink-0 items-center gap-0.5 opacity-0 transition-opacity group-hover:opacity-100 focus-within:opacity-100">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setEditingPreset(preset);
                      }}
                      title={t('sidebar.editPreset')}
                      className="rounded p-1 text-muted-foreground/80 transition-colors hover:bg-background/80 hover:text-foreground"
                    >
                      <Pencil className="size-3" />
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        hideDefaultPreset(preset.id);
                      }}
                      title={t('sidebar.deletePreset')}
                      className="rounded p-1 text-muted-foreground/80 transition-colors hover:bg-background/80 hover:text-destructive"
                    >
                      <Trash2 className="size-3" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Personal Library & Bookmarks */}
          <div className="space-y-1 border-t border-border/50 pt-4">
            <NavRow
              collapsed={sidebarCollapsed}
              active={activeView === 'saved'}
              icon={FolderSearch}
              label={t('sidebar.savedCommands')}
              count={savedCommandsCount}
              onClick={() => setActiveView('saved')}
            />
            <NavRow
              collapsed={sidebarCollapsed}
              active={activeView === 'bookmarks'}
              icon={activeView === 'bookmarks' ? BookmarkCheck : Bookmark}
              label={t('sidebar.bookmarks')}
              count={bookmarksCount}
              onClick={() => setActiveView('bookmarks')}
            />
          </div>
        </div>

        {/* Bottom Footer: Connected User + Rate Limit + Theme/Lang/Settings */}
        <div className="border-t border-border/60 p-2 space-y-2">
          {/* Compact Connected GitHub User */}
          {isAuthed && githubUser && (
            <Tooltip>
              <TooltipTrigger
                render={
                  <button
                    type="button"
                    onClick={() => openSettingsToGitHub()}
                    className={cn(
                      'flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left transition-colors hover:bg-muted/60',
                      tokenInvalid && 'border border-destructive/30 bg-destructive/5 hover:bg-destructive/10',
                      sidebarCollapsed && 'justify-center px-0',
                    )}
                  >
                    <div className="relative shrink-0">
                      <img
                        src={githubUser.avatar_url}
                        alt={githubUser.login}
                        className={cn(
                          'size-5 rounded-full border border-border/60',
                          tokenInvalid && 'opacity-70 grayscale',
                        )}
                      />
                      <span
                        className={cn(
                          'absolute -right-0.5 -bottom-0.5 size-2 rounded-full border border-sidebar',
                          tokenInvalid ? 'bg-rose-500' : 'bg-emerald-500',
                        )}
                      />
                    </div>
                    {!sidebarCollapsed && (
                      <span className="flex min-w-0 flex-1 items-center justify-between gap-1.5">
                        <span
                          className={cn(
                            'truncate font-mono text-xs',
                            tokenInvalid ? 'text-destructive' : 'text-foreground/90',
                          )}
                        >
                          @{githubUser.login}
                        </span>
                        {tokenInvalid ? (
                          <span className="inline-flex shrink-0 items-center gap-0.5 rounded-full bg-destructive/15 px-1.5 py-0.5 text-[10px] font-medium text-destructive">
                            <AlertCircle className="size-2.5" />
                            <span>{t('settings.tokenExpiredBadge')}</span>
                          </span>
                        ) : (
                          autoSyncEnabled &&
                          syncStatus === 'syncing' && (
                            <RefreshCw className="size-3 shrink-0 animate-spin text-muted-foreground" />
                          )
                        )}
                      </span>
                    )}
                  </button>
                }
              />
              <TooltipContent side="right">
                @{githubUser.login} ·{' '}
                {tokenInvalid
                  ? t('settings.tokenExpiredBadge')
                  : t('settings.connectedBadge')}
              </TooltipContent>
            </Tooltip>
          )}

          {/* Minimalist Rate Limit Badge */}
          <Tooltip>
            <TooltipTrigger
              render={
                <button
                  type="button"
                  onClick={() => openSettingsToGitHub()}
                  className={cn(
                    'flex w-full items-center rounded-lg border border-border/60 bg-background/50 px-2.5 py-1.5 text-xs transition-colors hover:border-border hover:bg-muted/50',
                    sidebarCollapsed ? 'justify-center px-0' : 'justify-between',
                  )}
                >
                  <span className="flex items-center gap-2 text-muted-foreground">
                    <span className={cn('size-2 shrink-0 rounded-full', rateStatusColor)} />
                    {!sidebarCollapsed && <span>{t('sidebar.rateLimit')}</span>}
                  </span>
                  {!sidebarCollapsed && (
                    <span className="font-mono text-[11px] font-medium text-foreground">
                      {rateLimit
                        ? `${rateLimit.remaining}/${rateLimit.limit}`
                        : t('sidebar.rateLimitIdle')}
                    </span>
                  )}
                </button>
              }
            />
            <TooltipContent side="right" className="space-y-0.5">
              <div>
                {tokenInvalid
                  ? t('sidebar.rateLimitExpired')
                  : isAuthed
                    ? t('sidebar.rateLimitAuthed')
                    : t('sidebar.rateLimitAnon')}
              </div>
              {rateLimit && (
                <div className="text-[11px] opacity-80">
                  {rateLimit.remaining}/{rateLimit.limit} ·{' '}
                  {formatResetCountdown(rateLimit.reset, language)}
                </div>
              )}
            </TooltipContent>
          </Tooltip>

          {/* Bottom Controls */}
          <div
            className={cn(
              'flex items-center',
              sidebarCollapsed ? 'flex-col gap-1' : 'justify-between gap-1',
            )}
          >
            <div className={cn('flex items-center gap-0.5', sidebarCollapsed && 'flex-col')}>
              <Tooltip>
                <TooltipTrigger
                  render={
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-sm"
                      onClick={toggleTheme}
                      className="text-muted-foreground hover:text-foreground"
                    >
                      {theme === 'dark' ? (
                        <Sun className="size-3.5" />
                      ) : (
                        <Moon className="size-3.5" />
                      )}
                    </Button>
                  }
                />
                <TooltipContent side={sidebarCollapsed ? 'right' : 'top'}>
                  {theme === 'dark' ? t('settings.light') : t('settings.dark')}
                </TooltipContent>
              </Tooltip>

              <Tooltip>
                <TooltipTrigger
                  render={
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-sm"
                      onClick={toggleLanguage}
                      className="text-muted-foreground hover:text-foreground"
                    >
                      <Languages className="size-3.5" />
                    </Button>
                  }
                />
                <TooltipContent side={sidebarCollapsed ? 'right' : 'top'}>
                  {language === 'zh-CN' ? 'Switch to English' : '切换为中文'}
                </TooltipContent>
              </Tooltip>
            </div>

            <Tooltip>
              <TooltipTrigger
                render={
                  <Button
                    type="button"
                    variant="ghost"
                    size={sidebarCollapsed ? 'icon-sm' : 'sm'}
                    onClick={() => setSettingsOpen(true)}
                    title={
                      remindBackup
                        ? t('sidebar.backupReminderTooltip')
                        : t('sidebar.settings')
                    }
                    className={cn(
                      'text-muted-foreground hover:text-foreground',
                      !sidebarCollapsed && 'h-7 gap-1.5 px-2 text-xs',
                    )}
                  >
                    <span className="relative inline-flex">
                      <Settings className="size-3.5" />
                      {remindBackup && (
                        <span className="absolute -top-0.5 -right-0.5 size-1.5 rounded-full bg-amber-500" />
                      )}
                    </span>
                    {!sidebarCollapsed && <span>{t('sidebar.settings')}</span>}
                  </Button>
                }
              />
              {(sidebarCollapsed || remindBackup) && (
                <TooltipContent side={sidebarCollapsed ? 'right' : 'top'}>
                  {remindBackup
                    ? t('sidebar.backupReminderTooltip')
                    : t('sidebar.settings')}
                </TooltipContent>
              )}
            </Tooltip>
          </div>
        </div>
      </aside>

      {editingPreset && (
        <EditPresetDialog
          preset={editingPreset}
          initialTitle={
            presetOverrides[editingPreset.id]?.title || t(editingPreset.titleKey)
          }
          initialQuery={
            presetOverrides[editingPreset.id]?.query || editingPreset.buildQuery()
          }
          onClose={() => setEditingPreset(null)}
          onSave={(title, query) => {
            updateDefaultPreset(editingPreset.id, { title, query });
            setEditingPreset(null);
          }}
        />
      )}
    </>
  );
}

function EditPresetDialog({
  preset,
  initialTitle,
  initialQuery,
  onClose,
  onSave,
}: {
  preset: PresetScenario;
  initialTitle: string;
  initialQuery: string;
  onClose: () => void;
  onSave: (title: string, query: string) => void;
}) {
  const { t } = useTranslation();
  const [title, setTitle] = useState(initialTitle);
  const [query, setQuery] = useState(initialQuery);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !query.trim()) return;
    onSave(title.trim(), query.trim());
  };

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-lg">
        <form onSubmit={handleSubmit} className="space-y-4">
          <DialogHeader>
            <DialogTitle>{t('sidebar.editPresetModalTitle')}</DialogTitle>
            <DialogDescription>
              {t('sidebar.editPresetModalDesc')} ({t(`tabs.${preset.dimension}`)})
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-3">
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-muted-foreground">
                {t('sidebar.presetNameLabel')}
              </label>
              <Input
                autoFocus
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="text-xs"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-medium text-muted-foreground">
                {t('sidebar.presetQueryLabel')}
              </label>
              <textarea
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                rows={3}
                spellCheck={false}
                className="w-full rounded-lg border border-input bg-transparent px-3 py-2 font-mono text-xs text-foreground outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 dark:bg-input/30"
              />
            </div>
          </div>

          <DialogFooter>
            <Button type="button" variant="ghost" size="sm" onClick={onClose}>
              {t('commandBar.cancel')}
            </Button>
            <Button type="submit" size="sm" disabled={!title.trim() || !query.trim()}>
              {t('savedView.saveChanges')}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function NavRow({
  collapsed,
  active,
  icon: Icon,
  label,
  count,
  onClick,
}: {
  collapsed: boolean;
  active: boolean;
  icon: typeof Bookmark;
  label: string;
  count: number;
  onClick: () => void;
}) {
  const btn = (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        'flex w-full items-center justify-between rounded-lg px-2 py-1.5 text-[13px] transition-colors',
        collapsed && 'justify-center px-0',
        active
          ? 'bg-foreground/10 font-medium text-foreground'
          : 'text-muted-foreground hover:bg-muted/60 hover:text-foreground',
      )}
    >
      <span className="flex items-center gap-2.5 truncate">
        <Icon className="size-3.5 shrink-0" />
        {!collapsed && <span className="truncate">{label}</span>}
      </span>
      {!collapsed && count > 0 && (
        <span className="font-mono text-[11px] text-muted-foreground">{count}</span>
      )}
    </button>
  );

  if (collapsed) {
    return (
      <Tooltip>
        <TooltipTrigger render={btn} />
        <TooltipContent side="right">
          {label} {count > 0 ? `(${count})` : ''}
        </TooltipContent>
      </Tooltip>
    );
  }

  return btn;
}
