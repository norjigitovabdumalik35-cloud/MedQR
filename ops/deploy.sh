#!/usr/bin/env bash
# Run as the MedQR service owner. Each apply prints its rollback snapshot.
set -euo pipefail

ops_dir=$(cd -- "$(dirname -- "$0")" && pwd)
store=/home/yoqub/.local/share/medqr
config="$HOME/.config/medqr/nginx.conf"
unit="$HOME/.config/systemd/user/medqr.service"

usage() { echo "Usage: bash deploy.sh apply SITE | rollback SNAPSHOT" >&2; exit 2; }
[[ $# == 2 && $HOME == /home/yoqub ]] || usage
if [[ $1 == apply || ( $1 == rollback && $2 =~ ^change\.[a-zA-Z0-9_-]+$ && -f $store/deployments/$2/ai-deploy.json ) ]]; then
    exec python3 -B "$ops_dir/deploy_ai.py" "$@"
fi
if [[ -f $store/ai-active.json ]]; then
    echo "Roll back the active simulator release before selecting an earlier atlas-only snapshot." >&2
    exit 1
fi
mkdir -p "$store/deployments"
exec 9>"$store/deploy.lock"
flock 9

replace() {
    local source=$1 destination=$2 new
    new=$(mktemp "$(dirname "$destination")/.medqr-install.XXXXXX")
    install -m 0644 "$source" "$new"
    mv -fT "$new" "$destination"
}

restore() {
    local snapshot=$1 previous
    previous=$(cat "$snapshot/previous")
    if [[ -n $previous ]]; then
        python3 "$ops_dir/release.py" --store "$store" activate "$previous"
    fi
    replace "$snapshot/nginx.conf" "$config"
    replace "$snapshot/medqr.service" "$unit"
    systemctl --user daemon-reload
    systemctl --user kill --kill-who=main -s HUP medqr.service
    if [[ -z $previous && -L $store/current ]]; then
        unlink "$store/current"
    fi
}

# The previous atlas release format remains restorable after an AI rollback.
[[ $1 == rollback ]] || usage
[[ $2 =~ ^change\.[a-zA-Z0-9]+$ ]] || usage
snapshot="$store/deployments/$2"
[[ -f $snapshot/release && -L $store/current ]] || { echo "No active matching deployment." >&2; exit 1; }
[[ $(basename "$(readlink "$store/current")") == "$(cat "$snapshot/release")" ]] || {
    echo "The active release has changed. Select its matching rollback snapshot." >&2; exit 1;
}
sha256sum --check --status "$snapshot/installed.sha256" || {
    echo "The installed MedQR config or unit changed since this deployment." >&2; exit 1;
}
restore "$snapshot"
echo "Restored $2"
