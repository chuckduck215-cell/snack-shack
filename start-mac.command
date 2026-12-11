#!/bin/sh
# Double-click to run Hypecast on http://localhost:8000 (Mac). Close this window or press Ctrl+C to stop.
cd "$(dirname "$0")"
echo ""
echo "  Hypecast is running at http://localhost:8000"
echo "  Leave this window open while you stream. Press Ctrl+C to stop."
echo ""
( sleep 1; open http://localhost:8000 2>/dev/null || xdg-open http://localhost:8000 2>/dev/null ) &
python3 -m http.server 8000
