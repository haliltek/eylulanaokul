#!/usr/bin/env bash
# Yayin aracisini sunucuya (host) kurar. Bir kez calistirilir; tekrar calistirmak guvenlidir (guncelleme).
#   cd /opt/anaokulu && bash bin/install-deploy-agent.sh
set -euo pipefail
cd /opt/anaokulu
command -v python3 >/dev/null || { echo "HATA: python3 gerekli"; exit 1; }

# 1) Gizli anahtar (.env)
if ! grep -q '^DEPLOY_AGENT_TOKEN=.\+' .env 2>/dev/null; then
  sed -i '/^DEPLOY_AGENT_TOKEN=/d' .env 2>/dev/null || true
  printf 'DEPLOY_AGENT_TOKEN=%s\n' "$(python3 -c 'import secrets;print(secrets.token_hex(32))')" >> .env
  echo "yeni gizli anahtar .env dosyasina yazildi"
fi
chmod 600 .env || true

# 2) Aracı dosyalari (git dal degisiminden etkilenmesin diye ayri klasore kopyalanir)
mkdir -p /opt/anaokulu-agent /var/lib/anaokulu-agent
cp bin/deploy-agent.py /opt/anaokulu-agent/agent.py
chmod 700 /opt/anaokulu-agent/agent.py

# 3) systemd servisi
cat > /etc/systemd/system/anaokulu-agent.service <<'UNIT'
[Unit]
Description=Anaokulu yayin aracisi
After=network.target docker.service

[Service]
ExecStart=/usr/bin/python3 /opt/anaokulu-agent/agent.py
Restart=always
RestartSec=3
User=root

[Install]
WantedBy=multi-user.target
UNIT
systemctl daemon-reload
systemctl enable anaokulu-agent >/dev/null 2>&1
systemctl restart anaokulu-agent
sleep 1
systemctl is-active anaokulu-agent && echo "Yayin aracisi calisiyor (8790, yalnizca ozel/Docker agindan erisilir)."
echo "Sonraki adim: siteyi yeniden baslatin ki gizli anahtari alsin:  cd /opt/anaokulu && docker compose up -d"
