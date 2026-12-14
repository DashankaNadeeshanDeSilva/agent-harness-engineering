def slugify(title: str) -> str:
    """Lowercase the title and replace each space with a dash."""
    return title.strip().lower().replace(" ", "-")
