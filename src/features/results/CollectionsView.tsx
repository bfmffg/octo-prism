import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Bookmark,
  Check,
  Copy,
  Download,
  ExternalLink,
  Folder,
  FolderPlus,
  Pencil,
  Play,
  Radar,
  Search,
  Star,
  StickyNote,
  Tag,
  TerminalSquare,
  Trash2,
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
import { formatCompactNumber } from '@/lib/date';
import type { SearchDimension } from '@/lib/github-api';
import { StarsImportModal } from '@/features/results/StarsImportModal';
import {
  useWorkbenchStore,
  type BookmarkedItem,
  type CollectionFolder,
  type SavedCommand,
} from '@/store/useWorkbenchStore';

type FolderFilterValue = '__all__' | '__uncategorized__' | string;

export function SavedCommandsView() {
  const { t } = useTranslation();
  const commandFolders = useWorkbenchStore((s) => s.commandFolders);
  const savedCommands = useWorkbenchStore((s) => s.savedCommands);
  const createCommandFolder = useWorkbenchStore((s) => s.createCommandFolder);
  const renameCommandFolder = useWorkbenchStore((s) => s.renameCommandFolder);
  const deleteCommandFolder = useWorkbenchStore((s) => s.deleteCommandFolder);
  const loadSavedCommand = useWorkbenchStore((s) => s.loadSavedCommand);
  const updateSavedCommand = useWorkbenchStore((s) => s.updateSavedCommand);
  const deleteSavedCommand = useWorkbenchStore((s) => s.deleteSavedCommand);

  const [selectedFolder, setSelectedFolder] = useState<FolderFilterValue>('__all__');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [editingCmd, setEditingCmd] = useState<SavedCommand | null>(null);

  const folderNameMap = new Map(commandFolders.map((f) => [f.id, f.name]));

  const filtered = savedCommands.filter((cmd) => {
    if (selectedFolder === '__all__') return true;
    if (selectedFolder === '__uncategorized__') return !cmd.folderId;
    return cmd.folderId === selectedFolder;
  });

  const handleCopy = async (cmd: SavedCommand) => {
    try {
      await navigator.clipboard.writeText(cmd.query);
      setCopiedId(cmd.id);
      setTimeout(() => setCopiedId((prev) => (prev === cmd.id ? null : prev)), 1500);
    } catch {
      // ignore clipboard errors
    }
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-lg font-semibold tracking-tight text-foreground">
          {t('savedView.title')}
        </h1>
        <p className="mt-1 text-xs text-muted-foreground">{t('savedView.desc')}</p>
      </div>

      {/* Folder Bar */}
      <FolderBar
        folders={commandFolders}
        selected={selectedFolder}
        onSelect={setSelectedFolder}
        onCreate={(name) => {
          const created = createCommandFolder(name);
          if (created) setSelectedFolder(created.id);
        }}
        onRename={renameCommandFolder}
        onDelete={(id) => {
          deleteCommandFolder(id);
          if (selectedFolder === id) setSelectedFolder('__all__');
        }}
        allLabel={t('savedView.allFolders')}
        uncategorizedLabel={t('savedView.uncategorized')}
        newFolderLabel={t('savedView.newFolder')}
        newFolderPlaceholder={t('savedView.newFolderPlaceholder')}
        renameTitle={t('savedView.renameFolder')}
        deleteTitle={t('savedView.deleteFolder')}
      />

      {filtered.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-border/60 px-6 py-16 text-center">
          <TerminalSquare className="mb-3 size-7 text-muted-foreground/50" />
          <h3 className="text-sm font-medium text-foreground">
            {savedCommands.length === 0
              ? t('savedView.emptyTitle')
              : t('savedView.emptyFolderTitle')}
          </h3>
          <p className="mt-1 max-w-sm text-xs text-muted-foreground">
            {savedCommands.length === 0
              ? t('savedView.emptyDesc')
              : t('savedView.emptyFolderDesc')}
          </p>
        </div>
      ) : (
        <div className="overflow-hidden rounded-xl border border-border/60 bg-card/40 divide-y divide-border/60">
          {filtered.map((cmd) => {
            const folderName = cmd.folderId ? folderNameMap.get(cmd.folderId) : null;
            return (
              <div
                key={cmd.id}
                className="flex items-start justify-between gap-4 px-4 py-3.5 transition-colors hover:bg-muted/30"
              >
                <div className="min-w-0 flex-1 space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-medium text-foreground">
                      {cmd.title}
                    </span>
                    <span className="rounded border border-border/60 bg-muted/40 px-1.5 py-0.5 text-[10.5px] text-muted-foreground">
                      {t(`tabs.${cmd.dimension}`)}
                    </span>
                    {folderName && (
                      <span className="inline-flex items-center gap-1 rounded border border-border/50 bg-background/60 px-1.5 py-0.5 text-[10.5px] text-muted-foreground">
                        <Folder className="size-2.5 opacity-75" />
                        {folderName}
                      </span>
                    )}
                    {typeof cmd.lastNewCount === 'number' && cmd.lastNewCount > 0 && (
                      <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-1.5 py-0.5 text-[10px] font-medium text-emerald-600 dark:text-emerald-400">
                        <Radar className="size-2.5" />
                        {t('radar.savedNewBadge', { count: cmd.lastNewCount })}
                      </span>
                    )}
                  </div>
                  <p className="truncate font-mono text-xs text-muted-foreground">
                    {cmd.query}
                  </p>
                </div>

                <div className="flex shrink-0 items-center gap-1">
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => loadSavedCommand(cmd)}
                    className="h-7 gap-1.5 rounded-lg border-border/60 px-2.5 text-xs"
                  >
                    <Play className="size-3" />
                    {t('savedView.loadAndRun')}
                  </Button>
                  <Button
                    size="icon-sm"
                    variant="ghost"
                    onClick={() => handleCopy(cmd)}
                    className="text-muted-foreground hover:text-foreground"
                    title={
                      copiedId === cmd.id ? t('savedView.copied') : t('savedView.copy')
                    }
                  >
                    {copiedId === cmd.id ? (
                      <Check className="size-3.5 text-emerald-500" />
                    ) : (
                      <Copy className="size-3.5" />
                    )}
                  </Button>
                  <Button
                    size="icon-sm"
                    variant="ghost"
                    onClick={() => setEditingCmd(cmd)}
                    className="text-muted-foreground hover:text-foreground"
                    title={t('savedView.edit')}
                  >
                    <Pencil className="size-3.5" />
                  </Button>
                  <Button
                    size="icon-sm"
                    variant="ghost"
                    onClick={() => deleteSavedCommand(cmd.id)}
                    className="text-muted-foreground hover:text-destructive"
                    title={t('savedView.delete')}
                  >
                    <Trash2 className="size-3.5" />
                  </Button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {editingCmd && (
        <EditCommandDialog
          command={editingCmd}
          folders={commandFolders}
          onClose={() => setEditingCmd(null)}
          onSave={(patch) => {
            updateSavedCommand(editingCmd.id, patch);
            setEditingCmd(null);
          }}
        />
      )}
    </div>
  );
}

export function BookmarksView() {
  const { t } = useTranslation();
  const bookmarkFolders = useWorkbenchStore((s) => s.bookmarkFolders);
  const bookmarks = useWorkbenchStore((s) => s.bookmarks);
  const createBookmarkFolder = useWorkbenchStore((s) => s.createBookmarkFolder);
  const renameBookmarkFolder = useWorkbenchStore((s) => s.renameBookmarkFolder);
  const deleteBookmarkFolder = useWorkbenchStore((s) => s.deleteBookmarkFolder);
  const updateBookmark = useWorkbenchStore((s) => s.updateBookmark);
  const removeBookmark = useWorkbenchStore((s) => s.removeBookmark);

  const [selectedFolder, setSelectedFolder] = useState<FolderFilterValue>('__all__');
  const [typeFilter, setTypeFilter] = useState<'all' | 'repo' | 'issue' | 'user'>('all');
  const [keyword, setKeyword] = useState('');
  const [editingItem, setEditingItem] = useState<BookmarkedItem | null>(null);
  const [starsImportOpen, setStarsImportOpen] = useState(false);

  const folderNameMap = new Map(bookmarkFolders.map((f) => [f.id, f.name]));

  const normalizedKeyword = keyword.trim().toLowerCase();

  const filtered = bookmarks.filter((item) => {
    if (selectedFolder === '__uncategorized__' && item.folderId) return false;
    if (
      selectedFolder !== '__all__' &&
      selectedFolder !== '__uncategorized__' &&
      item.folderId !== selectedFolder
    ) {
      return false;
    }
    if (typeFilter !== 'all' && item.type !== typeFilter) return false;
    if (normalizedKeyword) {
      const haystack = [
        item.title,
        item.subtitle,
        item.note ?? '',
        ...(item.tags ?? []),
      ]
        .join(' ')
        .toLowerCase();
      if (!haystack.includes(normalizedKeyword)) return false;
    }
    return true;
  });

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-lg font-semibold tracking-tight text-foreground">
            {t('bookmarksView.title')}
          </h1>
          <p className="mt-1 text-xs text-muted-foreground">{t('bookmarksView.desc')}</p>
        </div>
        <Button
          size="sm"
          variant="outline"
          onClick={() => setStarsImportOpen(true)}
          className="h-8 gap-1.5 rounded-lg border-border/60 px-3 text-xs"
        >
          <Download className="size-3.5" />
          {t('starsImport.triggerButton')}
        </Button>
      </div>

      {/* Folder Bar */}
      <FolderBar
        folders={bookmarkFolders}
        selected={selectedFolder}
        onSelect={setSelectedFolder}
        onCreate={(name) => {
          const created = createBookmarkFolder(name);
          if (created) setSelectedFolder(created.id);
        }}
        onRename={renameBookmarkFolder}
        onDelete={(id) => {
          deleteBookmarkFolder(id);
          if (selectedFolder === id) setSelectedFolder('__all__');
        }}
        allLabel={t('bookmarksView.allFolders')}
        uncategorizedLabel={t('bookmarksView.uncategorized')}
        newFolderLabel={t('bookmarksView.newFolder')}
        newFolderPlaceholder={t('bookmarksView.newFolderPlaceholder')}
        renameTitle={t('bookmarksView.renameFolder')}
        deleteTitle={t('bookmarksView.deleteFolder')}
      />

      {/* Compact Filter Row: Keyword search + Type switcher */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="relative min-w-[220px] flex-1 max-w-sm">
          <Search className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={keyword}
            onChange={(e) => setKeyword(e.target.value)}
            placeholder={t('bookmarksView.searchPlaceholder')}
            className="h-8 pl-8 pr-7 text-xs"
          />
          {keyword && (
            <button
              type="button"
              onClick={() => setKeyword('')}
              className="absolute top-1/2 right-2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
            >
              <X className="size-3" />
            </button>
          )}
        </div>

        <div className="flex items-center gap-1 rounded-lg border border-border/60 bg-card/40 p-0.5">
          {(['all', 'repo', 'issue', 'user'] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setTypeFilter(tab)}
              className={cn(
                'rounded-md px-2.5 py-1 text-xs transition-colors',
                typeFilter === tab
                  ? 'bg-foreground/10 font-medium text-foreground'
                  : 'text-muted-foreground hover:text-foreground',
              )}
            >
              {tab === 'all'
                ? t('bookmarksView.all')
                : tab === 'repo'
                  ? t('bookmarksView.repos')
                  : tab === 'issue'
                    ? t('bookmarksView.issues')
                    : t('bookmarksView.users')}
            </button>
          ))}
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-border/60 px-6 py-16 text-center">
          <Bookmark className="mb-3 size-7 text-muted-foreground/50" />
          <h3 className="text-sm font-medium text-foreground">
            {bookmarks.length === 0
              ? t('bookmarksView.emptyTitle')
              : t('bookmarksView.emptyFilterTitle')}
          </h3>
          <p className="mt-1 max-w-sm text-xs text-muted-foreground">
            {bookmarks.length === 0
              ? t('bookmarksView.emptyDesc')
              : t('bookmarksView.emptyFilterDesc')}
          </p>
        </div>
      ) : (
        <div className="overflow-hidden rounded-xl border border-border/60 bg-card/40 divide-y divide-border/60">
          {filtered.map((item) => {
            const folderName = item.folderId ? folderNameMap.get(item.folderId) : null;
            return (
              <div
                key={item.id}
                className="flex items-start justify-between gap-4 px-4 py-3.5 transition-colors hover:bg-muted/30"
              >
                <div className="flex min-w-0 flex-1 items-start gap-3">
                  {item.avatarUrl && (
                    <img
                      src={item.avatarUrl}
                      alt={item.title}
                      className="mt-0.5 size-6 shrink-0 rounded-full border border-border/60"
                    />
                  )}
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <a
                        href={item.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 text-sm font-medium text-foreground hover:underline underline-offset-4"
                      >
                        <span className="truncate">{item.title}</span>
                        <ExternalLink className="size-3 shrink-0 opacity-60" />
                      </a>
                      {folderName && (
                        <span className="inline-flex items-center gap-1 rounded border border-border/50 bg-background/60 px-1.5 py-0.5 text-[10.5px] text-muted-foreground">
                          <Folder className="size-2.5 opacity-75" />
                          {folderName}
                        </span>
                      )}
                    </div>

                    {item.subtitle && (
                      <p className="line-clamp-2 text-xs text-muted-foreground">
                        {item.subtitle}
                      </p>
                    )}

                    {/* Private Note */}
                    {item.note && (
                      <div className="flex items-start gap-1.5 rounded-lg border border-border/50 bg-muted/30 px-2.5 py-1.5 text-xs text-foreground/90">
                        <StickyNote className="mt-0.5 size-3 shrink-0 text-muted-foreground" />
                        <p className="whitespace-pre-wrap leading-relaxed">{item.note}</p>
                      </div>
                    )}

                    {/* Custom Tags & Meta */}
                    <div className="flex flex-wrap items-center gap-2 pt-0.5 text-[11.5px] text-muted-foreground">
                      {item.language && <span>{item.language}</span>}
                      {typeof item.stars === 'number' && (
                        <span className="inline-flex items-center gap-1 font-mono">
                          <Star className="size-3 text-amber-500/80" />
                          {formatCompactNumber(item.stars)}
                        </span>
                      )}
                      {item.tags &&
                        item.tags.length > 0 &&
                        item.tags.map((tag) => (
                          <button
                            key={tag}
                            type="button"
                            onClick={() => setKeyword(tag)}
                            className="inline-flex items-center gap-1 rounded-md border border-border/50 bg-muted/40 px-1.5 py-0.5 font-mono text-[10.5px] text-muted-foreground transition-colors hover:border-foreground/30 hover:text-foreground"
                          >
                            <Tag className="size-2.5 opacity-70" />
                            {tag}
                          </button>
                        ))}
                    </div>
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-1">
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => setEditingItem(item)}
                    className="h-7 gap-1 px-2 text-xs text-muted-foreground hover:text-foreground"
                  >
                    <Pencil className="size-3" />
                    <span className="hidden sm:inline">{t('bookmarksView.editNote')}</span>
                  </Button>
                  <Button
                    size="icon-sm"
                    variant="ghost"
                    onClick={() => removeBookmark(item.id)}
                    className="text-muted-foreground hover:text-destructive"
                    title={t('bookmarksView.remove')}
                  >
                    <Trash2 className="size-3.5" />
                  </Button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {editingItem && (
        <EditBookmarkDialog
          item={editingItem}
          folders={bookmarkFolders}
          onClose={() => setEditingItem(null)}
          onSave={(patch) => {
            updateBookmark(editingItem.id, patch);
            setEditingItem(null);
          }}
        />
      )}

      <StarsImportModal
        open={starsImportOpen}
        onOpenChange={setStarsImportOpen}
      />
    </div>
  );
}

function FolderBar({
  folders,
  selected,
  onSelect,
  onCreate,
  onRename,
  onDelete,
  allLabel,
  uncategorizedLabel,
  newFolderLabel,
  newFolderPlaceholder,
  renameTitle,
  deleteTitle,
}: {
  folders: CollectionFolder[];
  selected: FolderFilterValue;
  onSelect: (value: FolderFilterValue) => void;
  onCreate: (name: string) => void;
  onRename: (id: string, name: string) => void;
  onDelete: (id: string) => void;
  allLabel: string;
  uncategorizedLabel: string;
  newFolderLabel: string;
  newFolderPlaceholder: string;
  renameTitle: string;
  deleteTitle: string;
}) {
  const [creating, setCreating] = useState(false);
  const [draftName, setDraftName] = useState('');
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameDraft, setRenameDraft] = useState('');

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!draftName.trim()) return;
    onCreate(draftName.trim());
    setDraftName('');
    setCreating(false);
  };

  const handleRename = (e: React.FormEvent) => {
    e.preventDefault();
    if (!renamingId || !renameDraft.trim()) return;
    onRename(renamingId, renameDraft.trim());
    setRenamingId(null);
    setRenameDraft('');
  };

  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <FolderPill active={selected === '__all__'} onClick={() => onSelect('__all__')}>
        {allLabel}
      </FolderPill>

      <FolderPill
        active={selected === '__uncategorized__'}
        onClick={() => onSelect('__uncategorized__')}
      >
        {uncategorizedLabel}
      </FolderPill>

      {folders.map((folder) => {
        const isActive = selected === folder.id;
        if (renamingId === folder.id) {
          return (
            <form key={folder.id} onSubmit={handleRename} className="flex items-center gap-1">
              <Input
                autoFocus
                value={renameDraft}
                onChange={(e) => setRenameDraft(e.target.value)}
                onBlur={() => setRenamingId(null)}
                onKeyDown={(e) => {
                  if (e.key === 'Escape') setRenamingId(null);
                }}
                className="h-7 w-32 rounded-full px-2.5 text-xs"
              />
            </form>
          );
        }

        return (
          <div
            key={folder.id}
            className={cn(
              'group inline-flex h-7 items-center gap-1 rounded-full border px-2.5 text-xs transition-colors',
              isActive
                ? 'border-foreground/30 bg-foreground/10 font-medium text-foreground'
                : 'border-border/60 bg-background/70 text-muted-foreground hover:border-border hover:text-foreground',
            )}
          >
            <button
              type="button"
              onClick={() => onSelect(folder.id)}
              className="inline-flex items-center gap-1.5 outline-none"
            >
              <Folder className="size-3 opacity-70" />
              <span>{folder.name}</span>
            </button>
            {isActive && (
              <span className="ml-0.5 inline-flex items-center gap-0.5 border-l border-border/60 pl-1">
                <button
                  type="button"
                  onClick={() => {
                    setRenamingId(folder.id);
                    setRenameDraft(folder.name);
                  }}
                  title={renameTitle}
                  className="rounded p-0.5 text-muted-foreground hover:text-foreground"
                >
                  <Pencil className="size-2.5" />
                </button>
                <button
                  type="button"
                  onClick={() => onDelete(folder.id)}
                  title={deleteTitle}
                  className="rounded p-0.5 text-muted-foreground hover:text-destructive"
                >
                  <Trash2 className="size-2.5" />
                </button>
              </span>
            )}
          </div>
        );
      })}

      {creating ? (
        <form onSubmit={handleCreate} className="inline-flex items-center gap-1">
          <Input
            autoFocus
            value={draftName}
            onChange={(e) => setDraftName(e.target.value)}
            placeholder={newFolderPlaceholder}
            onKeyDown={(e) => {
              if (e.key === 'Escape') {
                setCreating(false);
                setDraftName('');
              }
            }}
            className="h-7 w-40 rounded-full px-2.5 text-xs"
          />
          <Button
            type="submit"
            size="icon-xs"
            variant="secondary"
            disabled={!draftName.trim()}
            className="rounded-full"
          >
            <Check className="size-3" />
          </Button>
          <Button
            type="button"
            size="icon-xs"
            variant="ghost"
            onClick={() => {
              setCreating(false);
              setDraftName('');
            }}
            className="rounded-full"
          >
            <X className="size-3" />
          </Button>
        </form>
      ) : (
        <button
          type="button"
          onClick={() => setCreating(true)}
          className="inline-flex h-7 items-center gap-1 rounded-full border border-dashed border-border/70 px-2.5 text-xs text-muted-foreground transition-colors hover:border-foreground/40 hover:text-foreground"
        >
          <FolderPlus className="size-3" />
          <span>{newFolderLabel}</span>
        </button>
      )}
    </div>
  );
}

function FolderPill({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        'inline-flex h-7 items-center rounded-full border px-2.5 text-xs transition-colors',
        active
          ? 'border-foreground/30 bg-foreground/10 font-medium text-foreground'
          : 'border-border/60 bg-background/70 text-muted-foreground hover:border-border hover:text-foreground',
      )}
    >
      {children}
    </button>
  );
}

function EditCommandDialog({
  command,
  folders,
  onClose,
  onSave,
}: {
  command: SavedCommand;
  folders: CollectionFolder[];
  onClose: () => void;
  onSave: (
    patch: Partial<Pick<SavedCommand, 'title' | 'query' | 'dimension' | 'folderId'>>,
  ) => void;
}) {
  const { t } = useTranslation();
  const [title, setTitle] = useState(command.title);
  const [dimension, setDimension] = useState<SearchDimension>(command.dimension);
  const [query, setQuery] = useState(command.query);
  const [folderId, setFolderId] = useState<string>(command.folderId ?? '__none__');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !query.trim()) return;
    onSave({
      title: title.trim(),
      dimension,
      query: query.trim(),
      folderId: folderId === '__none__' ? null : folderId,
    });
  };

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-lg">
        <form onSubmit={handleSubmit} className="space-y-4">
          <DialogHeader>
            <DialogTitle>{t('savedView.editModalTitle')}</DialogTitle>
            <DialogDescription>{t('savedView.editModalDesc')}</DialogDescription>
          </DialogHeader>

          <div className="space-y-3">
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-muted-foreground">
                {t('savedView.fieldTitle')}
              </label>
              <Input
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                autoFocus
                className="text-xs"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-muted-foreground">
                  {t('savedView.fieldDimension')}
                </label>
                <Select
                  value={dimension}
                  onValueChange={(val) => {
                    if (val) setDimension(val as SearchDimension);
                  }}
                >
                  <SelectTrigger className="h-8 w-full text-xs">
                    <SelectValue>{t(`tabs.${dimension}`)}</SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="repositories">{t('tabs.repositories')}</SelectItem>
                    <SelectItem value="issues">{t('tabs.issues')}</SelectItem>
                    <SelectItem value="users">{t('tabs.users')}</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-medium text-muted-foreground">
                  {t('savedView.fieldFolder')}
                </label>
                <Select
                  value={folderId}
                  onValueChange={(val) => setFolderId(val ?? '__none__')}
                >
                  <SelectTrigger className="h-8 w-full text-xs">
                    <SelectValue>
                      {folderId === '__none__'
                        ? t('savedView.uncategorized')
                        : folders.find((f) => f.id === folderId)?.name ??
                          t('savedView.uncategorized')}
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="__none__">{t('savedView.uncategorized')}</SelectItem>
                    {folders.map((folder) => (
                      <SelectItem key={folder.id} value={folder.id}>
                        {folder.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-medium text-muted-foreground">
                {t('savedView.fieldQuery')}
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
            <Button
              type="submit"
              size="sm"
              disabled={!title.trim() || !query.trim()}
            >
              {t('savedView.saveChanges')}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function EditBookmarkDialog({
  item,
  folders,
  onClose,
  onSave,
}: {
  item: BookmarkedItem;
  folders: CollectionFolder[];
  onClose: () => void;
  onSave: (patch: Partial<Pick<BookmarkedItem, 'folderId' | 'note' | 'tags'>>) => void;
}) {
  const { t } = useTranslation();
  const [folderId, setFolderId] = useState<string>(item.folderId ?? '__none__');
  const [note, setNote] = useState(item.note ?? '');
  const [tagsInput, setTagsInput] = useState((item.tags ?? []).join(', '));

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const parsedTags = Array.from(
      new Set(
        tagsInput
          .split(/[,，]/)
          .map((s) => s.trim())
          .filter(Boolean),
      ),
    );
    onSave({
      folderId: folderId === '__none__' ? null : folderId,
      note: note.trim(),
      tags: parsedTags,
    });
  };

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-lg">
        <form onSubmit={handleSubmit} className="space-y-4">
          <DialogHeader>
            <DialogTitle>{t('bookmarksView.editModalTitle')}</DialogTitle>
            <DialogDescription>{item.title}</DialogDescription>
          </DialogHeader>

          <div className="space-y-3">
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-muted-foreground">
                {t('bookmarksView.fieldFolder')}
              </label>
              <Select
                value={folderId}
                onValueChange={(val) => setFolderId(val ?? '__none__')}
              >
                <SelectTrigger className="h-8 w-full text-xs">
                  <SelectValue>
                    {folderId === '__none__'
                      ? t('bookmarksView.uncategorized')
                      : folders.find((f) => f.id === folderId)?.name ??
                        t('bookmarksView.uncategorized')}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="__none__">
                    {t('bookmarksView.uncategorized')}
                  </SelectItem>
                  {folders.map((folder) => (
                    <SelectItem key={folder.id} value={folder.id}>
                      {folder.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-medium text-muted-foreground">
                {t('bookmarksView.fieldNote')}
              </label>
              <textarea
                value={note}
                onChange={(e) => setNote(e.target.value)}
                rows={3}
                placeholder={t('bookmarksView.fieldNotePlaceholder')}
                className="w-full rounded-lg border border-input bg-transparent px-3 py-2 text-xs text-foreground outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 dark:bg-input/30"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-medium text-muted-foreground">
                {t('bookmarksView.fieldTags')}
              </label>
              <Input
                value={tagsInput}
                onChange={(e) => setTagsInput(e.target.value)}
                placeholder={t('bookmarksView.fieldTagsPlaceholder')}
                className="text-xs"
              />
            </div>
          </div>

          <DialogFooter>
            <Button type="button" variant="ghost" size="sm" onClick={onClose}>
              {t('commandBar.cancel')}
            </Button>
            <Button type="submit" size="sm">
              {t('bookmarksView.saveChanges')}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
