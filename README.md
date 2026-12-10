# TenderScout – TED API integration starter

This version adds a Vercel serverless endpoint (`/api/tenders`) that calls the official TED Search API v3 and a dashboard button that requests live notices.

## Run / deploy
1. Create a GitHub repository and upload the contents of this folder.
2. Import the repository into Vercel.
3. Deploy. Vercel serves `index.html` and the `api/tenders.js` serverless function.
4. Open the deployed site and click **Load live TED notices**.

No TED API key is required for searching already-published notices. The official TED Search API is `POST https://api.ted.europa.eu/v3/notices/search`.

## Important validation note
The development container used to prepare this project has no outbound network/DNS access, so the upstream POST could not be executed here. The endpoint and field names are based on the official TED API documentation and field list, but the live response mapping must be verified on first deployment. If TED changes the response envelope or a selected field, adjust `api/tenders.js` accordingly.

The first integration fetches a bounded recent set (up to 100 notices, publication date window 45 days) and then performs dashboard filtering locally. This is a technical smoke-test, not yet a production search engine. Production work should add query-based server-side filters, pagination/scrolling, caching, deduplication, notice-language handling, deadline normalization, and robust tests.
