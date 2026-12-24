#!/usr/bin/env bash
# Yayin aracisi tarafindan calistirilir (elle de calisabilir).
#   deploy-run.sh deploy <dal>   : dali sunucuya alir, derler, saglik kontrolu yapar; basarisizsa onceki surume doner
#   deploy-run.sh rollback       : bir onceki surume doner
set -uo pipefail
cd /opt/anaokulu
MODE="${1:-}"; REF="${2:-}"
STATE=/var/lib/anaokulu-agent
mkdir -p "$STATE"
if docker compose version >/dev/null 2>&1; then DC="docker compose"; else DC="docker-compose"; fi
say() { echo "[$(date +%H:%M:%S)] $*"; }

health() {
  local code=000
  for i in $(seq 1 40); do
    code=$(curl -s -o /dev/null -w '%{http_code}' http://127.0.0.1:8089/ || true)
    [ "$code" = "200" ] && break
    sleep 3
  done
  [ "$code" = "200" ] || return 1
  for p in /iletisim /kayit-ve-basvuru /blog /api/health; do
    c=$(curl -s -o /dev/null -w '%{http_code}' "http://127.0.0.1:8089$p" || true)
    say "kontrol $p -> $c"
    [ "$c" = "200" ] || return 1
  done
  return 0
}

build_up() {
  $DC up -d --build || return 1
  $DC exec -T anaokulu_web nginx -s reload >/dev/null 2>&1 || $DC restart anaokulu_web >/dev/null 2>&1 || true
  health
}

backup() {
  mkdir -p /root/backup-anaokulu
  [ -f data/cms-store.json ] && cp data/cms-store.json "/root/backup-anaokulu/cms-store-$(date +%F-%H%M).json" && say "icerik yedegi alindi"
  ls -1t /root/backup-anaokulu | tail -n +30 | while read -r f; do rm -f "/root/backup-anaokulu/$f"; done
}

if [ -n "$(git status --porcelain --untracked-files=no)" ]; then
  say "HATA: sunucuda commit edilmemis degisiklik var:"; git status --short --untracked-files=no; exit 3
fi

case "$MODE" in
  deploy)
    [[ "$REF" =~ ^[A-Za-z0-9._/-]{1,100}$ ]] && [[ "$REF" != -* ]] && [[ "$REF" != *..* ]] || { say "HATA: gecersiz dal adi"; exit 3; }
    PREV=$(git rev-parse HEAD)
    echo "$PREV" > "$STATE/prev"
    say "onceki surum: ${PREV:0:7}"
    backup
    say "dal indiriliyor: $REF"
    git fetch origin "$REF" || { say "HATA: dal indirilemedi"; exit 4; }
    git checkout -q --detach FETCH_HEAD || { say "HATA: dal alinamadi"; exit 4; }
    say "yeni surum: $(git rev-parse --short HEAD) - derleniyor (birkac dakika surebilir)"
    if build_up; then say "TAMAM: yeni surum yayinda"; exit 0; fi
    say "HATA: yeni surum calismadi, onceki surume donuluyor"
    git checkout -q --detach "$PREV"
    if build_up; then say "Onceki surum geri yuklendi (site calisiyor)"; else say "UYARI: onceki surum de dogrulanamadi, sunucuyu kontrol edin"; fi
    exit 2
    ;;
  rollback)
    [ -f "$STATE/prev" ] || { say "HATA: donulecek surum kaydi yok"; exit 4; }
    TARGET=$(cat "$STATE/prev"); CUR=$(git rev-parse HEAD)
    say "geri donuluyor: ${CUR:0:7} -> ${TARGET:0:7}"
    backup
    git checkout -q --detach "$TARGET" || { say "HATA: surum bulunamadi"; exit 4; }
    echo "$CUR" > "$STATE/prev"
    if build_up; then say "TAMAM: onceki surum yayinda"; exit 0; fi
    say "HATA: geri donus dogrulanamadi"; exit 2
    ;;
  *) say "kullanim: deploy-run.sh deploy <dal> | rollback"; exit 64 ;;
esac
