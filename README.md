# Customer 360 Directory

Read-only directory for sales and customer service staff to look up business partners with their addresses, and customers with their sales areas and partner functions.

This app reads and writes SAP data through **MyBTP AI**. The browser never sees SAP or MyBTP credentials:
the included Node backend (`server/`) holds an app key, signs in to your MyBTP AI hub and forwards calls to
`/api/v1/gateway/invoke`. Users sign in with their **MyBTP AI account**; every backend route requires a signed-in user.

## Run locally

```bash
npm install
cp .env.example .env   # add your MyBTP AI app key and a SESSION_SECRET
npm run dev            # UI on http://localhost:5173, backend on http://localhost:8787
```

## Production

```bash
npm run build
npm start              # serves the built UI and the API from one Node process
```

## SAP data used (from MyBTP AI)

| Business object | Entity set | MyBTP API id | Keys |
|---|---|---|---|
| Business Partners | `BusinessPartners` | 8 | BusinessPartner |
| Business Partner Addresses | `BusinessPartnerAddresses` | 8 | BusinessPartner, AddressID |
| Customers | `Customers` | 8 | Customer |
| Customer Sales Areas | `CustomerSalesAreas` | 8 | Customer, SalesOrganization, DistributionChannel, Division |
| Customer Sales Partner Functions | `CustomerSalesPartnerFunctions` | 8 | Customer, SalesOrganization, DistributionChannel, Division, PartnerCounter, PartnerFunction |

## SAP actions

| Action | Call | MyBTP API id |
|---|---|---|
| — | — | — |

## Screens

| Screen | Tab | Route | Type |
|---|---|---|---|
| Overview | Overview | `/overview` | hub |
| Business partners | Business partners | `/business-partners` | list |
| Business partner | Business partners | `/business-partner/:id` | record |
| Addresses | Business partners | `/addresses` | list |
| Customers | Customers | `/customers` | list |
| Customer | Customers | `/customer/:id` | record |
| Sales areas | Customers | `/sales-areas` | list |
| Partner functions | Customers | `/partner-functions` | list |

All of the above is declared in `mybtp.config.json`; the browser can only pass the route parameters a screen declares.

Lists search in SAP and show the real number of matching records (OData `$count` / `$inlinecount`); when a service
can't search or count, the app falls back to filtering what it loaded. Filter values, keys and payloads are converted
to the API's OData version (v4), and the backend only allows the
creates, edits and deletes this app's screens offer.

## Project layout

- `server/mybtp.ts` – MyBTP AI client (app token, gateway invoke, user verification)
- `server/session.ts` – signed-cookie sessions
- `server/index.ts` – `/api/auth/*`, `/api/screens/:id/rows`, `/api/data/:entity`, `/api/actions/:id`, static hosting
- `src/screens/` – one React component per screen
- `src/components/ui.tsx` – UI building blocks (tables, action runner with confirmation, scan input)
