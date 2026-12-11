import re
from typing import Dict, List, Optional, Tuple
from app.schemas.resource import ResourceItem

CATEGORIES: List[str] = [
    "YouTube video lectures",
    "YouTube playlists",
    "Educational platforms and courses",
    "PDF notes and study material",
    "Reference books and documentation",
    "Practice questions",
    "Question banks",
    "Previous examination papers",
    "Interactive simulations",
    "Quick revision material",
]

SAMPLE_CATALOG: List[ResourceItem] = [
    ResourceItem(
        id="res-math-laplace-mit",
        title="Differential Equations: Laplace Transform & Inverse Transform",
        category="YouTube video lectures",
        provider="MIT OpenCourseWare",
        url="https://ocw.mit.edu/courses/18-03sc-differential-equations-fall-2011/",
        description="Complete lecture covering the definition of the Laplace transform, s-domain shifting, and solving linear ODEs.",
        subject="Engineering Mathematics",
        topic="Laplace Transform",
        language="English",
        difficulty="Intermediate",
        durationMinutes=52,
        durationLabel="52 min",
    ),
    ResourceItem(
        id="res-phys-em-mit",
        title="Electromagnetic Induction, Faraday's Law & Lenz's Law",
        category="YouTube video lectures",
        provider="MIT OpenCourseWare 8.02",
        url="https://ocw.mit.edu/courses/8-02-physics-ii-electricity-and-magnetism-spring-2007/",
        description="University-level lecture examining magnetic flux variations, motional EMF, and eddy currents.",
        subject="Physics",
        topic="Electromagnetic Induction",
        language="English",
        difficulty="Intermediate",
        durationMinutes=49,
        durationLabel="49 min",
    ),
    ResourceItem(
        id="res-cs-visualgo",
        title="VisuAlgo — Interactive Trees, Heaps & Graph Traversal Visualizer",
        category="Interactive simulations",
        provider="National University of Singapore (VisuAlgo)",
        url="https://visualgo.net/en",
        description="Step-by-step animated execution of AVL rotations, Dijkstra shortest path, BFS/DFS, and binary heap operations.",
        subject="Computer Science",
        topic="Data Structures",
        language="English",
        difficulty="Introductory",
        durationMinutes=25,
        durationLabel="25 min",
    ),
]


def normalize_query(raw: str) -> str:
    cleaned = re.sub(r"[:;,]+", " ", raw.strip().lower())
    return re.sub(r"\s+", " ", cleaned)


def classify_subject(normalized: str) -> Optional[str]:
    if re.search(r"laplace|partial|fourier|calculus|math|eigen|ode", normalized):
        return "Engineering Mathematics"
    if re.search(r"electromagnetic|faraday|maxwell|induction|physics|gauss", normalized):
        return "Physics"
    if re.search(r"data structure|algorithm|graph|tree|heap|dijkstra|avl", normalized):
        return "Computer Science"
    if re.search(r"mechanics|truss|statics|inertia|equilibrium", normalized):
        return "Engineering Mechanics"
    return None


def deduplicate_resources(items: List[ResourceItem]) -> List[ResourceItem]:
    seen: Dict[str, ResourceItem] = {}
    for item in items:
        key = item.url.rstrip("/").lower()
        if key not in seen:
            seen[key] = item
    return list(seen.values())


def search_catalog(
    query: str = "",
    category: Optional[str] = None,
    subject: Optional[str] = None,
    language: Optional[str] = None,
    difficulty: Optional[str] = None,
    duration: Optional[str] = None,
) -> Tuple[List[ResourceItem], str, Optional[str]]:
    norm = normalize_query(query)
    terms = [t for t in norm.split(" ") if len(t) > 1]
    detected_subject = classify_subject(norm) if norm else None

    pool = deduplicate_resources(SAMPLE_CATALOG)
    filtered: List[Tuple[int, ResourceItem]] = []

    for item in pool:
        if category and item.category != category:
            continue
        if subject and item.subject != subject:
            continue
        if language and item.language != language:
            continue
        if difficulty and item.difficulty != difficulty:
            continue
        if duration and item.durationMinutes is not None:
            if duration == "short" and item.durationMinutes > 30:
                continue
            if duration == "medium" and not (30 < item.durationMinutes <= 120):
                continue
            if duration == "long" and item.durationMinutes <= 120:
                continue

        if not terms:
            filtered.append((1, item))
            continue

        score = 0
        for term in terms:
            if term in item.title.lower():
                score += 5
            if term in item.topic.lower():
                score += 4
            if term in item.subject.lower():
                score += 3
            if term in item.provider.lower():
                score += 2
            if term in item.description.lower():
                score += 1
        if score > 0:
            filtered.append((score, item))

    filtered.sort(key=lambda pair: pair[0], reverse=True)
    return [pair[1] for pair in filtered], norm, detected_subject
