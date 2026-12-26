type OrderedRow = { id: string; display_order: number };
export type ReorderArgs = {
  p_profile_id: string;
  p_expected_ids: string[];
  p_ordered_ids: string[];
};

/** The server compares the original displayed order and commits one complete permutation. */
export async function reorderRows(
  profileId: string | undefined,
  ordered: OrderedRow[],
  rpc: (args: ReorderArgs) => PromiseLike<{ error: unknown }>,
): Promise<void> {
  if (!profileId) throw new Error("Profile required.");
  const original = [...ordered].sort(
    (a, b) => a.display_order - b.display_order || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0),
  );
  const { error } = await rpc({
    p_profile_id: profileId,
    p_expected_ids: original.map((row) => row.id),
    p_ordered_ids: ordered.map((row) => row.id),
  });
  if (error) throw new Error("Could not save order. Reload and try again.");
}
