type SettingsTextDraft = {
  readonly text: string;
  /** Every value the field showed since the first edit, such as saves that may still fail. */
  readonly over: readonly (string | null)[];
};

/**
 * Text typed into the fields of a settings page and not saved yet, by what it is saved to. The
 * page saves a selection's texts before another replaces it, and keeps them if that save fails.
 */
export type SettingsTextDrafts<Key extends string> = Readonly<
  Record<string, Partial<Record<Key, SettingsTextDraft>>>
>;

/** Each field's text, null where nothing is typed, and the patch that saves what changed. */
export function readSettingsTextDrafts<Key extends string>(
  drafts: SettingsTextDrafts<Key> | null,
  targetsKey: string,
  /** Null where the targets differ. */
  saved: Readonly<Record<Key, string | null>>,
) {
  const patch: Partial<Record<Key, string>> = {};
  const typed = (key: Key): string | null => {
    const draft = drafts?.[targetsKey]?.[key];
    // Someone else saved another value meanwhile, and the field now shows that one. A save that
    // reached only some targets leaves them mixed, and keeps the text to save again.
    const replaced = saved[key] !== null && !draft?.over.includes(saved[key]);
    return draft === undefined || replaced ? null : draft.text;
  };
  for (const key of Object.keys(saved) as Key[]) {
    const text = typed(key)?.trim();
    if (text !== undefined && text !== saved[key]) patch[key] = text;
  }
  return { typed, patch };
}

export function withSettingsTextDraft<Key extends string>(
  drafts: SettingsTextDrafts<Key> | null,
  targetsKey: string,
  key: Key,
  edit: { readonly text: string; /** The value it replaces. */ readonly over: string | null },
): SettingsTextDrafts<Key> {
  const texts: Partial<Record<Key, SettingsTextDraft>> = drafts?.[targetsKey] ?? {};
  const over = new Set(texts[key]?.over).add(edit.over);
  return { ...drafts, [targetsKey]: { ...texts, [key]: { text: edit.text, over: [...over] } } };
}

/**
 * Notes the texts of a save, so a server that reports one back late does not count as someone
 * else's change over what was typed since.
 */
export function withSentTexts<Key extends string>(
  drafts: SettingsTextDrafts<Key>,
  targetsKey: string,
  patch: Partial<Record<Key, string>>,
): SettingsTextDrafts<Key> {
  const texts: Partial<Record<Key, SettingsTextDraft>> = { ...drafts[targetsKey] };
  for (const key of Object.keys(patch) as Key[]) {
    const draft = texts[key];
    const sent = patch[key];
    if (draft !== undefined && sent !== undefined) {
      texts[key] = { ...draft, over: [...new Set(draft.over).add(sent)] };
    }
  }
  return { ...drafts, [targetsKey]: texts };
}

/** Drops the texts of `sent` once `patch` is saved, but not one typed while the save ran. */
export function forgetSavedTextDrafts<Key extends string>(
  drafts: SettingsTextDrafts<Key> | null,
  sent: SettingsTextDrafts<Key> | null,
  targetsKey: string,
  patch: Partial<Record<Key, string>>,
): SettingsTextDrafts<Key> | null {
  if (drafts === null) return null;
  const texts: Partial<Record<Key, SettingsTextDraft>> = { ...drafts[targetsKey] };
  for (const key of Object.keys(patch) as Key[]) {
    if (texts[key] === sent?.[targetsKey]?.[key]) delete texts[key];
  }
  return { ...drafts, [targetsKey]: texts };
}

/** Drops what was typed for one selection, as a reset of its settings does. */
export function withoutSettingsTextDrafts<Key extends string>(
  drafts: SettingsTextDrafts<Key> | null,
  targetsKey: string,
): SettingsTextDrafts<Key> | null {
  if (drafts?.[targetsKey] === undefined) return drafts;
  const { [targetsKey]: _discarded, ...others } = drafts;
  return others;
}
