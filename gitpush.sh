#!/bin/bash

set -e

echo "=========================================="
echo "        PRAMAAN Git Push Helper"
echo "=========================================="
echo

# Always use the PRAMAAN GitHub remote
git remote set-url origin git@github-pramaan:pramaan-network/poc1.git

echo "Current Remote:"
git remote -v | head -2
echo

git status --short

echo
read -p "Commit message: " MESSAGE

if [ -z "$MESSAGE" ]; then
    echo "❌ Commit message cannot be empty."
    exit 1
fi

echo
echo "📦 Staging changes..."
git add .

echo
echo "📝 Creating commit..."
git commit -m "$MESSAGE" || echo "ℹ️ Nothing new to commit."

echo
echo "🚀 Pushing to GitHub (main)..."

git push origin main

echo
echo "✅ Successfully pushed to origin/main"