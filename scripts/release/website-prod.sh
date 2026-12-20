#!/usr/bin/env bash
# PRODUCTION release: the 2zero9 company website at https://www.2zero9.com.au (the root 2zero9.com.au redirects to www). Region ap-southeast-2 ONLY.
#   --dry-run (default) read-only.   --go  release (owner approval: "approve website release"; also type RELEASE or set CONFIRM=RELEASE).
# Creates, all NEW (nothing existing is changed):
#   - an Amplify app "2zero9-website" in ap-southeast-2, deployed from dist/ (built here with npm run build:production; no trackers, no cookies, no forms)
#   - the custom domain www.2zero9.com.au and 2zero9.com.au on that app. Amplify issues and renews the HTTPS certificate itself, exactly as it
#     does for food., fooddriver., foodadmin. and restaurant. I do not create any certificate or resource outside ap-southeast-2.
#   - Route 53 records, ADDED only: www (CNAME), the root (A alias to Amplify's CloudFront), and the certificate validation CNAME if it is not already there.
# NEVER touched: the root MX, SPF/TXT (Microsoft 365), _dmarc, _domainkey, mail. (Amazon SES), food., foodadmin., fooddriver., restaurant., restregistration.,
#   ride., parcel., truck. and every app, Lambda, API, table and secret.
# Rollback (also automatic on a failed check): deletes exactly the DNS records this run added, the domain association and the app.
set -uo pipefail
MODE=${1:---dry-run}; [ "$MODE" = --dry-run ] || [ "$MODE" = --go ] || { echo "usage: $0 [--dry-run|--go]"; exit 2; }
REGION=ap-southeast-2; export AWS_REGION=$REGION AWS_DEFAULT_REGION=$REGION AWS_PAGER=""
APP_NAME=2zero9-website; DOMAIN=2zero9.com.au; WWW=www.2zero9.com.au; ZONE=Z070620615L0X9TRE7ALW; CF_ZONE=Z2FDTNDATAQYW2; ACCOUNT=693290004559
B=${BACKUP_DIR:-/projects/sandbox/private/website-prod-release}
mkdir -p "$B" 2>/dev/null
HERE=$(cd "$(dirname "$0")/../.." && pwd); cd "$HERE"
awsr(){ command aws --region $REGION "$@"; }
F=0; k(){ if [ "$2" = "$3" ]; then echo "  PASS  $1 [$3]"; else echo "  FAIL  $1: expected '$2', got '$3'"; F=$((F+1)); fi; }
c(){ curl -s -o /dev/null -w '%{http_code}' --max-time 25 "$@"; }
zone_json(){ awsr route53 list-resource-record-sets --hosted-zone-id $ZONE --output json; }
has_rec(){ zone_json | python3 -c "import json,sys;n,t=sys.argv[1],sys.argv[2];print('yes' if any(r['Name']==n and r['Type']==t for r in json.load(sys.stdin)['ResourceRecordSets']) else 'no')" "$1" "$2"; }
app_id(){ awsr amplify list-apps --query "apps[?name=='$APP_NAME'].appId|[0]" --output text | sed 's/None//'; }

echo "== $MODE  $(date -u +%FT%TZ)  account $(awsr sts get-caller-identity --query Account --output text)  region $REGION"
echo "-- 1. DNS and AWS are as expected"
k "account" $ACCOUNT "$(awsr sts get-caller-identity --query Account --output text)"
k "hosted zone is $DOMAIN" "$DOMAIN." "$(awsr route53 get-hosted-zone --id $ZONE --query HostedZone.Name --output text)"
k "root has no A record yet" no "$(has_rec $DOMAIN. A)"
k "root has no AAAA record yet" no "$(has_rec $DOMAIN. AAAA)"
k "www has no record yet" no "$(has_rec $WWW. CNAME)$(has_rec $WWW. A | sed 's/no//')"
k "root MX (Microsoft 365) is present" yes "$(has_rec $DOMAIN. MX)"
k "root TXT (Microsoft 365) is present" yes "$(has_rec $DOMAIN. TXT)"
k "no website app exists yet" "" "$(app_id)"
k "Amazon SES sending identity is still verified" "True/SUCCESS" "$(awsr sesv2 get-email-identity --email-identity $DOMAIN --query '[VerifiedForSendingStatus,DkimAttributes.Status]' --output text | tr '\t' '/')"
for h in food fooddriver foodadmin restaurant; do k "$h.$DOMAIN is up" 200 "$(c https://$h.$DOMAIN/)"; done
echo "-- 2. the site build"
git fetch -q origin main
k "working copy is clean" 0 "$(git status --porcelain | grep -vc '^??')"
k "this commit is on main" yes "$(git merge-base --is-ancestor HEAD origin/main && echo yes || echo no-merge-the-PR-first)"
k "production build succeeds (legal links configured)" 0 "$(npm run build:production >"$B.build.log" 2>&1; echo $?)"
k "tests pass (pages, links, assets)" 0 "$(npm test >"$B.test.log" 2>&1; echo $?)"
k "12 pages built" 12 "$(find dist -name '*.html' | wc -l)"
k "robots.txt allows indexing and names the www sitemap" 2 "$(grep -c -e '^Allow: /' -e 'Sitemap: https://www.2zero9.com.au/sitemap.xml' dist/robots.txt)"
k "no Terms or Refunds links to blank pages" 0 "$(grep -rlE '/legal/#(terms|refunds)' dist | wc -l)"
k "no trackers, no external scripts or fonts" 0 "$(grep -rliE 'googletagmanager|google-analytics|fonts\.googleapis|facebook|<script[^>]+src=.https?://' dist | wc -l)"
k "no inline scripts or styles (so the strict security policy works)" 0 "$( (grep -rlF '<style' dist --include=*.html; grep -rlF 'style="' dist --include=*.html; grep -rlF 'onclick=' dist --include=*.html; grep -rlE '<script>' dist --include=*.html) | sort -u | wc -l)"
BAD=0; for u in $(grep -rhoE 'href="https://[^"]+"' dist --include=*.html | sed 's/href="//;s/"$//' | grep -v '^https://www.2zero9.com.au/' | sort -u); do s=$(c "$u"); case "$s" in 200|301|302) ;; *) echo "    link problem: $u -> $s"; BAD=1;; esac; done
k "every outside link answers" 0 $BAD
mkdir -p "$B"; chmod 700 "$B"; (cd dist && rm -f "$B/site.zip" && zip -qr "$B/site.zip" . -x '.*')
k "site zip is small (under 5 MB)" yes "$([ "$(stat -c %s "$B/site.zip")" -lt 5000000 ] && echo yes || echo no)"
zone_json > "$B/zone-before.json"; chmod 600 "$B"/*
if [ "$MODE" = --dry-run ]; then echo; [ $F -eq 0 ] && echo "DRY RUN OK: nothing was changed." || echo "DRY RUN found $F problem(s). Nothing was changed."; exit $F; fi
[ $F -eq 0 ] || { echo "STOP: checks failed, nothing changed"; exit 1; }
if [ "${CONFIRM:-}" != RELEASE ]; then read -r -p "Type RELEASE to change production in $REGION: " ANS; [ "$ANS" = RELEASE ] || { echo "Not confirmed. Nothing changed."; exit 1; }; fi

APP=""; ASSOC=0; ADDED=()
r53(){  # r53 ACTION NAME TYPE JSON-for-rest   (builds and sends one change; records the inverse for rollback)
  python3 - "$@" > "$B/change.$$.json" <<'PY'
import json, sys
action, name, typ, body = sys.argv[1:5]
rr = {'Name': name, 'Type': typ}; rr.update(json.loads(body))
print(json.dumps({'Comment': '2zero9 website release', 'Changes': [{'Action': action, 'ResourceRecordSet': rr}]}))
PY
  id=$(awsr route53 change-resource-record-sets --hosted-zone-id $ZONE --change-batch file://$B/change.$$.json --query ChangeInfo.Id --output text) || return 1
  awsr route53 wait resource-record-sets-changed --id $id
  [ "$1" = CREATE ] && { sed 's/"CREATE"/"DELETE"/' "$B/change.$$.json" > "$B/undo.${#ADDED[@]}.json"; ADDED+=("$B/undo.${#ADDED[@]}.json"); }
  rm -f "$B/change.$$.json"; }
rollback(){ echo "!! ROLLING BACK"
  for f in "${ADDED[@]}"; do awsr route53 change-resource-record-sets --hosted-zone-id $ZONE --change-batch file://$f --query ChangeInfo.Status --output text && echo "  removed a DNS record I added"; done
  [ $ASSOC = 1 ] && { awsr amplify delete-domain-association --app-id "$APP" --domain-name $DOMAIN >/dev/null && echo "  removed the domain association"; }
  [ -n "$APP" ] && { awsr amplify delete-app --app-id "$APP" >/dev/null && echo "  removed the app"; }
  echo "  DNS records now: $(zone_json | python3 -c 'import json,sys;print(len(json.load(sys.stdin)["ResourceRecordSets"]))') (was $(python3 -c "import json;print(len(json.load(open('$B/zone-before.json'))['ResourceRecordSets']))"))"; }

echo "-- 3. Amplify app and site"
cat > "$B/rules.json" <<JSON
[{"source":"https://$DOMAIN","target":"https://$WWW","status":"301"},{"source":"/<*>","target":"/404.html","status":"404-200"}]
JSON
cat > "$B/headers.yml" <<'YML'
customHeaders:
  - pattern: '**'
    headers:
      - key: 'Strict-Transport-Security'
        value: 'max-age=31536000; includeSubDomains'
      - key: 'X-Content-Type-Options'
        value: 'nosniff'
      - key: 'X-Frame-Options'
        value: 'DENY'
      - key: 'Referrer-Policy'
        value: 'strict-origin-when-cross-origin'
      - key: 'Permissions-Policy'
        value: 'camera=(), microphone=(), geolocation=()'
      - key: 'Content-Security-Policy'
        value: "default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; font-src 'self'; connect-src 'self'; object-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'"
  - pattern: '**/*.html'
    headers:
      - key: 'Cache-Control'
        value: 'public, max-age=0, must-revalidate'
  - pattern: '/assets/**'
    headers:
      - key: 'Cache-Control'
        value: 'public, max-age=3600'
YML
APP=$(awsr amplify create-app --name $APP_NAME --platform WEB --description "2zero9 company website (www.2zero9.com.au)" --custom-rules file://$B/rules.json --custom-headers "$(cat $B/headers.yml)" --query app.appId --output text) || { rollback; exit 1; }
echo "  app $APP"
awsr amplify create-branch --app-id $APP --branch-name main --stage PRODUCTION --query branch.branchName --output text >/dev/null || { rollback; exit 1; }
DEP=$(awsr amplify create-deployment --app-id $APP --branch-name main --output json) || { rollback; exit 1; }
JOB=$(python3 -c "import json,sys;print(json.loads(sys.argv[1])['jobId'])" "$DEP"); UP=$(python3 -c "import json,sys;print(json.loads(sys.argv[1])['zipUploadUrl'])" "$DEP")
[ "$(curl -s -o /dev/null -w '%{http_code}' --max-time 60 -T "$B/site.zip" "$UP")" = 200 ] || { echo "upload failed"; rollback; exit 1; }
awsr amplify start-deployment --app-id $APP --branch-name main --job-id "$JOB" --query jobSummary.status --output text >/dev/null || { rollback; exit 1; }
for i in $(seq 1 40); do S=$(awsr amplify get-job --app-id $APP --branch-name main --job-id "$JOB" --query job.summary.status --output text); [ "$S" = SUCCEED ] && break; case "$S" in FAILED|CANCELLED) break;; esac; sleep 6; done
k "site deployed" SUCCEED "$S"; [ $F -eq 0 ] || { rollback; exit 1; }
DEFAULT=$(awsr amplify get-app --app-id $APP --query app.defaultDomain --output text)
k "site answers on the temporary Amplify address" 200 "$(c https://main.$DEFAULT/)"
k "security policy header is set" 1 "$(curl -sI --max-time 20 https://main.$DEFAULT/ | grep -ci '^content-security-policy')"
k "HSTS header is set" 1 "$(curl -sI --max-time 20 https://main.$DEFAULT/ | grep -ci '^strict-transport-security')"
k "inner page /about/ answers" 200 "$(c https://main.$DEFAULT/about/)"
k "inner page /services/food/ answers" 200 "$(c https://main.$DEFAULT/services/food/)"
k "a missing page returns a real 404" 404 "$(c https://main.$DEFAULT/no-such-page/)"
k "the 404 page is the site's own page" yes "$([ "$(curl -s --max-time 20 https://main.$DEFAULT/no-such-page/ | grep -c 'Page not found')" -gt 0 ] && echo yes || echo no)"
k "stylesheet and script load" "200/200" "$(c https://main.$DEFAULT/assets/styles.css)/$(c https://main.$DEFAULT/assets/site.js)"
[ $F -eq 0 ] || { rollback; exit 1; }

echo "-- 4. domain (Amplify issues the HTTPS certificate)"
awsr amplify create-domain-association --app-id $APP --domain-name $DOMAIN --no-enable-auto-sub-domain --sub-domain-settings '[{"prefix":"www","branchName":"main"},{"prefix":"","branchName":"main"}]' >/dev/null || { rollback; exit 1; }; ASSOC=1
for i in $(seq 1 40); do A=$(awsr amplify get-domain-association --app-id $APP --domain-name $DOMAIN --output json); V=$(python3 -c "import json,sys;print(json.loads(sys.argv[1])['domainAssociation'].get('certificateVerificationDNSRecord') or '')" "$A"); [ -n "$V" ] && break; sleep 6; done
echo "  certificate check record: ${V:-none}"
if [ -n "$V" ]; then
  VN=$(echo "$V" | awk '{print $1}'); VT=$(echo "$V" | awk '{print $2}'); VV=$(echo "$V" | awk '{print $3}')
  if [ "$(has_rec "$VN" CNAME)" = no ]; then r53 CREATE "$VN" "$VT" "{\"TTL\":300,\"ResourceRecords\":[{\"Value\":\"$VV\"}]}" || { rollback; exit 1; }; echo "  added the certificate check record"
  else
    SAME=$(zone_json | python3 -c "import json,sys;n,v=sys.argv[1],sys.argv[2].rstrip('.');print('yes' if any(r['Name']==n and r['Type']=='CNAME' and any(x['Value'].rstrip('.')==v for x in r.get('ResourceRecords',[])) for r in json.load(sys.stdin)['ResourceRecordSets']) else 'no')" "$VN" "$VV")
    k "an existing certificate check record already has the same value (left as it is)" yes "$SAME"; [ $F -eq 0 ] || { rollback; exit 1; }
  fi
fi
for i in $(seq 1 60); do A=$(awsr amplify get-domain-association --app-id $APP --domain-name $DOMAIN --output json); P=$(python3 - "$A" <<'PY'
import json, sys
d = json.loads(sys.argv[1])['domainAssociation']
recs = {(s['subDomainSetting'].get('prefix') or ''): (s.get('dnsRecord') or '') for s in d['subDomains']}   # the root has an empty prefix, which Amplify may leave out
w, r = recs.get('www', ''), recs.get('', '')
print(('' if 'pending' in w or 'pending' in r else w + '|' + r) if (w and r) else '|')   # wait until Amplify has filled in both addresses
PY
); WR=${P%%|*}; RR=${P##*|}; [ -n "$WR" ] && [ -n "$RR" ] && break; sleep 10; done
echo "  www record: $WR"; echo "  root record: $RR"
WT=$(echo "$WR" | awk '{print $3}'); RT=$(echo "$RR" | awk '{print $NF}')
[ -n "$WT" ] && [ -n "$RT" ] || { echo "Amplify did not give the website addresses"; rollback; exit 1; }
# Amplify adds the www and root records itself when the domain is in this account's Route 53. Give it a minute, then check them; add only what is missing.
for i in $(seq 1 12); do [ "$(has_rec $WWW. CNAME)" = yes ] && [ "$(has_rec $DOMAIN. A)" = yes ] && break; sleep 5; done
rec_value(){ zone_json | python3 -c "
import json, sys
n, t = sys.argv[1], sys.argv[2]
for r in json.load(sys.stdin)['ResourceRecordSets']:
    if r['Name'] == n and r['Type'] == t:
        print((r.get('AliasTarget', {}).get('DNSName') or ','.join(x['Value'] for x in r.get('ResourceRecords', []))).rstrip('.').lower())
" "$1" "$2"; }
if [ "$(has_rec $WWW. CNAME)" = no ]; then r53 CREATE $WWW. CNAME "{\"TTL\":300,\"ResourceRecords\":[{\"Value\":\"$WT\"}]}" || { rollback; exit 1; }; echo "  added www"; else echo "  www was added by Amplify"; fi
if [ "$(has_rec $DOMAIN. A)" = no ]; then r53 CREATE $DOMAIN. A "{\"AliasTarget\":{\"HostedZoneId\":\"$CF_ZONE\",\"DNSName\":\"$RT\",\"EvaluateTargetHealth\":false}}" || { rollback; exit 1; }; echo "  added the root alias"; else echo "  the root record was added by Amplify"; fi
F=0
k "www points at the Amplify distribution" "$(echo $WT | sed 's/\.$//' | tr A-Z a-z)" "$(rec_value $WWW. CNAME)"
k "root points at the Amplify distribution" "$(echo $RT | sed 's/\.$//' | tr A-Z a-z)" "$(rec_value $DOMAIN. A)"
[ $F -eq 0 ] || { rollback; exit 1; }
echo "  waiting for the certificate and the domain (usually 5 to 20 minutes)"
for i in $(seq 1 150); do S=$(awsr amplify get-domain-association --app-id $APP --domain-name $DOMAIN --query domainAssociation.domainStatus --output text); echo "    $(date +%T) $S"; [ "$S" = AVAILABLE ] && break; case "$S" in FAILED) break;; esac; sleep 12; done
F=0; k "domain is available" AVAILABLE "$S"; [ $F -eq 0 ] || { rollback; exit 1; }

echo "-- 5. checks"
for i in $(seq 1 30); do [ "$(c https://$WWW/)" = 200 ] && break; sleep 10; done
k "https://$WWW answers" 200 "$(c https://$WWW/)"
k "page is the 2zero9 website" yes "$([ "$(curl -s --max-time 25 https://$WWW/ | grep -c 'Connecting people')" -gt 0 ] && echo yes || echo no)"
k "robots.txt answers" 200 "$(c https://$WWW/robots.txt)"
k "root redirects to www (301)" 301 "$(c https://$DOMAIN/)"
k "root redirect goes to www" "https://$WWW/" "$(curl -sI --max-time 25 https://$DOMAIN/ | grep -i '^location:' | awk '{print $2}' | tr -d '\r\n')"
for h in food fooddriver foodadmin restaurant; do k "$h.$DOMAIN still up" 200 "$(c https://$h.$DOMAIN/)"; done
zone_json > "$B/zone-after.json"
k "only the expected DNS records changed" "removed=0 changed=0" "$(python3 - "$B/zone-before.json" "$B/zone-after.json" <<'PY'
import json, sys
a = {(r['Name'], r['Type']): r for r in json.load(open(sys.argv[1]))['ResourceRecordSets']}
b = {(r['Name'], r['Type']): r for r in json.load(open(sys.argv[2]))['ResourceRecordSets']}
print('removed=%d changed=%d' % (len([x for x in a if x not in b]), len([x for x in a if x in b and a[x] != b[x]])))
PY
)"
for t in MX TXT; do k "root $t record unchanged" "$(python3 -c "import json;print(sorted(str(r.get('ResourceRecords')) for r in json.load(open('$B/zone-before.json'))['ResourceRecordSets'] if r['Name']=='$DOMAIN.' and r['Type']=='$t'))")" "$(python3 -c "import json;print(sorted(str(r.get('ResourceRecords')) for r in json.load(open('$B/zone-after.json'))['ResourceRecordSets'] if r['Name']=='$DOMAIN.' and r['Type']=='$t'))")"; done
k "Amazon SES sending identity still verified" "True/SUCCESS" "$(awsr sesv2 get-email-identity --email-identity $DOMAIN --query '[VerifiedForSendingStatus,DkimAttributes.Status]' --output text | tr '\t' '/')"
[ $F -eq 0 ] || { rollback; exit 1; }
echo; echo "RELEASED. https://$WWW (app $APP). Backups and DNS snapshots in $B."
echo "Next: use https://$WWW as the Marketing URL and the support page in the store listings."
