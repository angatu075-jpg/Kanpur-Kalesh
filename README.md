# Kanpur Auto Kalesh: Phases 1-7
Needs Node 18+.

    npm install
    npm run play     # builds, then serves game + multiplayer on http://localhost:3001

Host a room, then share the 6-character code or invite link (max 6 players).
- Same Wi-Fi: friends open http://YOUR-LAN-IP:3001
- Over the internet: deploy to any Node host that allows WebSockets
  (build: `npm install && npm run build`, start: `npm run server`, PORT is read from the environment).
Development: `npm run server` and `npm run dev` in two terminals.

Spoken lines use your device's Hindi voice. If none is installed they may be silent or oddly pronounced; subtitles always show.

Roads: © OpenStreetMap contributors (ODbL). Buildings are generated; landmark coordinates are approximate (edit SPOTS in src/shared/city.ts).
Rebuild the road data: python3 scripts/build-roads.py export.geojson
