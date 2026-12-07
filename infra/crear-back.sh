#!/bin/bash
# Crea el back de produccion de Play N Seek en el AWS Learner Lab
# Se corre una sola vez desde CloudShell (us-east-1): bash crear-back.sh
#
# EC2 con Docker: API de Node, Dgraph y Caddy
# Caddy da HTTPS con un certificado de Let's Encrypt para <ip-con-guiones>.sslip.io
# y pasa las peticiones (incluido el WebSocket de Socket.IO) a la API en el puerto 3000
# La Elastic IP mantiene la misma direccion aunque la instancia se detenga al terminar la sesion

set -euo pipefail

export AWS_DEFAULT_REGION=us-east-1
SUFIJO=$(date +%s)
ACCOUNT=$(aws sts get-caller-identity --query Account --output text)
REPO_BACK="https://github.com/SergioABC123/Proyecto-Servidor.git"

echo "== Cuenta $ACCOUNT"

# Borra el bucket que quedo del primer intento, ya no se usa
aws s3 rb "s3://playnseek-front-$ACCOUNT" --force >/dev/null 2>&1 && echo "== Bucket viejo borrado" || true

echo "== Elastic IP"
ALLOC_ID=$(aws ec2 allocate-address --domain vpc --query AllocationId --output text)
EIP=$(aws ec2 describe-addresses --allocation-ids "$ALLOC_ID" --query 'Addresses[0].PublicIp' --output text)
HOST_API="${EIP//./-}.sslip.io"
echo "   $EIP -> $HOST_API"

echo "== Security group"
VPC_ID=$(aws ec2 describe-vpcs --filters Name=isDefault,Values=true --query 'Vpcs[0].VpcId' --output text)
SG_ID=$(aws ec2 create-security-group --group-name "playnseek-api-$SUFIJO" \
  --description "Play N Seek API" --vpc-id "$VPC_ID" --query GroupId --output text)
for PUERTO in 22 80 443; do
  aws ec2 authorize-security-group-ingress --group-id "$SG_ID" --protocol tcp --port "$PUERTO" --cidr 0.0.0.0/0 >/dev/null
done

cat > /tmp/user-data.sh <<EOF
#!/bin/bash
set -eux
dnf install -y docker git
systemctl enable --now docker
mkdir -p /usr/local/lib/docker/cli-plugins
curl -sSL https://github.com/docker/compose/releases/download/v2.29.7/docker-compose-linux-x86_64 \
  -o /usr/local/lib/docker/cli-plugins/docker-compose
chmod +x /usr/local/lib/docker/cli-plugins/docker-compose

mkdir -p /opt/playnseek
cd /opt/playnseek
git clone $REPO_BACK Proyecto-Servidor

cat > Caddyfile <<'CADDY'
$HOST_API {
  reverse_proxy localhost:3000
}
CADDY

# La API y Caddy usan la red del host: la API llega a Dgraph en localhost:9080 y Caddy a la API en localhost:3000
cat > docker-compose.yml <<'YML'
services:
  zero:
    image: dgraph/dgraph:latest
    restart: unless-stopped
    volumes:
      - dgraph_data:/dgraph
    ports:
      - "127.0.0.1:5080:5080"
    command: dgraph zero --my=zero:5080
  alpha:
    image: dgraph/dgraph:latest
    restart: unless-stopped
    volumes:
      - dgraph_data:/dgraph
    ports:
      - "127.0.0.1:9080:9080"
    command: dgraph alpha --my=alpha:7080 --zero=zero:5080 --security whitelist=0.0.0.0/0
  api:
    image: node:22
    restart: unless-stopped
    network_mode: host
    working_dir: /app/BACKEND
    volumes:
      - ./Proyecto-Servidor:/app
    env_file: .env
    command: sh -c "npm ci && npm run build && npm start"
    depends_on:
      - alpha
  caddy:
    image: caddy:2
    restart: unless-stopped
    network_mode: host
    volumes:
      - ./Caddyfile:/etc/caddy/Caddyfile
      - caddy_data:/data
volumes:
  dgraph_data:
  caddy_data:
YML

# Trae lo ultimo de main del back y reinicia la API
cat > actualizar.sh <<'SH'
#!/bin/bash
set -e
cd /opt/playnseek/Proyecto-Servidor && git pull
cd /opt/playnseek && docker compose up -d && docker compose restart api
SH
chmod +x actualizar.sh
EOF

echo "== Instancia EC2"
AMI_ID=$(aws ssm get-parameter --name /aws/service/ami-amazon-linux-latest/al2023-ami-kernel-default-x86_64 \
  --query Parameter.Value --output text)
INSTANCIA=$(aws ec2 run-instances --image-id "$AMI_ID" --instance-type t3.medium \
  --key-name vockey --security-group-ids "$SG_ID" \
  --block-device-mappings 'DeviceName=/dev/xvda,Ebs={VolumeSize=20,VolumeType=gp3}' \
  --user-data file:///tmp/user-data.sh \
  --tag-specifications 'ResourceType=instance,Tags=[{Key=Name,Value=playnseek-api}]' \
  --query 'Instances[0].InstanceId' --output text)
aws ec2 wait instance-running --instance-ids "$INSTANCIA"
aws ec2 associate-address --instance-id "$INSTANCIA" --allocation-id "$ALLOC_ID" >/dev/null

cat <<EOF

================ LISTO ================
API_URL=https://$HOST_API
ELASTIC_IP=$EIP
EC2_INSTANCIA=$INSTANCIA
=======================================
Falta crear /opt/playnseek/.env en la instancia y levantar los contenedores
EOF
