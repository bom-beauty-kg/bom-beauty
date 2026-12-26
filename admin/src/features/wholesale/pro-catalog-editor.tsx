import {
  groupProCatalog,
  moveProCatalogGroup,
  moveProCatalogItem,
  orderProCatalog,
  PRO_CATALOG_MAX,
  type AdminMedia,
  type AdminProductRow,
  type ContentValue,
  type ProCatalogItem,
} from '@bom/shared';
import { Dialog } from 'radix-ui';
import { useState, type ReactNode } from 'react';
import { CopyLinkButton } from '@/components/copy-link';
import { Button, CloseIcon, Field, inputClass } from '@/components/ui';
import { FieldError, Panel, textareaClass } from '@/components/ui/editor';
import { ImageSlot, MediaPreview } from '@/components/ui/media';
import { copy } from '@/content/copy';
import { Text } from '@/features/products/product-editor';
import { ProProductPicker } from '@/features/wholesale/pro-product-picker';
import { cn } from '@/lib/utils';

type ProCatalog = ContentValue<'wholesale'>['proCatalog'];

const DESCRIPTION_MAX = 2000;

const blank = (group: string): ProCatalogItem => ({
  id: crypto.randomUUID(),
  name: '',
  group,
  brand: '',
  volume: '',
  description: '',
  imageMediaId: null,
});

/**
 * «Каталог для косметологов» of the wholesale page (owner request 2026-12-25, D57; not in the design): the section's
 * heading and its cards. The list is grouped into sections exactly as the site shows it, and the arrows move a card
 * inside its section or a whole section up and down. A card is typed by hand or copied from a shop product
 * («Выбрать из товаров»). Changes go to the site with the page's «Сохранить».
 */
export function ProCatalogEditor({
  value,
  onChange,
  products,
  media,
  onUploaded,
  errors,
  dirty,
  saving,
  onSave,
}: {
  value: ProCatalog;
  onChange: (next: ProCatalog) => void;
  /** The shop's products, for «Выбрать из товаров». */
  products: AdminProductRow[] | undefined;
  media: (id: string | null) => AdminMedia | null;
  onUploaded: (media: AdminMedia) => void;
  errors: Record<string, string>;
  dirty: boolean;
  saving: boolean;
  onSave: () => void;
}) {
  // The card in the form; `isNew` until «Готово» adds it to the list.
  const [editing, setEditing] = useState<{ item: ProCatalogItem; isNew: boolean } | null>(null);
  const [picking, setPicking] = useState(false);
  const groups = groupProCatalog(value.items);
  const groupNames = groups.map((group) => group.name).filter(Boolean);
  const full = value.items.length >= PRO_CATALOG_MAX;
  const setItems = (items: ProCatalogItem[]) => onChange({ ...value, items: orderProCatalog(items) });
  const failed = Object.keys(errors).some((key) => key.startsWith('proCatalog'));

  const apply = (item: ProCatalogItem) => {
    setItems(
      value.items.some((entry) => entry.id === item.id)
        ? value.items.map((entry) => (entry.id === item.id ? item : entry))
        : [...value.items, item],
    );
    setEditing(null);
  };

  const add = (group = '') => setEditing({ item: blank(group), isNew: true });
  // New cards go to the section the list ends with, typed or copied.
  const lastGroup = groups.at(-1)?.name ?? '';
  const pickButton = (
    <Button variant="outline" onClick={() => setPicking(true)} disabled={full}>
      <BoxIcon />
      {copy.pro.fromProducts}
    </Button>
  );

  return (
    <div className="mt-5 flex max-w-[860px] flex-col gap-4">
      <Panel title={copy.pro.heading} hint={copy.pro.headingHint}>
        <Text label={copy.wholesale.heading} hint={copy.pro.titleHint} error={errors['proCatalog.title']}>
          <input
            value={value.title}
            onChange={(e) => onChange({ ...value, title: e.target.value })}
            className={inputClass}
          />
        </Text>
        <Text label={copy.wholesale.subtitle} error={errors['proCatalog.lead']}>
          <input
            value={value.lead}
            onChange={(e) => onChange({ ...value, lead: e.target.value })}
            className={inputClass}
          />
        </Text>
      </Panel>

      <Panel
        title={copy.pro.items}
        hint={copy.pro.itemsHint}
        aside={
          <span className="flex-none text-sm font-semibold text-muted">
            {copy.pro.count(value.items.length, PRO_CATALOG_MAX)}
          </span>
        }
      >
        {failed && <FieldError error={copy.pro.failed} />}
        {value.items.length === 0 ? (
          <div className="flex flex-col items-center gap-3 rounded-[14px] border border-dashed border-(--color-dashed) px-5 py-9 text-center">
            <span className="text-[15px] font-semibold">{copy.pro.empty}</span>
            <span className="max-w-[420px] text-sm leading-normal text-muted">{copy.pro.emptyHint}</span>
            <div className="mt-1 flex flex-wrap justify-center gap-2">
              <Button onClick={() => add()}>
                <PlusIcon />
                {copy.pro.add}
              </Button>
              {pickButton}
            </div>
          </div>
        ) : (
          <>
            <div className="flex flex-col gap-5">
              {groups.map((group, groupIndex) => (
                <section key={group.name || 'ungrouped'} className="flex flex-col gap-2">
                  {(group.name || groups.length > 1) && (
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="min-w-0 truncate text-[15px] font-semibold">
                        {group.name || copy.pro.noGroup}
                        <span className="ml-1.5 font-normal text-muted">{group.items.length}</span>
                      </h3>
                      {groups.length > 1 && (
                        <span className="flex flex-none gap-1">
                          <IconButton
                            label={copy.pro.groupUp(group.name || copy.pro.noGroup)}
                            disabled={groupIndex === 0}
                            onClick={() => setItems(moveProCatalogGroup(value.items, group.name, -1))}
                          >
                            <ArrowIcon up />
                          </IconButton>
                          <IconButton
                            label={copy.pro.groupDown(group.name || copy.pro.noGroup)}
                            disabled={groupIndex === groups.length - 1}
                            onClick={() => setItems(moveProCatalogGroup(value.items, group.name, 1))}
                          >
                            <ArrowIcon />
                          </IconButton>
                        </span>
                      )}
                    </div>
                  )}
                  <ul className="flex flex-col overflow-hidden rounded-[14px] border border-line">
                    {group.items.map((item, index) => (
                      <li
                        key={item.id}
                        className={cn(
                          'flex items-center gap-3 bg-surface px-3 py-2.5',
                          index > 0 && 'border-t border-line-2',
                        )}
                      >
                        <MediaPreview
                          image={media(item.imageMediaId)?.image}
                          label={copy.media.photo}
                          size={160}
                          className="size-14 flex-none rounded-[10px]"
                        />
                        <button
                          type="button"
                          onClick={() => setEditing({ item, isNew: false })}
                          className="flex min-w-0 flex-1 flex-col gap-0.5 text-left"
                        >
                          <span className="truncate text-[15px] font-semibold">{item.name}</span>
                          <span className="truncate text-[13px] text-muted">
                            {[item.brand, item.volume].filter(Boolean).join(' · ') ||
                              (item.description ? item.description : copy.pro.noDescription)}
                          </span>
                        </button>
                        <span className="flex flex-none items-center gap-1">
                          {group.items.length > 1 && (
                            <>
                              <IconButton
                                label={`${copy.editor.up}: ${item.name}`}
                                disabled={index === 0}
                                onClick={() => setItems(moveProCatalogItem(value.items, item.id, -1))}
                              >
                                <ArrowIcon up />
                              </IconButton>
                              <IconButton
                                label={`${copy.editor.down}: ${item.name}`}
                                disabled={index === group.items.length - 1}
                                onClick={() => setItems(moveProCatalogItem(value.items, item.id, 1))}
                              >
                                <ArrowIcon />
                              </IconButton>
                            </>
                          )}
                          <Button
                            variant="outline"
                            onClick={() => setEditing({ item, isNew: false })}
                            className="hidden h-[38px] px-3.5 text-sm sm:inline-flex"
                          >
                            {copy.pro.edit}
                          </Button>
                        </span>
                      </li>
                    ))}
                  </ul>
                </section>
              ))}
            </div>
            <div className="flex flex-wrap items-center gap-x-2 gap-y-2">
              <Button onClick={() => add(lastGroup)} disabled={full}>
                <PlusIcon />
                {copy.pro.add}
              </Button>
              {pickButton}
              {full && <span className="text-sm text-muted">{copy.pro.full(PRO_CATALOG_MAX)}</span>}
            </div>
          </>
        )}
      </Panel>

      {dirty && (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2.5 rounded-[14px] border border-amber-border bg-amber-soft px-4 py-3"
        >
          <span className="text-sm leading-normal text-amber-ink">{copy.pro.unsaved}</span>
          <Button onClick={onSave} disabled={saving} className="h-10">
            {saving ? copy.editor.saving : copy.editor.save}
          </Button>
        </div>
      )}

      {value.items.length > 0 && (
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2 text-sm text-muted">
          <CopyLinkButton path="/wholesale#pro-catalog" variant="outline">
            {copy.pro.link}
          </CopyLinkButton>
          <span>{copy.pro.linkHint}</span>
        </div>
      )}

      <Dialog.Root open={editing !== null} onOpenChange={(open) => !open && setEditing(null)}>
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 z-[60] bg-[rgba(20,20,43,.4)]" />
          <Dialog.Content
            aria-describedby={undefined}
            className="fixed top-1/2 left-1/2 z-[70] flex max-h-[calc(100dvh-32px)] w-[calc(100%-32px)] max-w-[560px] -translate-1/2 flex-col overflow-y-auto rounded-card bg-surface p-5 shadow-xl sm:p-6"
          >
            {editing && (
              <ItemForm
                key={editing.item.id}
                initial={editing.item}
                isNew={editing.isNew}
                groups={groupNames}
                media={media}
                onUploaded={onUploaded}
                onApply={apply}
                onDelete={() => {
                  setItems(value.items.filter((entry) => entry.id !== editing.item.id));
                  setEditing(null);
                }}
              />
            )}
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>

      <Dialog.Root open={picking} onOpenChange={setPicking}>
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 z-[60] bg-[rgba(20,20,43,.4)]" />
          <Dialog.Content className="fixed top-1/2 left-1/2 z-[70] flex h-[min(680px,calc(100dvh-32px))] w-[calc(100%-32px)] max-w-[560px] -translate-1/2 flex-col overflow-hidden rounded-card bg-surface shadow-xl">
            <ProProductPicker
              products={products}
              items={value.items}
              group={lastGroup}
              onAdd={(item, photo) => {
                if (photo) onUploaded(photo);
                setItems([...value.items, item]);
              }}
            />
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </div>
  );
}

function ItemForm({
  initial,
  isNew,
  groups,
  media,
  onUploaded,
  onApply,
  onDelete,
}: {
  initial: ProCatalogItem;
  isNew: boolean;
  groups: string[];
  media: (id: string | null) => AdminMedia | null;
  onUploaded: (media: AdminMedia) => void;
  onApply: (item: ProCatalogItem) => void;
  onDelete: () => void;
}) {
  const [item, setItem] = useState(initial);
  const [nameError, setNameError] = useState(false);
  const [asking, setAsking] = useState(false);
  const set = (patch: Partial<ProCatalogItem>) => setItem((current) => ({ ...current, ...patch }));

  const done = () => {
    const name = item.name.trim();
    if (!name) return setNameError(true);
    onApply({
      ...item,
      name,
      group: item.group.trim(),
      brand: item.brand.trim(),
      volume: item.volume.trim(),
      description: item.description.trim(),
    });
  };

  return (
    <form
      noValidate
      className="flex flex-col gap-4"
      onSubmit={(event) => {
        event.preventDefault();
        done();
      }}
    >
      <div className="flex items-start justify-between gap-3">
        <Dialog.Title className="text-lg font-semibold">
          {isNew ? copy.pro.newTitle : copy.pro.editTitle}
        </Dialog.Title>
        <Dialog.Close
          aria-label={copy.editor.cancel}
          className="-mt-1 -mr-1.5 flex size-9 flex-none items-center justify-center rounded-full text-muted hover:bg-bg hover:text-ink"
        >
          <CloseIcon />
        </Dialog.Close>
      </div>

      <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
        <div className="flex flex-none flex-col gap-1.5 sm:w-[132px]">
          <span className="text-sm font-semibold">{copy.pro.photo}</span>
          <ImageSlot
            media={media(item.imageMediaId)}
            label={copy.media.photo}
            purpose="content"
            className="w-[132px]"
            onChange={(uploaded) => {
              onUploaded(uploaded);
              set({ imageMediaId: uploaded.id });
            }}
            {...(item.imageMediaId ? { onRemove: () => set({ imageMediaId: null }) } : {})}
          />
          <span className="text-[13px] leading-[1.4] text-muted">{copy.pro.photoHint}</span>
        </div>
        <div className="flex min-w-0 flex-1 flex-col gap-3.5">
          <Field label={copy.pro.name}>
            <input
              value={item.name}
              onChange={(e) => {
                set({ name: e.target.value });
                setNameError(false);
              }}
              maxLength={120}
              autoFocus={isNew}
              placeholder={copy.pro.namePlaceholder}
              aria-invalid={nameError}
              className={cn(inputClass, nameError && 'border-red')}
            />
            <FieldError error={nameError ? copy.validation['pro.name.required'] : undefined} />
          </Field>
          <Field label={copy.pro.group} hint={copy.pro.groupHint}>
            <input
              value={item.group}
              onChange={(e) => set({ group: e.target.value })}
              maxLength={60}
              list="pro-groups"
              autoComplete="off"
              placeholder={copy.pro.groupPlaceholder}
              className={inputClass}
            />
            <datalist id="pro-groups">
              {groups.map((group) => (
                <option key={group} value={group} />
              ))}
            </datalist>
          </Field>
          <div className="grid gap-3.5 sm:grid-cols-2">
            <Field label={copy.pro.brand}>
              <input
                value={item.brand}
                onChange={(e) => set({ brand: e.target.value })}
                maxLength={60}
                className={inputClass}
              />
            </Field>
            <Field label={copy.pro.volume}>
              <input
                value={item.volume}
                onChange={(e) => set({ volume: e.target.value })}
                maxLength={60}
                placeholder={copy.pro.volumePlaceholder}
                className={inputClass}
              />
            </Field>
          </div>
        </div>
      </div>

      <Field
        label={copy.pro.description}
        hint={`${copy.pro.descriptionHint} ${item.description.length} / ${DESCRIPTION_MAX}`}
      >
        <textarea
          value={item.description}
          onChange={(e) => set({ description: e.target.value })}
          maxLength={DESCRIPTION_MAX}
          rows={6}
          className={textareaClass}
        />
      </Field>

      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line pt-4">
        {isNew ? (
          <span />
        ) : asking ? (
          <span className="flex flex-wrap items-center gap-2">
            <span className="text-sm">{copy.pro.deleteAsk}</span>
            <Button variant="danger" onClick={onDelete} className="h-10">
              {copy.editor.delete}
            </Button>
            <Button variant="ghost" onClick={() => setAsking(false)} className="h-10 px-2">
              {copy.editor.cancel}
            </Button>
          </span>
        ) : (
          <Button variant="ghost" onClick={() => setAsking(true)} className="px-0 text-red hover:text-red">
            {copy.pro.delete}
          </Button>
        )}
        {!asking && (
          <span className="flex gap-2">
            <Dialog.Close asChild>
              <Button variant="outline">{copy.editor.cancel}</Button>
            </Dialog.Close>
            <Button type="submit">{isNew ? copy.editor.add : copy.pro.done}</Button>
          </span>
        )}
      </div>
    </form>
  );
}

function IconButton({
  label,
  disabled,
  onClick,
  children,
}: {
  label: string;
  disabled?: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      disabled={disabled}
      onClick={onClick}
      className="flex size-[38px] flex-none items-center justify-center rounded-control border border-input bg-surface text-muted hover:border-input-hover hover:text-ink disabled:cursor-default disabled:opacity-35 disabled:hover:border-input disabled:hover:text-muted"
    >
      {children}
    </button>
  );
}

function ArrowIcon({ up = false }: { up?: boolean }) {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.4"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={cn(up && 'rotate-180')}
    >
      <path d="M12 5v14M6 13l6 6 6-6" />
    </svg>
  );
}

/** A box: the shop's products. */
function BoxIcon() {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M3.5 7.5 12 3l8.5 4.5v9L12 21l-8.5-4.5v-9Z" />
      <path d="M3.5 7.5 12 12l8.5-4.5M12 12v9" />
    </svg>
  );
}

function PlusIcon() {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.6"
      strokeLinecap="round"
      aria-hidden="true"
    >
      <path d="M12 5v14M5 12h14" />
    </svg>
  );
}
