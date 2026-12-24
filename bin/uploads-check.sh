#!/usr/bin/env bash
# Yuklenen dosya kontrolu: Medya Kutuphanesi ve iceriklerdeki /uploads/ adresleri diskte ve web uzerinde var mi?
# Kullanim:  cd /opt/anaokulu && bash bin/uploads-check.sh
cd /opt/anaokulu
echo "=== uploads klasoru ==="; ls -la uploads | head -40; echo "toplam dosya: $(find uploads -type f | wc -l)"
echo; echo "=== icerikte gecen /uploads/ adresleri ==="
python3 - <<'PY'
import json,re,os,urllib.request
raw=open('data/cms-store.json',encoding='utf-8').read()
urls=sorted(set(re.findall(r'/uploads/[^"\\\s)]+',raw)))
miss=0
for u in urls:
    disk=os.path.exists('.'+u)
    try:
        code=urllib.request.urlopen('http://127.0.0.1:8089'+u,timeout=10).status
    except Exception as e:
        code=getattr(e,'code','ERR')
    flag='' if disk and code==200 else '   <-- SORUN'
    if flag: miss+=1
    print(f"disk={'var' if disk else 'YOK':4} web={code} {u}{flag}")
print(f"\n{len(urls)} adres, {miss} sorunlu")
PY
