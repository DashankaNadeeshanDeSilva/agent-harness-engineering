"""The syllabus (course/syllabus.yaml) and the course index built from it."""

from collections import Counter
from collections.abc import Mapping
from dataclasses import dataclass
from pathlib import Path

import yaml

TIERS = ("core", "depth", "specialist")


@dataclass(frozen=True)
class LessonRef:
    id: str
    title: str
    tier: str
    stage: tuple[str, ...]
    lab: str | None
    build: str | None


@dataclass(frozen=True)
class Module:
    id: str
    title: str
    lessons: tuple[LessonRef, ...]


@dataclass(frozen=True)
class Part:
    n: int
    title: str
    modules: tuple[Module, ...]


@dataclass(frozen=True)
class Syllabus:
    title: str
    parts: tuple[Part, ...]

    def lesson(self, id: str) -> LessonRef:
        for part in self.parts:
            for module in part.modules:
                for lesson in module.lessons:
                    if lesson.id == id:
                        return lesson
        raise KeyError(id)


def _lesson(raw: dict, module_id: str, seen: set[str]) -> LessonRef:
    id = raw["id"]
    if not isinstance(id, str):
        raise ValueError(f"lesson {id!r}: id must be a quoted string")
    if id in seen:
        raise ValueError(f"lesson {id}: duplicate id")
    if not id.startswith(f"{module_id}."):
        raise ValueError(f"lesson {id}: id does not start with its module {module_id}")
    if raw["tier"] not in TIERS:
        raise ValueError(f"lesson {id}: tier {raw['tier']!r} is not one of {', '.join(TIERS)}")
    seen.add(id)
    return LessonRef(id=id, title=raw["title"], tier=raw["tier"], stage=tuple(raw["stage"]),
                     lab=raw.get("lab"), build=raw.get("build"))


def load_syllabus(path: Path) -> Syllabus:
    data = yaml.safe_load(Path(path).read_text(encoding="utf-8"))
    seen: set[str] = set()
    parts = tuple(
        Part(n=p["n"], title=p["title"], modules=tuple(
            Module(id=m["id"], title=m["title"],
                   lessons=tuple(_lesson(l, m["id"], seen) for l in m["lessons"]))
            for m in p["modules"]))
        for p in data["parts"])
    return Syllabus(title=data["title"], parts=parts)


def _index_lesson(lesson: LessonRef, info: Mapping | None) -> dict:
    entry = {"id": lesson.id, "title": lesson.title, "tier": lesson.tier, "available": info is not None}
    if info is None:
        return entry | {"slug": None, "summary": None, "minutes": None, "prerequisites": [],
                        "draft": None, "bundle": None}
    return entry | {"slug": info["slug"], "summary": info["summary"], "minutes": info["minutes"],
                    "prerequisites": list(info["prerequisites"]), "draft": info["draft"],
                    "bundle": f"data/lessons/{lesson.id.replace('.', '-')}.json"}


def build_index(syllabus: Syllabus, written: Mapping[str, dict]) -> dict:
    tiers = Counter(l.tier for p in syllabus.parts for m in p.modules for l in m.lessons)
    return {
        "title": syllabus.title,
        "counts": {"lessons": sum(tiers.values())} | {t: tiers[t] for t in TIERS},
        "parts": [
            {"n": p.n, "title": p.title, "modules": [
                {"id": m.id, "title": m.title,
                 "lessons": [_index_lesson(l, written.get(l.id)) for l in m.lessons]}
                for m in p.modules]}
            for p in syllabus.parts],
    }
