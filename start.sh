#!/bin/bash

# Hudson AI Agent - Quick Start Script

echo "🚀 Starting Hudson AI Agent Setup"
echo ""

# Check if .env exists
if [ ! -f .env ]; then
    echo "⚠️  .env file not found. Creating from template..."
    cp .env.example .env
    echo "✅ Created .env file"
    echo "⚠️  Please edit .env and add your OPENAI_API_KEY"
    echo ""
    exit 1
fi

# Check if OPENAI_API_KEY is set
if grep -q "OPENAI_API_KEY=sk-your_api_key_here" .env || grep -q "OPENAI_API_KEY=$" .env; then
    echo "⚠️  OPENAI_API_KEY not configured in .env"
    echo "   Please edit .env and add your OpenAI API key"
    echo ""
    exit 1
fi

# Create data directory if it doesn't exist
if [ ! -d data ]; then
    mkdir -p data
    echo "✅ Created data directory"
fi

# Build if needed
if [ ! -d dist ]; then
    echo "📦 Building TypeScript..."
    npm run build
    echo "✅ Build complete"
    echo ""
fi

echo "🎯 Starting Hudson AI Agent..."
echo ""
npm start
