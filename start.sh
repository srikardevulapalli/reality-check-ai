#!/bin/bash
# Reality Check AI — start backend + frontend
set -e

ROOT="$(cd "$(dirname "$0")" && pwd)"
BACKEND="$ROOT/backend"
FRONTEND="$ROOT/frontend"

echo "🔬 Reality Check AI"
echo "==================="

# Check .env
if grep -q "your-key-here" "$BACKEND/.env"; then
  echo ""
  echo "⚠️  Before running, fill in your API keys in backend/.env:"
  echo "   ANTHROPIC_API_KEY — get at https://console.anthropic.com"
  echo "   TAVILY_API_KEY    — get at https://app.tavily.com (free tier works)"
  echo ""
  read -p "Continue anyway? (y/N): " -n 1 -r
  echo
  if [[ ! $REPLY =~ ^[Yy]$ ]]; then
    exit 1
  fi
fi

# Backend
echo "→ Starting backend (FastAPI) on http://localhost:8000 ..."
cd "$BACKEND"
if [ ! -d "venv" ]; then
  python3 -m venv venv
  source venv/bin/activate
  pip install -q -r requirements.txt
else
  source venv/bin/activate
fi
uvicorn main:app --host 0.0.0.0 --port 8000 --reload &
BACKEND_PID=$!
echo "  Backend PID: $BACKEND_PID"

# Wait for backend to be ready
sleep 2
echo "  Health: $(curl -s http://localhost:8000/health | python3 -c 'import sys,json; d=json.load(sys.stdin); print(d["status"])' 2>/dev/null || echo 'starting...')"

# Frontend
echo "→ Starting frontend (Vite) on http://localhost:5173 ..."
cd "$FRONTEND"
npm run dev &
FRONTEND_PID=$!
echo "  Frontend PID: $FRONTEND_PID"

echo ""
echo "✅ Running!"
echo "   App:     http://localhost:5173"
echo "   API:     http://localhost:8000"
echo "   API Docs:http://localhost:8000/docs"
echo ""
echo "Press Ctrl+C to stop both servers."

trap "kill $BACKEND_PID $FRONTEND_PID 2>/dev/null; echo 'Stopped.'" INT TERM
wait
