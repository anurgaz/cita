#!/bin/bash

# Configuration
SERVER_USER="root"
# Replace with actual IP or pass as argument
SERVER_HOST="${1}"
REMOTE_DIR="/root/cita-backend-v2"

if [ -z "$SERVER_HOST" ]; then
    echo "Usage: ./scripts/deploy.sh <SERVER_IP>"
    exit 1
fi

echo "Deploying to ${SERVER_USER}@${SERVER_HOST}..."

# Create remote directory
ssh ${SERVER_USER}@${SERVER_HOST} "mkdir -p ${REMOTE_DIR}"

# Copy files using rsync for efficiency (or scp if rsync not available)
# Excluding .env to prevent overwriting secrets if it exists, but user needs to create it first time.
echo "Syncing files..."
rsync -avz --exclude 'venv' --exclude '__pycache__' --exclude '.git' --exclude '.env' \
    ./ \
    ${SERVER_USER}@${SERVER_HOST}:${REMOTE_DIR}

# Copy .env.example as .env if .env doesn't exist on remote? 
# No, let's just copy .env.example so user can rename it.

echo "Building and restarting containers..."
ssh ${SERVER_USER}@${SERVER_HOST} "cd ${REMOTE_DIR} && docker compose up -d --build"

echo "Deployment completed!"
echo "Make sure to configure .env on the server:"
echo "ssh ${SERVER_USER}@${SERVER_HOST} 'nano ${REMOTE_DIR}/.env'"
