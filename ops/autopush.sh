#!/usr/bin/env bash
# Run from the MedQR working copy as its owner.
set -euo pipefail
export GIT_TERMINAL_PROMPT=0
cd "$(git rev-parse --show-toplevel)"
git_dir=$(git rev-parse --absolute-git-dir)
exec 9>"$git_dir/medqr-sync.lock"
flock -n 9 || exit 0
[[ $(git symbolic-ref --short -q HEAD) == main ]] || exit 0
for pending in rebase-merge rebase-apply MERGE_HEAD CHERRY_PICK_HEAD REVERT_HEAD BISECT_LOG sequencer index.lock; do
    [[ ! -e "$git_dir/$pending" ]] || exit 0
done

git add -A -- .
if ! git diff --cached --quiet --exit-code; then
    git commit -m "Update MedQR ($(date -u '+%F %T UTC'))"
fi

head=$(git rev-parse HEAD)
upstream=$(git rev-parse -q --verify refs/remotes/origin/main || true)
[[ $head != "$upstream" ]] || exit 0

# Continue recording local edits while GitHub is temporarily unavailable.
retry_file="$git_dir/medqr-next-push"
now=$(date +%s)
if [[ -f $retry_file ]] && (( now < $(<"$retry_file") )); then
    exit 0
fi
if git push --set-upstream origin main; then
    rm -f -- "$retry_file"
else
    echo "$((now + 60))" > "$retry_file"
    exit 1
fi
