# MARGIN — Python Resource Discovery Service

This directory defines the dedicated FastAPI microservice responsible for educational resource search, query normalisation, subject/topic classification, categorisation, deduplication, and relevance ranking for MARGIN.

## Endpoints

- `GET /health` — Service health check
- `GET /api/resources/search` — Search and filter normalised academic resources (`q`, `category`, `subject`, `language`, `difficulty`, `duration`)
- `GET /api/resources/categories` — List supported resource categories
- `GET /api/resources/subjects` — List indexed subjects

## Local Development

```bash
cd backend
python -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```

Set `VITE_RESOURCE_API_URL=http://localhost:8000` in the frontend environment to route Resource Discovery queries through this service.
