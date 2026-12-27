// How many files each commit changed, for the whole loaded history. This compares trees
// and never opens a file, so it is roughly ten times faster than counting lines and works
// in clones that left file contents out (--filter=blob:none).
import { git } from './runner';
import type { Repo } from './repository';

export interface SizedCommit { hash: string; parents: string[]; shallow?: boolean }

const BATCH = 2000;

/** Reads `diff-tree --stdin -z --name-status`: a commit id, then a status letter and a
 *  path for each file. Paths are skipped by position, so none can pass for a commit id. */
export function countFiles(out: Buffer, into: Map<string, number>): void {
  let hash = '', n = 0;
  for (let i = 0; i < out.length;) {
    let end = out.indexOf(0, i);
    if (end < 0) end = out.length;
    if (end - i >= 40) {
      if (n) into.set(hash, n);
      hash = out.toString('latin1', i, end);
      n = 0;
    } else {
      n++;
      end = out.indexOf(0, end + 1);
      if (end < 0) end = out.length;
    }
    i = end + 1;
  }
  if (n) into.set(hash, n);
}

/** Files changed per commit, or null when Git could not say (for instance a clone without
 *  its trees) or the signal stopped it. Commits that changed nothing have no entry. Nor do
 *  merges, whose work is already counted on the branch, or the boundary of a shallow clone,
 *  whose real parent is unknown. */
export async function loadSizes(repo: Repo, commits: SizedCommit[], signal?: AbortSignal): Promise<Map<string, number> | null> {
  const want = commits.filter((c) => c.parents.length < 2 && !c.shallow).map((c) => c.hash);
  const sizes = new Map<string, number>();
  for (let i = 0; i < want.length; i += BATCH) {
    if (signal?.aborted) return null;
    const out = await git(['diff-tree', '--stdin', '--root', '-r', '-z', '--no-renames', '--name-status'], {
      cwd: repo.root, input: want.slice(i, i + BATCH).join('\n') + '\n', allowFail: true, signal,
    });
    if (!out) return null;
    countFiles(out, sizes);
  }
  return sizes;
}
