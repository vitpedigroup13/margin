import os
from typing import Optional
from fastapi import FastAPI, Query
from fastapi.middleware.cors import CORSMiddleware
from app.schemas.resource import ResourceSearchResponse
from app.services.search_service import CATEGORIES, SAMPLE_CATALOG, search_catalog

app = FastAPI(title="MARGIN Resource Discovery API", version="0.1.0")

origins = os.getenv("ALLOWED_ORIGINS", "http://localhost:3000").split(",")
app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    allow_methods=["GET"],
    allow_headers=["*"],
)


@app.get("/health")
def health() -> dict:
    return {"status": "ok", "service": "margin-resource-discovery"}


@app.get("/api/resources/categories")
def get_categories() -> list[str]:
    return CATEGORIES


@app.get("/api/resources/subjects")
def get_subjects() -> list[str]:
    return sorted({item.subject for item in SAMPLE_CATALOG})


@app.get("/api/resources/search", response_model=ResourceSearchResponse)
def search_resources(
    q: str = Query(default=""),
    category: Optional[str] = Query(default=None),
    subject: Optional[str] = Query(default=None),
    language: Optional[str] = Query(default=None),
    difficulty: Optional[str] = Query(default=None),
    duration: Optional[str] = Query(default=None),
) -> ResourceSearchResponse:
    items, normalized, detected = search_catalog(
        query=q,
        category=category,
        subject=subject,
        language=language,
        difficulty=difficulty,
        duration=duration,
    )
    return ResourceSearchResponse(
        items=items,
        total=len(items),
        normalized_query=normalized,
        detected_subject=detected,
    )
