# Denys Parts · Cross-Application REST API Integration

Vistula University · Team Project IT

- Denys Rybka, student ID **71661**
- Kateryna Kalyna, student ID **72354**
- [Kate Market live app](https://kate-market-72354.kalyna-kateryna-72354.workers.dev)
- [Partner repository and API contract](https://github.com/vistula-team-project-72354/Cross-Application-REST-API-Integration/blob/main/API-CONTRACT.md)

Denys Parts is a Cloudflare Workers marketplace with an independent D1 database. The UI manages local products and loads the external catalogue independently. Only the Worker calls Kate Market. It makes one parallel request per integration endpoint, enforces a shared 4.8-second outbound deadline and stores the most recent successful snapshot in D1. Invalid partner entries are skipped individually.

## Architecture

~~~mermaid
flowchart LR
    UI[Denys Parts UI] --> B[Denys Worker]
    B --> DB[(Denys D1)]
    B -->|HTTPS REST| A[Kate Worker]
    A -->|HTTPS REST| B
    A --> DA[(Kate D1)]
~~~

## Run locally

For a local run with Node.js 24 and no npm installation, use `node scripts/local.js`. This uses a local SQLite database. To emulate D1 with Wrangler, use the commands below.

~~~sh
npm install
npm test
npx wrangler d1 migrations apply denys-market-71661 --local
npm run dev
~~~

Open http://localhost:8787. Change PARTNER_API_BASE_URL with a Wrangler variable to test outages. The local database is separate from the deployed database.

## Deployment

The public application URL is pending the first deployment. Sign in to your Cloudflare account with `npx wrangler login`, create a database with `npx wrangler d1 create denys-market-71661`, and replace the placeholder database ID in wrangler.jsonc with the ID printed by Wrangler. Apply the migration using `npx wrangler d1 migrations apply denys-market-71661 --remote`, then use `npm run deploy`. Add the resulting public URL to this README. Set the partner's PARTNER_API_BASE_URL to that origin on her own deployment to enable the reverse direction.

## REST API

| Method | Path | Success |
|---|---|---|
| GET | /api/products or /api/products?name=clutch | 200, bare array of local products |
| GET | /api/products/{id} | 200, one product |
| POST | /api/products | 201 and Location |
| PUT | /api/products/{id} | 200, updated product |
| DELETE | /api/products/{id} | 204 |
| GET | /api/info | 200, application identity |
| GET | /api/partner | 200, partner state, products and snapshot timestamp |
| OPTIONS | /api/* | 204 with CORS headers |

~~~sh
curl -i http://localhost:8787/api/products
curl -i http://localhost:8787/api/info
curl -i -X POST http://localhost:8787/api/products -H 'Content-Type: application/json' -d '{"name":"Cabin filter","category":null,"price":12.5,"stock":4,"description":null}'
~~~

~~~json
[{"id":1,"name":"Clutch kit CK-210","category":"Transmission","price":182.4,"currency":"EUR","stock":6,"description":"Includes release bearing.","supplierId":"71661","supplierName":"Denys Parts"}]
~~~

~~~json
{"studentId":"71661","appName":"Denys Parts","version":"1.0.0","technology":"Cloudflare Workers + D1 (JavaScript)","partnerStudentId":"72354"}
~~~

~~~json
{"status":404,"error":"Not Found","message":"Product does not exist","path":"/api/products/999"}
~~~

An empty local catalogue returns HTTP 200 with an empty JSON array. For deployment verification, open both public APIs, verify the external section in both UIs, and capture screenshots of local and partner data. Use fictional products in this publicly writable course demo.

