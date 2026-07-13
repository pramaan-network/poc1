#!/bin/bash

set -e

echo "=========================================="
echo "        PRAMAAN Git Push Helper"
echo "=========================================="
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
git commit -m "$MESSAGE" || echo "Nothing new to commit."

echo
echo "🚀 Pushing to GitHub..."

git push origin main

echo
echo "✅ Successfully pushed to origin/main"