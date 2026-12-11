from typing import List, Optional
from pydantic import BaseModel


class ResourceItem(BaseModel):
    id: str
    title: str
    category: str
    provider: str
    url: str
    description: str
    subject: str
    topic: str
    language: str
    difficulty: str
    durationMinutes: Optional[int] = None
    durationLabel: Optional[str] = None


class ResourceSearchResponse(BaseModel):
    items: List[ResourceItem]
    total: int
    normalized_query: str
    detected_subject: Optional[str] = None
