#!/usr/bin/env bash
# PRODUCTION update of the live www.2zero9.com.au site: builds dist/ and deploys it to the EXISTING Amplify app "2zero9-website". Region ap-southeast-2 ONLY.
#   --dry-run (default) builds and checks only.   --go  deploy (needs the owner's approval; also type RELEASE or set CONFIRM=RELEASE).
# Changes only the site files. No DNS, domain, certificate, header or rule changes. A copy of the live files is downloaded first;
# if any check fails after the deploy, that copy is deployed back.
set -uo pipefail
MODE=${1:---dry-run}; [ "$MODE" = --dry-run ] || [ "$MODE" = --go ] || { echo "usage: $0 [--dry-run|--go]"; exit 2; }
REGION=ap-southeast-2; export AWS_REGION=$REGION AWS_DEFAULT_REGION=$REGION AWS_PAGER=""
APP_NAME=2zero9-website; WWW=https://www.2zero9.com.au
B=${BACKUP_DIR:-/projects/sandbox/private/website-update-$(date +%Y%m%d-%H%M%S)}
HERE=$(cd "$(dirname "$0")/../.." && pwd); cd "$HERE"
awsr(){ command aws --region $REGION "$@"; }
F=0; k(){ if [ "$2" = "$3" ]; then echo "  PASS  $1 [$3]"; else echo "  FAIL  $1: expected '$2', got '$3'"; F=$((F+1)); fi; }
c(){ curl -s -o /dev/null -w '%{http_code}' --max-time 25 "$@"; }
mkdir -p "$B"; chmod 700 "$B"
APP=$(awsr amplify list-apps --query "apps[?name=='$APP_NAME'].appId|[0]" --output text | sed 's/None//')

echo "== $MODE  $(date -u +%FT%TZ)  region $REGION"
k "website app exists" yes "$([ -n "$APP" ] && echo yes || echo no)"
k "live site answers" 200 "$(c $WWW/)"
git fetch -q origin main
k "working copy is clean" 0 "$(git status --porcelain | grep -vc '^??')"
k "this commit is on main" yes "$(git merge-base --is-ancestor HEAD origin/main && echo yes || echo no-merge-the-PR-first)"
k "production build succeeds" 0 "$(npm run build:production >"$B/build.log" 2>&1; echo $?)"
k "tests pass" 0 "$(npm test >"$B/test.log" 2>&1; echo $?)"
k "no trackers, no external scripts or fonts" 0 "$(grep -rliE 'googletagmanager|google-analytics|fonts\.googleapis|facebook|<script[^>]+src=.https?://' dist | wc -l)"
k "no inline scripts or styles" 0 "$( (grep -rlF '<style' dist --include=*.html; grep -rlF 'style="' dist --include=*.html; grep -rlF 'onclick=' dist --include=*.html; grep -rlE '<script>' dist --include=*.html) | sort -u | wc -l)"
BAD=0; for u in $(grep -rhoE 'href="https://[^"]+"' dist --include=*.html | sed 's/href="//;s/"$//' | grep -v '^https://www.2zero9.com.au/' | sort -u); do s=$(c "$u"); case "$s" in 200|301|302) ;; *) echo "    link problem: $u -> $s"; BAD=1;; esac; done
k "every outside link answers" 0 $BAD
(cd dist && rm -f "$B/site.zip" && zip -qr "$B/site.zip" . -x '.*')
if [ "$MODE" = --dry-run ]; then echo; [ $F -eq 0 ] && echo "DRY RUN OK: nothing was changed." || echo "DRY RUN found $F problem(s). Nothing was changed."; exit $F; fi
[ $F -eq 0 ] || { echo "STOP: checks failed, nothing changed"; exit 1; }
if [ "${CONFIRM:-}" != RELEASE ]; then read -r -p "Type RELEASE to change production in $REGION: " ANS; [ "$ANS" = RELEASE ] || { echo "Not confirmed. Nothing changed."; exit 1; }; fi

deploy(){  # deploy ZIP -> prints the job status
  local d j u s
  d=$(awsr amplify create-deployment --app-id $APP --branch-name main --output json) || { echo FAILED; return; }
  j=$(python3 -c "import json,sys;print(json.loads(sys.argv[1])['jobId'])" "$d"); u=$(python3 -c "import json,sys;print(json.loads(sys.argv[1])['zipUploadUrl'])" "$d")
  [ "$(curl -s -o /dev/null -w '%{http_code}' --max-time 60 -T "$1" "$u")" = 200 ] || { echo FAILED; return; }
  awsr amplify start-deployment --app-id $APP --branch-name main --job-id "$j" >/dev/null || { echo FAILED; return; }
  for i in $(seq 1 40); do s=$(awsr amplify get-job --app-id $APP --branch-name main --job-id "$j" --query job.summary.status --output text); case "$s" in SUCCEED|FAILED|CANCELLED) break;; esac; sleep 6; done; echo "$s"; }

echo "-- backup of the live site"
LAST=$(awsr amplify list-jobs --app-id $APP --branch-name main --max-items 1 --query 'jobSummaries[0].jobId' --output text)
URL=$(awsr amplify get-job --app-id $APP --branch-name main --job-id "$LAST" --query 'job.steps[?stepName==`DEPLOY`].artifactsUrl|[0]' --output text 2>/dev/null | sed 's/None//')
if [ -n "$URL" ] && curl -s --max-time 60 -o "$B/live-before.zip" "$URL" && unzip -tq "$B/live-before.zip" >/dev/null 2>&1; then echo "  saved the live files (job $LAST)"
else
  # Amplify does not always keep a downloadable copy of manual deployments: rebuild the live files from the commit that is live instead.
  LIVECOMMIT=${LIVE_COMMIT:-$(git rev-parse HEAD~1)}; echo "  no downloadable copy; rebuilding the previous version from commit $LIVECOMMIT"
  rm -rf "$B/prev" && git worktree add -q "$B/prev" "$LIVECOMMIT" && (cd "$B/prev" && npm run build:production >/dev/null 2>&1 && cd dist && zip -qr "$B/live-before.zip" . -x '.*'); git worktree remove --force "$B/prev"
  unzip -tq "$B/live-before.zip" >/dev/null 2>&1 || { echo "STOP: no backup of the live site, nothing changed"; exit 1; }
fi
echo "-- deploy"
S=$(deploy "$B/site.zip"); k "deployed" SUCCEED "$S"
sleep 10; F=0
k "home page answers" 200 "$(c $WWW/)"
for p in /about/ /services/food/ /drive/ /help/ /legal/ /robots.txt /sitemap.xml; do k "$p answers" 200 "$(c $WWW$p)"; done
k "missing page is a 404" 404 "$(c $WWW/no-such-page/)"
k "root still redirects to www" 301 "$(c https://2zero9.com.au/)"
k "security policy header still set" 1 "$(curl -sI --max-time 20 $WWW/ | grep -ci '^content-security-policy')"
k "live home page matches this build" "$(md5sum < dist/index.html | cut -c1-12)" "$(for i in 1 2 3 4 5 6; do h=$(curl -s --max-time 20 -H 'Cache-Control: no-cache' "$WWW/?v=$(date +%s)" | md5sum | cut -c1-12); [ "$h" = "$(md5sum < dist/index.html | cut -c1-12)" ] && break; sleep 10; done; echo $h)"
if [ $F -ne 0 ]; then echo "!! PUTTING THE PREVIOUS SITE BACK"; echo "  $(deploy "$B/live-before.zip")"; exit 1; fi
echo; echo "UPDATED $WWW. Backup of the previous site: $B/live-before.zip"
