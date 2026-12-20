#!/bin/bash
set -euo pipefail
mkdir -p /var/www/taskshop /var/taskshop/uploads
tar -xzf /root/taskshop-new.tgz -C /var/www/taskshop
install -m 600 /root/.env /var/www/taskshop/backend/.env
python3 - <<'PY'
from pathlib import Path
p = Path('/var/www/taskshop/backend/.env')
text = p.read_text()
wanted = {
    'NODE_ENV': 'production',
    'PORT': '5000',
    'HOST': '127.0.0.1',
    'CORS_ORIGIN': 'http://201.18.221.70',
    'PUBLIC_EMAIL_DOMAIN': 'airexpm.com',
    'UPLOAD_DIR': '/var/taskshop/uploads',
}
lines = []
seen = set()
for line in text.splitlines():
    if not line.strip() or line.strip().startswith('#') or '=' not in line:
        lines.append(line)
        continue
    key = line.split('=', 1)[0]
    seen.add(key)
    if key in wanted:
        lines.append(f'{key}={wanted[key]}')
    else:
        lines.append(line)
for key, value in wanted.items():
    if key not in seen:
        lines.append(f'{key}={value}')
p.write_text('\n'.join(lines) + '\n')
print('env_ready')
PY
cd /var/www/taskshop/backend
npm ci --omit=dev
install -m 644 /root/nginx-new-vps.conf /etc/nginx/sites-available/taskshop
ln -sfn /etc/nginx/sites-available/taskshop /etc/nginx/sites-enabled/taskshop
rm -f /etc/nginx/sites-enabled/default
nginx -t
systemctl enable nginx
systemctl reload nginx
if command -v ufw >/dev/null && ufw status | grep -q 'Status: active'; then
  ufw allow OpenSSH
  ufw allow 80/tcp
fi
cd /var/www/taskshop/backend
pm2 start server.js --name taskshop-api
pm2 save
pm2 startup systemd -u root --hp /root >/tmp/pm2-startup.txt || true
bash /tmp/pm2-startup.txt || true
sleep 1
curl -fsS http://127.0.0.1:5000/api/health
echo
pm2 status
rm -f /root/taskshop-new.tgz /root/.env /root/setup-new-vps.sh
echo setup_done
