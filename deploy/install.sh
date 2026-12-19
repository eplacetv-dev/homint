#!/usr/bin/env bash
# התקנת הומינט על שרת Ubuntu נקי (22.04 / 24.04), כולל HTTPS לדומיין שלכם.
# שימוש (מתוך תיקיית האפליקציה בשרת):   sudo bash deploy/install.sh homint.co.il
# אפשר להריץ שוב בכל עדכון גרסה — הנתונים נשמרים.
set -euo pipefail
DOMAIN="${1:-}"
if [ -z "$DOMAIN" ]; then echo "שימוש: sudo bash deploy/install.sh your-domain.co.il"; exit 1; fi
if [ "$(id -u)" -ne 0 ]; then echo "יש להריץ עם sudo"; exit 1; fi
cd "$(dirname "$0")/.."

echo "› 1/5  Docker"
if ! command -v docker >/dev/null 2>&1; then
  apt-get update -y
  apt-get install -y docker.io docker-compose-v2 || apt-get install -y docker.io docker-compose-plugin
  systemctl enable --now docker
fi
docker compose version >/dev/null

echo "› 2/5  זיכרון לבנייה"
# בנייה של Next.js צריכה ~1.5GB. בשרת קטן מוסיפים swap כדי שלא תיפול.
MEM_MB=$(awk '/MemTotal/ {print int($2/1024)}' /proc/meminfo)
if [ "$MEM_MB" -lt 2000 ] && ! swapon --show | grep -q .; then
  fallocate -l 2G /swapfile && chmod 600 /swapfile && mkswap /swapfile && swapon /swapfile
  grep -q '/swapfile' /etc/fstab || echo '/swapfile none swap sw 0 0' >> /etc/fstab
fi

echo "› 3/5  הגדרות"
if [ ! -f .env.production ]; then
  umask 077
  cat > .env.production <<EOT
APP_URL=https://$DOMAIN
APP_SECRET=$(openssl rand -hex 32)
DEMO_MODE=false
EOT
fi
echo "DOMAIN=$DOMAIN" > .env

echo "› 4/5  חומת אש"
if command -v ufw >/dev/null 2>&1 && ufw status | grep -q "Status: active"; then
  ufw allow 80/tcp >/dev/null; ufw allow 443 >/dev/null
fi

echo "› 5/5  בנייה והפעלה (כמה דקות בפעם הראשונה)"
docker compose up -d --build

SERVER_IP=$(curl -fsS --max-time 5 https://api.ipify.org 2>/dev/null || hostname -I | awk '{print $1}')
DNS_IP=$(getent ahostsv4 "$DOMAIN" | awk 'NR==1{print $1}')
echo
if [ "$DNS_IP" = "$SERVER_IP" ]; then
  echo "✓ הדומיין $DOMAIN מצביע לשרת הזה. האתר: https://$DOMAIN (התעודה מונפקת תוך דקה)"
else
  echo "! הדומיין $DOMAIN עדיין לא מצביע לשרת (כרגע: ${DNS_IP:-אין רשומה})."
  echo "  צרו אצל רשם הדומיין רשומת A:  @  →  $SERVER_IP   (ואם תרצו גם  www  →  $SERVER_IP)"
  echo "  אחרי שה-DNS מתעדכן, Caddy מנפיק HTTPS לבד — אין צורך להריץ שוב."
fi
echo "בינתיים אפשר לבדוק: curl -H 'Host: $DOMAIN' http://$SERVER_IP/api/health"
